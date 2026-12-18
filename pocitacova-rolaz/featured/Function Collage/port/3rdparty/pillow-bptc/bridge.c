/*
 * Scanline adapter for Pillow 12.1.0's BC6H and BC7 block routines.
 * The upstream block routines are dedicated to the public domain (CC0):
 * https://creativecommons.org/publicdomain/zero/1.0/
 */
#include <stdint.h>
#include <string.h>

typedef uint8_t UINT8;
typedef uint16_t UINT16;
typedef uint32_t UINT32;
typedef int16_t INT16;
typedef struct { UINT8 r, g, b, a; } rgba;

#include "bptc.inc"

/* Decode one four-scanline group. Width and rows clip the final blocks. */
void pillow_decode_bptc_row(const UINT8 *input, UINT8 *output,
                            uint32_t width, uint32_t rows, uint32_t format) {
    const uint32_t channels = format == 7 ? 4 : 3;
    for (uint32_t x = 0; x < width; x += 4, input += 16) {
        rgba decoded[16];
        if (format == 7) decode_bc7_block(decoded, input);
        else decode_bc6_block(decoded, input, format == 96);
        uint32_t columns = width - x < 4 ? width - x : 4;
        for (uint32_t y = 0; y < rows; y++) {
            UINT8 *dest = output + (y * width + x) * channels;
            for (uint32_t column = 0; column < columns; column++, dest += channels) {
                rgba *pixel = &decoded[y * 4 + column];
                dest[0] = pixel->r;
                dest[1] = pixel->g;
                dest[2] = pixel->b;
                if (channels == 4) dest[3] = pixel->a;
            }
        }
    }
}
