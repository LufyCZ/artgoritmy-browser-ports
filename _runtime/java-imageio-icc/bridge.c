#include <stdint.h>
#include "lcms2.h"

int convert_jpeg_rgb(uint8_t *pixels, uint32_t count,
                     const uint8_t *profile, uint32_t profile_length,
                     const uint8_t *target, uint32_t target_length) {
    cmsHPROFILE input = cmsOpenProfileFromMem(profile, profile_length);
    if (!input) return 0;
    cmsHPROFILE output = NULL;
    cmsHTRANSFORM test = NULL, transform = NULL;
    int success = 0;
    output = cmsOpenProfileFromMem(target, target_length);
    if (!output) goto done;

    // JPEGImageReader checks fromRGB() before retaining an embedded profile.
    test = cmsCreateTransform(output, TYPE_RGB_16, input, cmsFormatterForColorspaceOfProfile(input, 2, FALSE), INTENT_PERCEPTUAL, 0);
    if (!test) goto done;
    if (cmsChannelsOfColorSpace(cmsGetColorSpace(input)) != 3) {
        success = -1;
        goto done;
    }

    // ColorConvertOp uses relative colorimetry for output device profiles
    // and perceptual intent for other profile classes.
    int intent = cmsGetDeviceClass(input) == cmsSigOutputClass ?
        INTENT_RELATIVE_COLORIMETRIC : INTENT_PERCEPTUAL;
    transform = cmsCreateTransform(input, cmsFormatterForColorspaceOfProfile(input, 1, FALSE), output, TYPE_RGB_8, intent, 0);
    if (!transform) goto done;
    cmsDoTransform(transform, pixels, pixels, count);
    success = 1;

done:
    if (transform) cmsDeleteTransform(transform);
    if (test) cmsDeleteTransform(test);
    if (output) cmsCloseProfile(output);
    cmsCloseProfile(input);
    return success;
}

// ICC_ColorSpace.toRGB uses perceptual intent and unsigned 16-bit samples,
// unlike the JPEG reader's byte raster ColorConvertOp.
int convert_getrgb(uint16_t *pixels, uint32_t count,
                   const uint8_t *profile, uint32_t profile_length,
                   const uint8_t *target, uint32_t target_length) {
    cmsHPROFILE input = cmsOpenProfileFromMem(profile, profile_length);
    cmsHPROFILE output = cmsOpenProfileFromMem(target, target_length);
    cmsHTRANSFORM transform = NULL;
    if (input && output && cmsGetColorSpace(input) == cmsSigRgbData) {
        cmsHPROFILE chain[] = {input, output};
        // Java short[] layouts leave the LCMS colorspace field unspecified.
        // Using TYPE_RGB_16 instead changes the optimizer's selected pipeline.
        const cmsUInt32Number layout = CHANNELS_SH(3) | BYTES_SH(2);
        transform = cmsCreateMultiprofileTransform(chain, 2, layout, layout, INTENT_PERCEPTUAL, 0);
    }
    const int success = transform != NULL;
    if (transform) {
        cmsDoTransform(transform, pixels, pixels, count);
        cmsDeleteTransform(transform);
    }
    if (output) cmsCloseProfile(output);
    if (input) cmsCloseProfile(input);
    return success;
}
