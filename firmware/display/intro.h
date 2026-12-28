#pragma once

#include <cstdint>
#include "oled.h"

namespace parceltouch {

// The start on the optional OLED: the owl pulls a parcel across, and the name appears behind it.
// ms: since the start. False when it is over, and then nothing is drawn.
bool DrawIntro(synthux::Oled& o, uint32_t ms);

};
