#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <setjmp.h>
#include "jpeglib.h"
#include "jerror.h"

enum { BROKEN = 1, TRUNCATED, TOO_LARGE, NO_MEMORY };

typedef struct {
    struct jpeg_error_mgr pub;
    jmp_buf can_return;
} error_manager;

typedef struct {
    struct jpeg_decompress_struct jpeg;
    error_manager error;
    uint8_t *pixels;
    boolean starting;
} decoder;

static void on_error(j_common_ptr jpeg) {
    longjmp(((error_manager *)jpeg->err)->can_return, 1);
}
static void ignore_message(j_common_ptr jpeg, int level) { (void)jpeg; (void)level; }
static void ignore_source(j_decompress_ptr jpeg) { (void)jpeg; }
static boolean at_end(j_decompress_ptr jpeg) { (void)jpeg; return FALSE; }
static void skip_bytes(j_decompress_ptr jpeg, long count) {
    if (count <= 0) return;
    size_t skip = (size_t)count;
    if (skip > jpeg->src->bytes_in_buffer) skip = jpeg->src->bytes_in_buffer;
    jpeg->src->next_input_byte += skip;
    jpeg->src->bytes_in_buffer -= skip;
}
static void reset_errors(j_common_ptr jpeg) {
    jpeg->err->num_warnings = 0;
    jpeg->err->msg_code = 0;
}

/* On success, metadata returns width, height, channel count and owned pixels.
 * On suspension, its first word holds the unconsumed source byte count.
 * If the first scan fails due to a missing quantization table, the first two
 * words hold the dimensions read from the completed header. */
int pillow_read_jpeg(const uint8_t *input, size_t length, uint32_t metadata[4], int box_upsampling, int borland_float_idct) {
    metadata[0] = 0;
    metadata[1] = 0;
    decoder *d = calloc(1, sizeof(*d));
    if (!d) return NO_MEMORY;
    if (setjmp(d->error.can_return)) {
        if (d->starting && d->jpeg.input_scan_number == 1 && d->error.pub.msg_code == JERR_NO_QUANT_TABLE) {
            metadata[0] = d->jpeg.image_width;
            metadata[1] = d->jpeg.image_height;
        }
        jpeg_destroy_decompress(&d->jpeg);
        free(d->pixels);
        free(d);
        return BROKEN;
    }
    int result = TRUNCATED;
    struct jpeg_decompress_struct *jpeg = &d->jpeg;
    jpeg->err = &d->error.pub;
    jpeg->err->error_exit = on_error;
    jpeg->err->emit_message = ignore_message;
    jpeg->err->reset_error_mgr = reset_errors;
    jpeg_create_decompress(jpeg);

    struct jpeg_source_mgr source = {
        .next_input_byte = input, .bytes_in_buffer = length,
        .init_source = ignore_source, .fill_input_buffer = at_end,
        .skip_input_data = skip_bytes, .resync_to_restart = jpeg_resync_to_restart,
        .term_source = ignore_source
    };
    jpeg->src = &source;
    if (jpeg_read_header(jpeg, TRUE) != JPEG_HEADER_OK) goto done;
    // Pillow treats unsupported source/component configurations as errors.
    switch (jpeg->num_components) {
        case 1: jpeg->out_color_space = JCS_GRAYSCALE; break;
        case 3: jpeg->out_color_space = JCS_RGB; break;
        case 4: jpeg->out_color_space = JCS_CMYK; break;
        default: result = BROKEN; goto done;
    }
    // Same hard pixel limit as the Pillow runtime's decompression bomb check.
    if ((uint64_t)jpeg->image_width * jpeg->image_height > 178956970) {
        result = TOO_LARGE;
        goto done;
    }

    // Callers targeting legacy JPEG implementations may opt into box upsampling.
    if (box_upsampling) jpeg->do_fancy_upsampling = FALSE;
    if (borland_float_idct) jpeg->dct_method = JDCT_FLOAT;
    d->starting = TRUE;
    if (!jpeg_start_decompress(jpeg)) goto done;
    d->starting = FALSE;
    const unsigned width = jpeg->output_width, height = jpeg->output_height;
    const unsigned channels = jpeg->output_components, stride = width * channels;
    d->pixels = malloc(stride * height);
    if (!d->pixels) { result = NO_MEMORY; goto done; }
    while (jpeg->output_scanline < height) {
        JSAMPROW row = d->pixels + jpeg->output_scanline * stride;
        if (jpeg_read_scanlines(jpeg, &row, 1) != 1) goto done;
    }
    // Pillow accepts suspension at this point when every scanline was read.
    jpeg_finish_decompress(jpeg);
    if (channels == 4) {
        for (size_t i = 0; i < (size_t)stride * height; i++) d->pixels[i] ^= 255;
    }
    metadata[0] = width;
    metadata[1] = height;
    metadata[2] = channels;
    metadata[3] = (uintptr_t)d->pixels;
    d->pixels = NULL;
    result = 0;
done:
    if (result == TRUNCATED) metadata[0] = (uint32_t)source.bytes_in_buffer;
    jpeg_destroy_decompress(jpeg);
    free(d->pixels);
    free(d);
    return result;
}
