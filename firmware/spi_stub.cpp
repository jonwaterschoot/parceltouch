// Replaces the function that libDaisy calls at every start to prepare SPI, which ParcelTouch does not use.
// So the linker leaves out all of libDaisy's SPI code, about 8 KB of flash. From github.com/jonwaterschoot/TouchSpore.
extern "C" void dsy_spi_global_init() {}
