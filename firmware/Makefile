TARGET = parceltouch-controller
CPP_SOURCES = $(wildcard *.cpp) $(wildcard touch/*.cpp) $(wildcard display/*.cpp) ../engine/engine.cpp
CPP_STANDARD = -std=gnu++17
OPT = -Os

# Submodules: the Synthux fork of libDaisy, and DaisySP.
LIBDAISY_DIR = lib/libDaisy
DAISYSP_DIR = lib/DaisySP

SYSTEM_FILES_DIR = $(LIBDAISY_DIR)/core
include $(SYSTEM_FILES_DIR)/Makefile

.PHONY: libs release

# Once, and again after a submodule changes.
libs:
	cd $(LIBDAISY_DIR) && "$(MAKE)"
	cd $(DAISYSP_DIR) && "$(MAKE)"

# Builds, then replaces the .bin that the README and "npm run flash" use.
release: all
	cp $(BUILD_DIR)/$(TARGET).bin $(TARGET).bin
