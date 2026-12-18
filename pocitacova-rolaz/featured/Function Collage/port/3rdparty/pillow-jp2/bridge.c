#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "openjpeg.h"

typedef struct {
    uint8_t *bytes;
    size_t pos, size, capacity;
    int writing;
} buffer;

static OPJ_BOOL seek(OPJ_OFF_T offset, void *ctx) {
    buffer *b = ctx;
    if (offset < 0 || (uint64_t)offset > SIZE_MAX) return OPJ_FALSE;
    if (!b->writing && (size_t)offset > b->size) return OPJ_FALSE;
    b->pos = (size_t)offset;
    return OPJ_TRUE;
}

static OPJ_OFF_T skip(OPJ_OFF_T n, void *ctx) {
    buffer *b = ctx;
    return seek((OPJ_OFF_T)b->pos + n, ctx) ? n : (OPJ_OFF_T)-1;
}

static OPJ_SIZE_T read_bytes(void *dest, OPJ_SIZE_T n, void *ctx) {
    buffer *b = ctx;
    if (b->pos >= b->size) return (OPJ_SIZE_T)-1;
    if (n > b->size - b->pos) n = b->size - b->pos;
    memcpy(dest, b->bytes + b->pos, n);
    b->pos += n;
    return n;
}

static OPJ_SIZE_T write_bytes(void *src, OPJ_SIZE_T n, void *ctx) {
    buffer *b = ctx;
    if (n > SIZE_MAX - b->pos) return (OPJ_SIZE_T)-1;
    size_t end = b->pos + n;
    if (end > b->capacity) {
        size_t capacity = b->capacity ? b->capacity : 8192;
        while (capacity < end) capacity = capacity > SIZE_MAX / 2 ? end : 2 * capacity;
        uint8_t *bytes = realloc(b->bytes, capacity);
        if (!bytes) return (OPJ_SIZE_T)-1;
        b->bytes = bytes;
        b->capacity = capacity;
    }
    if (b->pos > b->size) memset(b->bytes + b->size, 0, b->pos - b->size);
    memcpy(b->bytes + b->pos, src, n);
    if (end > b->size) b->size = end;
    b->pos = end;
    return n;
}

static opj_stream_t *stream_for(buffer *b) {
    opj_stream_t *stream = opj_stream_create(OPJ_J2K_STREAM_CHUNK_SIZE, !b->writing);
    if (!stream) return NULL;
    opj_stream_set_user_data(stream, b, NULL);
    opj_stream_set_seek_function(stream, seek);
    opj_stream_set_skip_function(stream, skip);
    if (b->writing) opj_stream_set_write_function(stream, write_bytes);
    else {
        opj_stream_set_user_data_length(stream, b->size);
        opj_stream_set_read_function(stream, read_bytes);
    }
    return stream;
}

uint8_t *pillow_encode_jp2(const uint8_t *rgb, uint32_t width, uint32_t height,
                          int codestream, uint32_t *length) {
    if (!width || !height || (uint64_t)width * height > UINT32_MAX / 12) return NULL;
    size_t count = (size_t)width * height;
    buffer b = {.writing = 1};
    opj_stream_t *stream = stream_for(&b);
    opj_codec_t *codec = opj_create_compress(codestream ? OPJ_CODEC_J2K : OPJ_CODEC_JP2);
    opj_image_cmptparm_t components[3] = {0};
    for (int c = 0; c < 3; c++) {
        components[c].dx = components[c].dy = 1;
        components[c].w = width;
        components[c].h = height;
        components[c].prec = 8;
    }
    opj_image_t *image = opj_image_tile_create(3, components, OPJ_CLRSPC_SRGB);
    uint8_t *tile = malloc(count * 3);
    int ok = 0;
    if (!image || !codec || !stream || !tile) goto done;
    image->x1 = width;
    image->y1 = height;
    opj_cparameters_t params;
    opj_set_default_encoder_parameters(&params);
    params.cp_tdx = params.cp_tdy = 1;
    params.tcp_numlayers = 1;
    params.tcp_rates[0] = 0;
    params.cp_disto_alloc = 1;
    while ((1u << (params.numresolution - 1)) > width ||
           (1u << (params.numresolution - 1)) > height) --params.numresolution;
    for (size_t i = 0; i < count; i++) for (int c = 0; c < 3; c++) {
        tile[c * count + i] = rgb[3 * i + c];
    }
    ok = opj_setup_encoder(codec, &params, image) && opj_start_compress(codec, image, stream) &&
         opj_write_tile(codec, 0, tile, count * 3, stream) && opj_end_compress(codec, stream);
done:
    free(tile);
    if (image) opj_image_destroy(image);
    if (codec) opj_destroy_codec(codec);
    if (stream) opj_stream_destroy(stream);
    if (!ok) { free(b.bytes); return NULL; }
    *length = b.size;
    return b.bytes;
}

static uint32_t pillow_sample(uint32_t word, uint32_t precision, int is_signed, uint32_t bits) {
    /* Pillow adds a midpoint to signed samples and rounds before discarding
       low bits. The final store truncates to 8 or 16 bits, rather than clipping. */
    if (is_signed) word += 1u << (precision - 1);
    if (precision > bits) {
        uint32_t shift = precision - bits;
        return (word + (1u << (shift - 1))) >> shift;
    }
    return word << (bits - precision);
}

static int32_t ycc_table_value(int32_t sample, int32_t coefficient) {
    /* Pillow's six-fractional-bit tables add 0.5 before truncating. */
    return ((sample - 128) * coefficient * 64 + 50000) / 100000;
}

static uint8_t clip_color(int value) {
    return value < 0 ? 0 : value > 255 ? 255 : (uint8_t)value;
}

static int floor_div_64(int value) {
    return value < 0 ? (value - 63) / 64 : value / 64;
}

static uint8_t *decode_color_tiles(opj_codec_t *codec, opj_stream_t *stream,
    const opj_image_t *image, uint32_t width, uint32_t height, int ycc) {
    const uint32_t channels = image->numcomps;
    uint8_t *pixels = calloc((size_t)width * height, channels);
    uint8_t *tile = NULL;
    uint32_t capacity = 0;
    uint32_t sample_bytes[4], total_bytes = 0;
    int16_t table[4][256];
    if (!pixels) return NULL;
    for (uint32_t c = 0; c < channels; c++) {
        uint32_t len = (image->comps[c].prec + 7) / 8;
        sample_bytes[c] = len == 3 ? 4 : len;
        total_bytes += sample_bytes[c];
    }
    if (ycc) for (int i = 0; i < 256; i++) {
        table[0][i] = ycc_table_value(i, 140200);
        table[1][i] = ycc_table_value(i, -34414);
        table[2][i] = ycc_table_value(i, -71414);
        table[3][i] = ycc_table_value(i, 177200);
    }
    for (;;) {
        uint32_t index, size, components;
        int32_t x0, y0, x1, y1;
        OPJ_BOOL more;
        if (!opj_read_tile_header(codec, stream, &index, &size, &x0, &y0, &x1, &y1,
                &components, &more)) goto fail;
        if (!more) break;
        if (components != channels || x0 < 0 || y0 < 0 || x1 <= x0 || y1 <= y0 ||
            (uint32_t)x0 < image->x0 || (uint32_t)y0 < image->y0 ||
            (uint32_t)x1 > image->x1 || (uint32_t)y1 > image->y1) goto fail;
        uint32_t w = x1 - x0, h = y1 - y0;
        const uint32_t padded = w * h * total_bytes;
        if (size < padded) size = padded;
        if (size > (uint64_t)width * height * 16) goto fail;
        if (size > capacity) {
            uint8_t *next = realloc(tile, size);
            if (!next) goto fail;
            tile = next;
            capacity = size;
        }
        memset(tile, 0, size);
        if (!opj_decode_tile_data(codec, index, tile, size, stream)) goto fail;

        /* Pillow's unpacker steps through component offsets using floor
           tile dimensions, even though OpenJPEG packs whole edge samples. */
        uint32_t stride[4], offset[4], base = 0;
        for (uint32_t c = 0; c < channels; c++) {
            const opj_image_comp_t *plane = image->comps + c;
            stride[c] = w / plane->dx;
            offset[c] = base;
            base += sample_bytes[c] * stride[c] * (h / plane->dy);
        }
        for (uint32_t y = 0; y < h; y++) {
            uint8_t *row = pixels + ((size_t)((uint32_t)y0 - image->y0 + y) * width +
                ((uint32_t)x0 - image->x0)) * channels;
            for (uint32_t x = 0; x < w; x++, row += channels) {
                for (uint32_t c = 0; c < channels; c++) {
                    const opj_image_comp_t *plane = image->comps + c;
                    uint64_t pos = offset[c] + ((uint64_t)(y / plane->dy) * stride[c] +
                        x / plane->dx) * sample_bytes[c];
                    if (pos + sample_bytes[c] > size) goto fail;
                    uint32_t word = 0;
                    for (uint32_t j = 0; j < sample_bytes[c]; j++)
                        word |= (uint32_t)tile[pos + j] << (8 * j);
                    row[c] = (uint8_t)pillow_sample(word, plane->prec, plane->sgnd, 8);
                }
                if (ycc) {
                    int luma = row[0], cb = row[1], cr = row[2];
                    row[0] = clip_color(luma + floor_div_64(table[0][cr]));
                    row[1] = clip_color(luma + floor_div_64(table[1][cb] + table[2][cr]));
                    row[2] = clip_color(luma + floor_div_64(table[3][cb]));
                }
            }
        }
    }
    if (!opj_end_decompress(codec, stream)) goto fail;
    free(tile);
    return pixels;
fail:
    free(tile);
    free(pixels);
    return NULL;
}

uint8_t *pillow_decode_jp2(uint8_t *data, uint32_t size, int codestream, unsigned mode_flags, uint32_t *info) {
    const unsigned indexed = mode_flags & 1, gray16 = mode_flags & 2, cmyk = mode_flags & 4;
    buffer b = {.bytes = data, .size = size};
    opj_stream_t *stream = stream_for(&b);
    opj_codec_t *codec = opj_create_decompress(codestream ? OPJ_CODEC_J2K : OPJ_CODEC_JP2);
    opj_image_t *image = NULL;
    uint8_t *pixels = NULL;
    opj_dparameters_t params;
    opj_set_default_decoder_parameters(&params);
    if (indexed) params.flags |= OPJ_DPARAMETERS_IGNORE_PCLR_CMAP_CDEF_FLAG;
    if (!codec || !stream || !opj_setup_decoder(codec, &params) ||
        !opj_read_header(stream, codec, &image)) goto done;
    if (image->x1 <= image->x0 || image->y1 <= image->y0) goto done;
    uint32_t w = image->x1 - image->x0, h = image->y1 - image->y0;
    uint32_t channels = image->numcomps;
    if (!w || !h || (uint64_t)w * h > UINT32_MAX / 16 || channels < 1 || channels > 4) goto done;
    int first_subsampled = -1;
    for (uint32_t c = 0; c < channels; c++) {
        opj_image_comp_t *plane = image->comps + c;
        if (!plane->dx || !plane->dy || !plane->prec || plane->prec > 31) goto done;
        if (first_subsampled < 0 && (plane->dx != 1 || plane->dy != 1)) first_subsampled = (int)c;
    }
    OPJ_COLOR_SPACE space = image->color_space;
    if (channels >= 3 && (space == OPJ_CLRSPC_UNKNOWN || space == OPJ_CLRSPC_UNSPECIFIED))
        space = first_subsampled == 1 || first_subsampled == 2 ? OPJ_CLRSPC_SYCC : OPJ_CLRSPC_SRGB;
    if (indexed && (channels > 2 || space != OPJ_CLRSPC_SRGB)) goto done;
    if (cmyk && (channels != 4 || space != OPJ_CLRSPC_CMYK)) goto done;
    /* A boxed file's mode comes from IHDR, not its codestream precision. */
    uint32_t bits = channels == 1 && (codestream ? image->comps[0].prec > 8 : gray16 != 0) ? 16 : 8;
    if (first_subsampled >= 0 || space == OPJ_CLRSPC_SYCC) {
        if (channels < 3 || !(space == OPJ_CLRSPC_SYCC || space == OPJ_CLRSPC_SRGB || cmyk ||
            (space == OPJ_CLRSPC_GRAY && channels == 4))) goto done;
        pixels = decode_color_tiles(codec, stream, image, w, h, space == OPJ_CLRSPC_SYCC);
        if (pixels) { info[0] = w; info[1] = h; info[2] = channels; info[3] = 8; }
        goto done;
    }
    if (!opj_decode(codec, stream, image) || !opj_end_decompress(codec, stream) ||
        image->numcomps != channels || image->color_space == OPJ_CLRSPC_SYCC ||
        image->color_space == OPJ_CLRSPC_EYCC || (image->color_space == OPJ_CLRSPC_CMYK && !cmyk)) goto done;
    size_t count = (size_t)w * h;
    pixels = malloc(count * channels * (bits / 8));
    if (!pixels) goto done;
    for (uint32_t c = 0; c < channels; c++) {
        const opj_image_comp_t *plane = image->comps + c;
        if (!plane->data || plane->w != w || plane->h != h) { free(pixels); pixels = NULL; goto done; }
        for (size_t i = 0; i < count; i++) {
            uint32_t sample = pillow_sample((uint32_t)plane->data[i], plane->prec, plane->sgnd, bits);
            if (bits == 16) ((uint16_t *)pixels)[i] = (uint16_t)sample;
            else pixels[i * channels + c] = (uint8_t)sample;
        }
    }
    info[0] = w; info[1] = h; info[2] = channels; info[3] = bits;
done:
    if (image) opj_image_destroy(image);
    if (codec) opj_destroy_codec(codec);
    if (stream) opj_stream_destroy(stream);
    return pixels;
}
