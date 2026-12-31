#include "oled.h"
#include "util/oled_fonts.h"
#include <algorithm>
#include <cstring>

using namespace synthux;
using namespace daisy;

static constexpr uint16_t kAddr = 0x3C;
// The DMA cannot reach the memory where ordinary variables live. First 0x40 (data follows), then a half page.
static uint8_t DMA_BUFFER_MEM_SECTION dma_buf[1 + 64];

bool Oled::Init(I2CHandle& i2c) {
    _i2c = &i2c;
    // 0x00: every byte after it is a command. The setup of libDaisy's SSD130xDriver, plus page addressing.
    static constexpr uint8_t setup[] = {
        0x00,
        0xAE,       // display off
        0xD5, 0x80, // clock divide
        0xA8, 0x1F, // 32 rows
        0xDA, 0x02, // COM pins for 128 x 32
        0xD3, 0x00, // display offset
        0x40,       // start line 0
        0xA6, 0xA4, // normal, show memory
        0x8D, 0x14, // charge pump on
        0xA1, 0xC8, // (0, 0) is top left
        0x81, 0x8F, // contrast
        0xD9, 0x25, // pre-charge
        0xDB, 0x34, // VCOM detect
        0x20, 0x02, // page addressing
        0xAF,       // display on
    };
    uint8_t init[sizeof(setup)];
    std::memcpy(init, setup, sizeof(setup));
    _present = _i2c->TransmitBlocking(kAddr, init, sizeof(init), 5) == I2CHandle::Result::OK; // no answer, no screen
    _stale = 0xFF;
    return _present;
}

void Oled::Clear() { std::memset(_fb, 0, sizeof(_fb)); }
void Oled::Picture(const uint8_t* all) { std::memcpy(_fb, all, sizeof(_fb)); }
void Oled::ClearTop() { std::memset(_fb, 0, kWidth); }

void Oled::Pixel(int x, int y, bool on) {
    if (x < 0 || x >= kWidth || y < 0 || y >= kHeight) return;
    uint8_t& b = _fb[(y >> 3) * kWidth + x];
    const uint8_t bit = static_cast<uint8_t>(1u << (y & 7));
    b = on ? (b | bit) : (b & ~bit);
}

void Oled::Invert(int x0, int y0, int x1, int y1) {
    for (int y = std::max(y0, 0); y <= std::min(y1, kHeight - 1); y++)
        for (int x = std::max(x0, 0); x <= std::min(x1, kWidth - 1); x++) _fb[(y >> 3) * kWidth + x] ^= 1u << (y & 7);
}

int Oled::Text(int x, int y, const char* s) {
    for (; *s && x < kWidth; s++, x += kCharW) {
        const char c = (*s >= 32 && *s <= 126) ? *s : '?';
        const uint16_t* rows = &Font_6x8.data[(c - 32) * kCharH]; // the leftmost pixel is bit 15
        for (int r = 0; r < kCharH; r++)
            for (int col = 0; col < kCharW; col++)
                if ((rows[r] << col) & 0x8000) Pixel(x + col, y + r, true);
    }
    return x;
}

void Oled::Shift(int page, int by) {
    uint8_t* row = &_fb[page * kWidth];
    std::rotate(row, row + (by + kWidth) % kWidth, row + kWidth);
}

void Oled::_dma_done(void* self, I2CHandle::Result r) {
    auto* o = static_cast<Oled*>(self);
    if (r != I2CHandle::Result::OK) o->_stale = 0xFF;
    o->_busy = false;
}

void Oled::_send(int c) {
    const uint8_t page = c / 2, col = (c % 2) * kChunk, bit = 1u << c;
    uint8_t cmd[] = { 0x00, static_cast<uint8_t>(0xB0 | page), static_cast<uint8_t>(col & 0x0F), static_cast<uint8_t>(0x10 | (col >> 4)) };
    if (_i2c->TransmitBlocking(kAddr, cmd, sizeof(cmd), 5) != I2CHandle::Result::OK) return;
    dma_buf[0] = 0x40;
    std::memcpy(dma_buf + 1, &_fb[c * kChunk], kChunk);
    std::memcpy(&_sent[c * kChunk], &_fb[c * kChunk], kChunk);
    _stale = _stale & ~bit;
    _busy = true;
    if (_i2c->TransmitDma(kAddr, dma_buf, sizeof(dma_buf), _dma_done, this) == I2CHandle::Result::OK) return;
    _busy = false;
    _stale = _stale | bit;
}

void Oled::Service() {
    if (!Drawing() || _busy) return;
    for (int i = 0; i < kChunks; i++) {
        const int c = (_next + i) % kChunks;
        if (!(_stale & (1u << c)) && std::memcmp(&_fb[c * kChunk], &_sent[c * kChunk], kChunk) == 0) continue;
        if (_present) _send(c);
        else {
            std::memcpy(&_sent[c * kChunk], &_fb[c * kChunk], kChunk);
            _stale = _stale & ~(1u << c);
        }
        if (_mirror) _web |= 1u << c;
        _next = (c + 1) % kChunks;
        return;
    }
}

int Oled::Frame(uint8_t* f) {
    if (!_web) return 0;
    while (!(_web & (1u << _web_next))) _web_next = (_web_next + 1) % kChunks;
    const int c = _web_next;
    _web &= ~(1u << c);
    _web_next = (c + 1) % kChunks; // takes turns, like the panel
    const uint8_t head[] = { 0xF0, 0x7D, 0x53, 0x4F, 0x01, static_cast<uint8_t>(c / 2), static_cast<uint8_t>((c % 2) * kChunk) };
    std::memcpy(f, head, sizeof(head));
    int n = sizeof(head);
    for (int i = 0; i < kChunk; i++) {
        if (i % 7 == 0) f[n++] = 0;
        const uint8_t b = _sent[c * kChunk + i];
        f[n - 1 - i % 7] |= (b >> 7) << (i % 7);
        f[n++] = b & 0x7F;
    }
    f[n++] = 0xF7;
    return n;
}

// Still busy after 5 ms means that the transfer died without a word: libDaisy never reports a bus error
// here, and its next blocking call would wait forever.
void Oled::WaitIdle() {
    const uint32_t from = System::GetNow();
    while (_busy) {
        if (System::GetNow() - from <= 5) continue;
        const I2CHandle::Config config = _i2c->GetConfig();
        _i2c->Init(config);
        _busy = false;
        _present = false;
    }
}
