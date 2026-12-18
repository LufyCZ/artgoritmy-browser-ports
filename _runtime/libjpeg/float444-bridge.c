#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <setjmp.h>
#include "jpeglib.h"

typedef struct {
    struct jpeg_error_mgr pub;
    jmp_buf can_return;
} error_manager;

typedef struct {
    struct jpeg_compress_struct jpeg;
    error_manager error;
    unsigned char *output;
    unsigned long length;
} encoder;

static void on_error(j_common_ptr jpeg) {
    longjmp(((error_manager *)jpeg->err)->can_return, 1);
}
static void reset_errors(j_common_ptr jpeg) { jpeg->err->num_warnings = 0; jpeg->err->msg_code = 0; }
static void ignore_message(j_common_ptr jpeg, int level) { (void)jpeg; (void)level; }

/* metadata returns an owned malloc pointer and compressed byte length. */
int write_optimized_jpeg(const uint8_t *input, unsigned length, unsigned width,
                         unsigned height, unsigned quality, unsigned mode,
                         unsigned progressive, uint32_t metadata[2]) {
    /* 0 is 4:4:4, 1 is 4:2:0 and 2 is a single grayscale plane. */
    unsigned components = mode == 2 ? 1 : 4;
    if (!input || !width || !height || width > 65500 || height > 65500 ||
        quality < 1 || quality > 100 || mode > 2 || (uint64_t)width * height * components != length)
        return 1;
    encoder *e = calloc(1, sizeof(*e));
    if (!e) return 1;
    if (setjmp(e->error.can_return)) {
        jpeg_destroy_compress(&e->jpeg);
        free(e->output);
        free(e);
        return 1;
    }
    struct jpeg_compress_struct *jpeg = &e->jpeg;
    jpeg->err = &e->error.pub;
    jpeg->err->error_exit = on_error;
    jpeg->err->emit_message = ignore_message;
    jpeg->err->reset_error_mgr = reset_errors;
    jpeg_create_compress(jpeg);
    jpeg_mem_dest(jpeg, &e->output, &e->length);
    jpeg->image_width = width;
    jpeg->image_height = height;
    jpeg->input_components = components;
    jpeg->in_color_space = mode == 2 ? JCS_GRAYSCALE : JCS_EXT_RGBA;
    jpeg_set_defaults(jpeg);
    jpeg_set_quality(jpeg, (int)quality, TRUE);
    jpeg->dct_method = JDCT_FLOAT;
    jpeg->optimize_coding = TRUE;
    for (int i = 0; i < jpeg->num_components; i++) {
        jpeg->comp_info[i].h_samp_factor = mode == 1 && i == 0 ? 2 : 1;
        jpeg->comp_info[i].v_samp_factor = mode == 1 && i == 0 ? 2 : 1;
    }
    if (progressive)
        jpeg_simple_progression(jpeg);
    jpeg_start_compress(jpeg, TRUE);
    while (jpeg->next_scanline < jpeg->image_height) {
        JSAMPROW row = (JSAMPROW)(input + (size_t)jpeg->next_scanline * width * components);
        jpeg_write_scanlines(jpeg, &row, 1);
    }
    jpeg_finish_compress(jpeg);
    jpeg_destroy_compress(jpeg);
    metadata[0] = (uint32_t)(uintptr_t)e->output;
    metadata[1] = (uint32_t)e->length;
    free(e);
    return 0;
}
