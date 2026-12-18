#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "webp/decode.h"
#include "webp/demux.h"
#include "webp/encode.h"

/* Default Pillow lossy RGB WebP: quality 80, method 4, no metadata. */
uint32_t pillow_encode_webp(const uint8_t *rgb, uint32_t width, uint32_t height,
                            uint8_t **output) {
    return WebPEncodeRGB(rgb, width, height, width * 3, 80.0f, output);
}

/* Pillow opens stills and animations through the same first-frame path. */
uint8_t *pillow_decode_webp(const uint8_t *bytes, uint32_t length, uint32_t metadata[3]) {
    WebPBitstreamFeatures features;
    WebPData source = {bytes, length};
    int alpha = 1;
    if (WebPGetFeatures(bytes, length, &features) == VP8_STATUS_OK) alpha = features.has_alpha;
    WebPAnimDecoder *decoder = WebPAnimDecoderNew(&source, NULL);
    if (!decoder) return NULL;
    WebPAnimInfo info;
    uint8_t *frame, *result = NULL;
    int timestamp;
    if (WebPAnimDecoderGetInfo(decoder, &info) &&
        info.canvas_width && info.canvas_height &&
        (uint64_t)info.canvas_width * info.canvas_height * 4 <= SIZE_MAX &&
        WebPAnimDecoderGetNext(decoder, &frame, &timestamp)) {
        size_t length = (size_t)info.canvas_width * info.canvas_height * 4;
        result = malloc(length);
        if (result) {
            memcpy(result, frame, length);
            metadata[0] = info.canvas_width;
            metadata[1] = info.canvas_height;
            metadata[2] = alpha;
        }
    }
    WebPAnimDecoderDelete(decoder);
    return result;
}
