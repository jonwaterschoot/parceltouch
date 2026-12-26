// ParcelTouch for the Synthux Simple Touch with a Daisy Seed: plays the game over USB MIDI and
// makes its sound. MIDI numbers are in config.h and ../engine/messages.h.

#include "controller_ui.h"
#include "daisy_seed.h"
#include "sound.h"

// Name shown by the browser and in a DAW. The Synthux libDaisy fork needs all three.
const char* USBD_MANUFACTURER_STRING = "ParcelTouch community";
const char* USBD_PRODUCT_STRING_HS   = "ParcelTouch";
const char* USBD_PRODUCT_STRING_FS   = "ParcelTouch";

daisy::DaisySeed hw;
parceltouch::ControllerUI ui;
parceltouch::Sound sound;

static void Setup() {
    hw.Init();
    sound.Init(hw);
    ui.Init(hw, sound); // last, so the game finds a Simple Touch that is ready
}

static void Loop() {
    ui.Process(hw);
    daisy::System::Delay(1);
}

#ifdef SIMPLE_TOUCH_WEB // built by simple-touch-web, which runs the firmware in a browser
#include "simple_touch_web.h"
ST_WEB_FIRMWARE(Setup, Loop)
#else
int main() {
    Setup();
    while (true) Loop();
}
#endif
