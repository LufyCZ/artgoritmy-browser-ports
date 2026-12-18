#include <setjmp.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include "jpeglib.h"

typedef struct {
    struct jpeg_error_mgr pub;
    jmp_buf recovery;
} error_manager;

typedef struct {
    struct jpeg_decompress_struct jpeg;
    error_manager error;
    uint8_t *pixels;
} decoder;

static void fail(j_common_ptr jpeg) {
    longjmp(((error_manager *)jpeg->err)->recovery, 1);
}

static void ignore_source(j_decompress_ptr jpeg) { (void)jpeg; }

static boolean end_of_input(j_decompress_ptr jpeg) {
    static const JOCTET end[] = {0xff, JPEG_EOI};
    jpeg->src->next_input_byte = end;
    jpeg->src->bytes_in_buffer = sizeof end;
    return TRUE;
}

static void skip_bytes(j_decompress_ptr jpeg, long count) {
    if (count <= 0) return;
    while ((size_t)count > jpeg->src->bytes_in_buffer) {
        count -= (long)jpeg->src->bytes_in_buffer;
        end_of_input(jpeg);
    }
    jpeg->src->next_input_byte += count;
    jpeg->src->bytes_in_buffer -= count;
}

static void ignore_message(j_common_ptr jpeg, int level) { (void)jpeg; (void)level; }

static void reset_errors(j_common_ptr jpeg) {
    jpeg->err->num_warnings = 0;
    jpeg->err->msg_code = 0;
}

int read_ijg6a(const uint8_t *input, size_t length, uint32_t metadata[4], int borland_float_idct) {
    decoder *d = calloc(1, sizeof(*d));
    if (!d) return -1;
    int status;
    if (setjmp(d->error.recovery)) {
        status = d->error.pub.msg_code;
        goto cleanup;
    }

    struct jpeg_decompress_struct *jpeg = &d->jpeg;
    jpeg->err = &d->error.pub;
    jpeg->err->error_exit = fail;
    jpeg->err->emit_message = ignore_message;
    jpeg->err->reset_error_mgr = reset_errors;
    jpeg_create_decompress(jpeg);
    struct jpeg_source_mgr source = {
        .next_input_byte = input, .bytes_in_buffer = length,
        .init_source = ignore_source, .fill_input_buffer = end_of_input,
        .skip_input_data = skip_bytes, .resync_to_restart = jpeg_resync_to_restart,
        .term_source = ignore_source
    };
    jpeg->src = &source;
    jpeg_read_header(jpeg, TRUE);
    if ((uint64_t)jpeg->image_width * jpeg->image_height > 178956970) {
        status = -2;
        goto cleanup;
    }
    if (borland_float_idct) jpeg->dct_method = JDCT_FLOAT;
    jpeg_start_decompress(jpeg);
    const unsigned width = jpeg->output_width, height = jpeg->output_height;
    const unsigned channels = jpeg->output_components, stride = width * channels;
    if (channels != 1 && channels != 3 && channels != 4) {
        status = -3;
        goto cleanup;
    }
    d->pixels = malloc((size_t)stride * height);
    if (!d->pixels) {
        status = -1;
        goto cleanup;
    }
    while (jpeg->output_scanline < height) {
        JSAMPROW row = d->pixels + (size_t)jpeg->output_scanline * stride;
        jpeg_read_scanlines(jpeg, &row, 1);
    }
    jpeg_finish_decompress(jpeg);
    if (channels == 4) {
        for (size_t i = 0; i < (size_t)stride * height; i++) d->pixels[i] ^= 255;
    } else if (jpeg->jpeg_color_space == JCS_RGB) {
        // VCL's RGB pass-through leaves the source component order intact,
        // then the bottom-up Windows DIB interprets those bytes as BGR.
        for (size_t i = 0; i < (size_t)stride * height; i += 3) {
            uint8_t red = d->pixels[i];
            d->pixels[i] = d->pixels[i + 2];
            d->pixels[i + 2] = red;
        }
    }
    metadata[0] = width;
    metadata[1] = height;
    metadata[2] = channels;
    metadata[3] = (uintptr_t)d->pixels;
    d->pixels = NULL;
    status = 0;

cleanup:
    jpeg_destroy_decompress(&d->jpeg);
    free(d->pixels);
    free(d);
    return status;
}
