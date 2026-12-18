#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "openjpeg.h"

typedef struct {
    uint8_t *bytes;
    size_t pos, size, capacity;
} output_buffer;

static OPJ_BOOL seek_to(OPJ_OFF_T offset, void *ctx) {
    output_buffer *out = ctx;
    if (offset < 0 || (uint64_t)offset > SIZE_MAX) return OPJ_FALSE;
    out->pos = (size_t)offset;
    return OPJ_TRUE;
}

static OPJ_OFF_T skip_bytes(OPJ_OFF_T delta, void *ctx) {
    output_buffer *out = ctx;
    if (delta > (OPJ_OFF_T)SIZE_MAX - (OPJ_OFF_T)out->pos ||
        delta < -(OPJ_OFF_T)out->pos) return -1;
    return seek_to((OPJ_OFF_T)out->pos + delta, out) ? delta : -1;
}

static OPJ_SIZE_T write_bytes(void *src, OPJ_SIZE_T n, void *ctx) {
    output_buffer *out = ctx;
    if (n > SIZE_MAX - out->pos) return (OPJ_SIZE_T)-1;
    size_t end = out->pos + n;
    if (end > out->capacity) {
        size_t capacity = out->capacity ? out->capacity : 8192;
        while (capacity < end) capacity = capacity > SIZE_MAX / 2 ? end : 2 * capacity;
        uint8_t *bytes = realloc(out->bytes, capacity);
        if (!bytes) return (OPJ_SIZE_T)-1;
        out->bytes = bytes;
        out->capacity = capacity;
    }
    if (out->pos > out->size) memset(out->bytes + out->size, 0, out->pos - out->size);
    if (n) memcpy(out->bytes + out->pos, src, n);
    if (end > out->size) out->size = end;
    out->pos = end;
    return n;
}

uint8_t *encode_quantizer_jp2(const uint8_t *rgba, uint32_t width, uint32_t height,
                              int codestream, uint32_t *length) {
    if (!width || !height || (uint64_t)width * height > UINT32_MAX / 16) return NULL;
    size_t count = (size_t)width * height;
    output_buffer out = {0};
    opj_stream_t *stream = opj_stream_create(OPJ_J2K_STREAM_CHUNK_SIZE, OPJ_FALSE);
    opj_codec_t *codec = opj_create_compress(codestream ? OPJ_CODEC_J2K : OPJ_CODEC_JP2);
    opj_image_cmptparm_t components[4] = {0};
    for (int c = 0; c < 4; ++c) {
        components[c].dx = components[c].dy = 1;
        components[c].w = width;
        components[c].h = height;
        components[c].prec = 16;
    }
    opj_image_t *image = opj_image_create(4, components, OPJ_CLRSPC_SRGB);
    int ok = 0;
    if (!image || !codec || !stream) goto done;
    image->x1 = width;
    image->y1 = height;
    image->comps[3].alpha = 1;
    for (int c = 0; c < 4; ++c) {
        int32_t *plane = image->comps[c].data;
        for (size_t i = 0; i < count; ++i) plane[i] = 257 * rgba[4 * i + c];
    }
    opj_cparameters_t params;
    opj_set_default_encoder_parameters(&params);
    params.tcp_numlayers = 1;
    params.tcp_rates[0] = 0;
    params.cp_disto_alloc = 1;
    params.tcp_mct = 0;
    while ((1u << (params.numresolution - 1)) > width ||
           (1u << (params.numresolution - 1)) > height) --params.numresolution;

    opj_stream_set_user_data(stream, &out, NULL);
    opj_stream_set_seek_function(stream, seek_to);
    opj_stream_set_skip_function(stream, skip_bytes);
    opj_stream_set_write_function(stream, write_bytes);
    ok = opj_setup_encoder(codec, &params, image) && opj_start_compress(codec, image, stream) &&
         opj_encode(codec, stream) && opj_end_compress(codec, stream);
done:
    if (image) opj_image_destroy(image);
    if (codec) opj_destroy_codec(codec);
    if (stream) opj_stream_destroy(stream);
    if (!ok) { free(out.bytes); return NULL; }
    *length = out.size;
    return out.bytes;
}
