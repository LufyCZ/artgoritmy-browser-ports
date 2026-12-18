/* Still-image settings and first-frame conversion from Pillow 12.1.0 _avif.c. */
#include <avif/avif.h>
#include <stdint.h>

void pillow_avif_free(void *pixels) {
    avifFree(pixels);
}

uint8_t *pillow_avif_decode(const uint8_t *source, size_t length, uint32_t *meta) {
    avifDecoder *decoder = avifDecoderCreate();
    if (!decoder) return NULL;
    decoder->maxThreads = 1;
    decoder->strictFlags &= ~(AVIF_STRICT_CLAP_VALID | AVIF_STRICT_PIXI_REQUIRED);
    avifResult result = avifDecoderSetIOMemory(decoder, source, length);
    if (result == AVIF_RESULT_OK) result = avifDecoderParse(decoder);
    if (result == AVIF_RESULT_OK) result = avifDecoderNthImage(decoder, 0);
    uint8_t *output = NULL;
    if (result == AVIF_RESULT_OK) {
        avifRGBImage rgb;
        avifRGBImageSetDefaults(&rgb, decoder->image);
        rgb.depth = 8;
        rgb.format = decoder->alphaPresent ? AVIF_RGB_FORMAT_RGBA : AVIF_RGB_FORMAT_RGB;
        if (avifRGBImageAllocatePixels(&rgb) == AVIF_RESULT_OK) {
            if (avifImageYUVToRGB(decoder->image, &rgb) == AVIF_RESULT_OK) {
                meta[0] = rgb.width;
                meta[1] = rgb.height;
                meta[2] = decoder->alphaPresent ? 4 : 3;
                meta[3] = rgb.rowBytes;
                output = rgb.pixels;
            } else {
                avifRGBImageFreePixels(&rgb);
            }
        }
    }
    avifDecoderDestroy(decoder);
    return output;
}

static unsigned rounded_average(unsigned a, unsigned b) {
    return (a + b + 1) >> 1;
}

static avifResult pillow_rgb_to_yuv420(avifImage *image, const uint8_t *pixels) {
    avifResult result = avifImageAllocatePlanes(image, AVIF_PLANES_YUV);
    if (result != AVIF_RESULT_OK) return result;
    const uint32_t w = image->width, h = image->height;
    for (uint32_t y = 0; y < h; ++y) {
        const uint8_t *row = pixels + (size_t)y * w * 3;
        uint8_t *luma = image->yuvPlanes[0] + (size_t)y * image->yuvRowBytes[0];
        for (uint32_t x = 0; x < w; ++x, row += 3)
            luma[x] = (77 * row[0] + 150 * row[1] + 29 * row[2] + 128) >> 8;
    }
    // The Windows x86 libyuv path rounds vertically, then horizontally.
    // The generic four-pixel average differs by one in some chroma samples.
    for (uint32_t y = 0; y < h; y += 2) {
        const uint8_t *top = pixels + (size_t)y * w * 3;
        const uint8_t *bottom = y + 1 < h ? top + (size_t)w * 3 : top;
        uint8_t *u = image->yuvPlanes[1] + (size_t)(y / 2) * image->yuvRowBytes[1];
        uint8_t *v = image->yuvPlanes[2] + (size_t)(y / 2) * image->yuvRowBytes[2];
        for (uint32_t x = 0; x < w; x += 2) {
            const uint8_t *a = top + (size_t)x * 3;
            const uint8_t *b = bottom + (size_t)x * 3;
            unsigned right = x + 1 < w ? 3 : 0;
            int r = rounded_average(rounded_average(a[0], b[0]),
                                    rounded_average(a[right], b[right]));
            int g = rounded_average(rounded_average(a[1], b[1]),
                                    rounded_average(a[right + 1], b[right + 1]));
            int blue = rounded_average(rounded_average(a[2], b[2]),
                                       rounded_average(a[right + 2], b[right + 2]));
            u[x / 2] = (128 * blue - 85 * g - 43 * r + 0x8000) >> 8;
            v[x / 2] = (128 * r - 107 * g - 21 * blue + 0x8000) >> 8;
        }
    }
    return AVIF_RESULT_OK;
}

uint8_t *pillow_avif_encode(uint8_t *pixels, uint32_t width, uint32_t height, uint32_t *length) {
    avifImage *image = avifImageCreate(width, height, 8, AVIF_PIXEL_FORMAT_YUV420);
    avifEncoder *encoder = avifEncoderCreate();
    avifRWData raw = AVIF_DATA_EMPTY;
    if (!image || !encoder) goto cleanup;

    image->yuvRange = AVIF_RANGE_FULL;
    image->colorPrimaries = AVIF_COLOR_PRIMARIES_BT709;
    image->transferCharacteristics = AVIF_TRANSFER_CHARACTERISTICS_SRGB;
    image->matrixCoefficients = AVIF_MATRIX_COEFFICIENTS_BT601;
    // At least two logical encoder threads select Pillow's usual AOM
    // encoding settings. The portable AOM build still executes serially.
    encoder->maxThreads = 2;
    encoder->quality = 75;
    encoder->speed = 6;
    encoder->timescale = 1000;
    encoder->autoTiling = AVIF_TRUE;

    if (pillow_rgb_to_yuv420(image, pixels) != AVIF_RESULT_OK ||
        avifEncoderAddImage(encoder, image, 0, AVIF_ADD_IMAGE_FLAG_SINGLE) != AVIF_RESULT_OK ||
        avifEncoderFinish(encoder, &raw) != AVIF_RESULT_OK) {
        avifRWDataFree(&raw);
    }

cleanup:
    if (image) avifImageDestroy(image);
    if (encoder) avifEncoderDestroy(encoder);
    *length = raw.size;
    return raw.data;
}
