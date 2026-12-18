#include <stdint.h>
#include "zlib.h"

static int init_png_stream(z_stream *stream) {
    return deflateInit2(stream, 6, Z_DEFLATED, 15, 9, Z_FILTERED);
}

uint32_t png_zlib_bound(uint32_t length) {
    z_stream stream = {0};
    if (init_png_stream(&stream) != Z_OK) return 0;
    uint32_t bound = deflateBound(&stream, length);
    deflateEnd(&stream);
    return bound;
}

/* Pillow feeds filtered rows separately and refills its bounded output
 * buffer. Giving deflate a single large buffer changes some block decisions. */
uint32_t png_zlib_rows(const uint8_t *input, uint32_t length, uint32_t row_size,
                       uint8_t *output, uint32_t capacity, uint32_t block_size) {
    if (!row_size || length % row_size || !block_size) return 0;
    z_stream stream = {0};
    if (init_png_stream(&stream) != Z_OK) return 0;
    uint32_t result = 0;
    for (;;) {
        if (!stream.avail_out) {
            if (stream.total_out >= capacity) break;
            uint32_t remain = capacity - stream.total_out;
            stream.next_out = output + stream.total_out;
            stream.avail_out = remain < block_size ? remain : block_size;
        }
        if (!stream.avail_in && length) {
            stream.next_in = (Bytef *)input;
            stream.avail_in = row_size;
            input += row_size;
            length -= row_size;
        }
        int status = deflate(&stream, length || stream.avail_in ? Z_NO_FLUSH : Z_FINISH);
        if (status == Z_STREAM_END) { result = stream.total_out; break; }
        if (status != Z_OK) break;
    }
    deflateEnd(&stream);
    return result;
}
