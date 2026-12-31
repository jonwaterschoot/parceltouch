#pragma once

#include "daisy_seed.h"
#include "../nocopy.h"

namespace synthux {

// From github.com/jonwaterschoot/TouchSpore, display/oled.*, MIT, copyright Jon Waterschoot.
// Changed for ParcelTouch: Invert(), Picture(), and a copy over MIDI that is sent whole on every Mirror(true).
//
// 128 x 32 SSD1306 at 0x3C on I2C1 (D11 SCL, D12 SDA), next to the MPR121 (0x5A). Optional: without
// one, nothing goes to the bus after Init().
//
// Drawing only writes the frame buffer. Service() sends at most one changed half page (64 columns,
// about 1.7 ms) by DMA. Main loop only. Call WaitIdle() before any other transfer on I2C1.
class Oled {
public:
    Oled() {}

    static constexpr int kWidth = 128, kHeight = 32;
    static constexpr int kCharW = 6, kCharH = 8; // Font_6x8: 21 characters, 4 rows

    bool Init(daisy::I2CHandle& i2c); // false: no screen fitted
    bool Drawing() const { return _present || _mirror; }

    // The copy for a page that follows the board, also without a screen fitted. While on, every half page that
    // changes waits here as one SysEx frame, in the format of simple-touch-web's live link:
    //   F0 7D 53 4F 01 <page> <column> <data> F7
    // data: groups of up to 7 bytes, each after a byte with their top bits (bit n is byte n).
    static constexpr int kFrameBytes = 82;
    void Mirror(bool on) { _mirror = on; _web = on ? 0xFF : 0; }
    int  Frame(uint8_t* frame); // writes the next one and returns its size, 0 when nothing waits

    void Clear();
    void Picture(const uint8_t* all); // 512 bytes: 4 rows of 128, bit 0 on top
    void ClearTop(); // the first 8 rows
    void Pixel(int x, int y, bool on);
    void Invert(int x0, int y0, int x1, int y1); // corners inclusive
    int  Text(int x, int y, const char* s);      // returns the x after the last character
    void Shift(int page, int by);                // moves 8 rows sideways, around the edge

    void Service();  // once per pad scan, right after the touch read
    void WaitIdle(); // after 5 ms: sets up I2C1 again and leaves the screen off until a restart

private:
    NOCOPY(Oled)

    static constexpr int kPages = kHeight / 8, kChunk = 64, kChunks = kPages * kWidth / kChunk;

    void _send(int chunk);
    static void _dma_done(void* self, daisy::I2CHandle::Result r);

    daisy::I2CHandle* _i2c = nullptr;
    bool _present = false;
    volatile bool _busy = false;
    volatile uint8_t _stale = 0; // one bit per half page: send it whatever _sent says
    bool _mirror = false;
    uint8_t _web = 0, _web_next = 0; // one bit per half page: to send to the page
    uint8_t _next = 0;           // takes turns, so one busy half page cannot hold up the rest
    uint8_t _fb[kPages * kWidth] = {};   // a byte is 8 pixels down, bit 0 on top
    uint8_t _sent[kPages * kWidth] = {}; // what the panel and the page show
};

};
