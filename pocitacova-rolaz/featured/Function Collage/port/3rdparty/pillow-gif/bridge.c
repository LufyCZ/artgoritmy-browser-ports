#include "Imaging.h"
#include "Gif.h"

/* ImagingQuantize writes its result into this preallocated indexed raster.
 * The reactor runs synchronously and never calls back into its host. */
static Imaging indexed_result;

Imaging ImagingNewDirty(ModeID mode, int width, int height) {
    (void)mode; (void)width; (void)height;
    return indexed_result;
}
void ImagingSectionEnter(ImagingSectionCookie *cookie) { (void)cookie; }
void ImagingSectionLeave(ImagingSectionCookie *cookie) { (void)cookie; }
void *ImagingError_MemoryError(void) { return NULL; }
void *ImagingError_ModeError(void) { return NULL; }
void *ImagingError_ValueError(const char *message) { (void)message; return NULL; }

static void pack_indexed(uint8_t *out, const uint8_t *in, int length) {
    memcpy(out, in, length);
}
static void word(uint8_t *out, unsigned n) {
    out[0] = n & 255;
    out[1] = n >> 8;
}

uint32_t pillow_encode_gif(const uint8_t *rgb, uint32_t width, uint32_t height,
                           uint8_t *out, uint32_t capacity) {
    const size_t count = (size_t)width * height;
    if (!width || !height || width > 4000 || height > 4000 || capacity < 799) return 0;
    uint32_t length = 0;
    int32_t *pixels = malloc(count * sizeof(*pixels));
    uint8_t *indices = malloc(count);
    char **rows = malloc(height * sizeof(*rows));
    uint8_t **indexed_rows = malloc(height * sizeof(*indexed_rows));
    uint8_t *line = malloc(width);
    GIFENCODERSTATE *encoder = calloc(1, sizeof(*encoder));

    if (!pixels || !indices || !rows || !indexed_rows || !line || !encoder) goto done;
    for (size_t p = 0; p < count; p++) {
        const size_t i = p * 3;
        pixels[p] = rgb[i] | ((uint32_t)rgb[i + 1] << 8) | ((uint32_t)rgb[i + 2] << 16);
    }
    for (size_t y = 0; y < height; y++) {
        rows[y] = (char *)(pixels + y * width);
        indexed_rows[y] = indices + y * width;
    }

    struct ImagingMemoryInstance original = {.mode = IMAGING_MODE_RGB, .xsize = width,
        .ysize = height, .image = rows, .image32 = (int32_t **)rows, .pixelsize = 4};
    struct ImagingPaletteInstance palette = {.mode = IMAGING_MODE_RGB};
    struct ImagingMemoryInstance indexed = {.mode = IMAGING_MODE_P, .xsize = width,
        .ysize = height, .image = (char **)indexed_rows, .image8 = indexed_rows,
        .palette = &palette, .pixelsize = 1};
    indexed_result = &indexed;
    const Imaging result = ImagingQuantize(&original, 256, 0, 0);
    indexed_result = NULL;
    if (!result || !palette.size || palette.size > 256) goto done;
    free(pixels);
    pixels = NULL;

    int colors = palette.size;
    uint8_t table[768] = {0};
    for (int i = 0; i < colors; i++) memcpy(table + 3 * i, palette.palette + 4 * i, 3);

    if (count < 512 * 512) {
        uint8_t used[256] = {0};
        unsigned n = 0, max_used = 0, palette_capacity = 1;
        for (size_t i = 0; i < count; i++) used[indices[i]] = 1;
        for (unsigned i = 0; i < 256; i++) if (used[i]) { n++; max_used = i; }
        while (palette_capacity < (unsigned)colors) palette_capacity <<= 1;
        if (max_used >= n || (palette_capacity > 2 && n <= palette_capacity / 2)) {
            uint8_t remap[256] = {0};
            unsigned j = 0;
            for (unsigned i = 0; i < 256; i++) if (used[i]) {
                memmove(table + j * 3, table + i * 3, 3);
                remap[i] = j++;
            }
            colors = n;
            for (size_t i = 0; i < count; i++) indices[i] = remap[indices[i]];
        }
    }

    // Pillow's GIF87a header, including the minimum four-entry color table.
    unsigned table_size = 4, size_flag = 1;
    while (table_size < (unsigned)colors) { table_size <<= 1; size_flag++; }
    const int interlace = width >= 16 && height >= 16;
    memset(out, 0, 24 + table_size * 3);
    memcpy(out, "GIF87a", 6);
    word(out + 6, width);
    word(out + 8, height);
    out[10] = 128 | size_flag;
    memcpy(out + 13, table, colors * 3);
    unsigned offset = 13 + table_size * 3;
    out[offset] = ',';
    word(out + offset + 5, width);
    word(out + offset + 7, height);
    out[offset + 9] = interlace ? 64 : 0;
    out[offset + 10] = 8;
    offset += 11;

    struct ImagingCodecStateInstance state = {.xsize = width, .ysize = height,
        .shuffle = pack_indexed, .buffer = line, .context = encoder};
    encoder->bits = 8;
    encoder->interlace = interlace;
    do {
        unsigned available = capacity - offset - 2;
        if (available < 5) goto done;
        int chunk = ImagingGifEncode(&indexed, &state, out + offset,
            available < 65536 ? available : 65536);
        if (chunk <= 0 || state.errcode < 0) goto done;
        offset += chunk;
    } while (state.errcode != IMAGING_CODEC_END);
    out[offset++] = 0;
    out[offset++] = ';';
    length = offset;

done:
    free(encoder);
    free(line);
    free(indexed_rows);
    free(rows);
    free(indices);
    free(pixels);
    return length;
}
