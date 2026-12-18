#include <stdint.h>
#include "lcms2.h"

static cmsHTRANSFORM transform;

int initialize_lab(void) {
    if (transform) return 1;
    cmsHPROFILE input = cmsCreateLab2Profile(NULL);
    cmsHPROFILE output = cmsCreate_sRGBProfile();
    if (input && output) {
        const cmsUInt32Number labx = COLORSPACE_SH(PT_LabV2) |
            CHANNELS_SH(3) | BYTES_SH(1) | EXTRA_SH(1);
        transform = cmsCreateTransform(input, labx, output, TYPE_RGBA_8, INTENT_PERCEPTUAL, 0);
    }
    if (output) cmsCloseProfile(output);
    if (input) cmsCloseProfile(input);
    return transform != NULL;
}

void lab_to_rgb(uint8_t *pixels, uint32_t count) {
    if (transform) cmsDoTransform(transform, pixels, pixels, count);
}
