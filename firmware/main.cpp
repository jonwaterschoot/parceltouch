// ParcelTouch controller for the Synthux Simple Touch with a Daisy Seed.
// Makes no sound yet. MIDI numbers are in config.h.

#include "controller_ui.h"
#include "daisy_seed.h"

// Name shown by the browser and in a DAW. The Synthux libDaisy fork needs all three.
const char* USBD_MANUFACTURER_STRING = "ParcelTouch community";
const char* USBD_PRODUCT_STRING_HS   = "ParcelTouch";
const char* USBD_PRODUCT_STRING_FS   = "ParcelTouch";

daisy::DaisySeed hw;
parceltouch::ControllerUI ui;

int main() {
    hw.Init();
    ui.Init(hw);
    while (true) {
        ui.Process(hw);
        daisy::System::Delay(1);
    }
}
