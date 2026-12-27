// Empty stand-ins for parts of libDaisy that ParcelTouch never uses, so that the linker leaves out all code behind them.
// The idea is from github.com/jonwaterschoot/TouchSpore. Remove one when the firmware starts to use that part.
#ifndef SIMPLE_TOUCH_WEB
#include "stm32h7xx_hal.h"
#include "usbh_midi.h"

extern "C" {
// Called at every start.
void dsy_spi_global_init() {}
void dsy_uart_global_init() {}

// USB as a host, for a keyboard or a stick that is plugged into the Daisy. Here the Daisy is always the device.
// libDaisy's interrupts look at Instance first: 0 means that there is no host.
HCD_HandleTypeDef hhcd_USB_OTG_HS = {};
USBH_HandleTypeDef hUsbHostHS = {};
void HAL_HCD_IRQHandler(HCD_HandleTypeDef*) {}
void USBH_MIDI_SetReceiveCallback(USBH_HandleTypeDef*, USBH_MIDI_RxCallback, void*) {}
MIDI_ErrorTypeDef USBH_MIDI_Transmit(USBH_HandleTypeDef*, uint8_t*, size_t) { return MIDI_OK; }
}
#endif
