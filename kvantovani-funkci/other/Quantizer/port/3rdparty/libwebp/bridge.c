#include <stdint.h>
#include "webp/encode.h"

int encode_quantizer_webp(uint32_t *argb, int width, int height,
                          uint32_t result[2]) {
    WebPConfig config;
    WebPPicture picture;
    WebPMemoryWriter writer;
    if (!argb || width < 1 || height < 1 ||
        width > WEBP_MAX_DIMENSION || height > WEBP_MAX_DIMENSION ||
        !WebPConfigInit(&config) || !WebPPictureInit(&picture)) {
        return 0;
    }

    /* ImageMagick imports straight ARGB and leaves the preset at
       WebPConfigInit defaults (lossy, quality 75 and method 4). */
    picture.width = width;
    picture.height = height;
    picture.use_argb = 1;
    picture.argb_stride = width;
    picture.argb = argb;
    WebPMemoryWriterInit(&writer);
    picture.writer = WebPMemoryWrite;
    picture.custom_ptr = &writer;

    int ok = WebPEncode(&config, &picture);
    WebPPictureFree(&picture);
    if (!ok) {
        WebPMemoryWriterClear(&writer);
        return 0;
    }
    result[0] = (uint32_t)(uintptr_t)writer.mem;
    result[1] = (uint32_t)writer.size;
    return 1;
}
