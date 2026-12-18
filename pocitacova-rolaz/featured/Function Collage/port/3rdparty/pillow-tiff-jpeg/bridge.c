/* Memory-backed libtiff adapter and additional TIFF strip decompressors. */
#include <lzma.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <tiffio.h>
#include <zstd.h>

int pillow_tiff_unpack(uint16_t method, const uint8_t *source, size_t length,
                       uint8_t *target, size_t count) {
    if (method == COMPRESSION_ZSTD) {
        ZSTD_DStream *stream = ZSTD_createDStream();
        if (!stream) return 0;
        size_t status = ZSTD_initDStream(stream);
        ZSTD_inBuffer input = {source, length, 0};
        ZSTD_outBuffer output = {target, count, 0};
        if (!ZSTD_isError(status)) {
            do {
                status = ZSTD_decompressStream(stream, &output, &input);
            } while (!ZSTD_isError(status) && status && input.pos < length && output.pos < count);
        }
        ZSTD_freeDStream(stream);
        return !ZSTD_isError(status) && output.pos == count;
    }
    if (method == COMPRESSION_LZMA) {
        lzma_stream stream = LZMA_STREAM_INIT;
        if (lzma_stream_decoder(&stream, UINT64_MAX, 0) != LZMA_OK) {
            lzma_end(&stream);
            return 0;
        }
        stream.next_in = source;
        stream.avail_in = length;
        stream.next_out = target;
        stream.avail_out = count;
        while (lzma_code(&stream, LZMA_RUN) == LZMA_OK && stream.avail_out) {}
        const int complete = stream.avail_out == 0;
        lzma_end(&stream);
        return complete;
    }
    return 0;
}

typedef struct {
    const uint8_t *bytes;
    size_t size;
    size_t position;
} MemoryInput;

static tmsize_t read_bytes(thandle_t handle, void *target, tmsize_t count) {
    MemoryInput *in = handle;
    if (count < 0 || in->position >= in->size) return 0;
    size_t n = in->size - in->position;
    if (n > (size_t)count) n = (size_t)count;
    memcpy(target, in->bytes + in->position, n);
    in->position += n;
    return (tmsize_t)n;
}

static tmsize_t no_write(thandle_t handle, void *buffer, tmsize_t count) {
    (void)handle; (void)buffer; (void)count;
    return -1;
}

static toff_t seek_bytes(thandle_t handle, toff_t offset, int mode) {
    MemoryInput *in = handle;
    // Relative offsets use the signed interpretation of libtiff's offset type.
    uint64_t next = offset;
    if (mode == SEEK_CUR || mode == SEEK_END) {
        const uint64_t base = mode == SEEK_CUR ? in->position : in->size;
        if (offset > INT64_MAX) {
            const uint64_t backwards = 0 - offset;
            if (backwards > base) return (toff_t)-1;
            next = base - backwards;
        } else {
            next = base + offset;
        }
    } else if (mode != SEEK_SET) {
        return (toff_t)-1;
    }
    if (next > SIZE_MAX) return (toff_t)-1;
    in->position = (size_t)next;
    return next;
}

static int no_close(thandle_t handle) { (void)handle; return 0; }
static toff_t byte_size(thandle_t handle) { return ((MemoryInput *)handle)->size; }
static int ignore_message(TIFF *tiff, void *data, const char *module, const char *format, va_list args) {
    (void)tiff; (void)data; (void)module; (void)format; (void)args;
    return 1;
}

static int decode_ycbcr(TIFF *tif, uint8_t *output, uint32_t w, uint32_t h, int stop_on_error) {
    TIFFRGBAImage image;
    char message[1024] = {0};
    if (!TIFFRGBAImageOK(tif,message) || !TIFFRGBAImageBegin(&image,tif,stop_on_error,message)) return 0;
    image.orientation = ORIENTATION_TOPLEFT;
    image.req_orientation = ORIENTATION_TOPLEFT;
    uint32_t rows = h;
    if (TIFFIsTiled(tif)) TIFFGetFieldDefaulted(tif, TIFFTAG_TILELENGTH, &rows);
    else TIFFGetFieldDefaulted(tif, TIFFTAG_ROWSPERSTRIP, &rows);
    if (!rows || rows > h) rows = h;
    size_t pixels = (uint64_t)rows * w;
    uint32_t *buffer = pixels <= SIZE_MAX / 4 ? calloc(pixels, 4) : NULL;
    int ok = buffer != NULL;
    for (uint32_t top = 0; ok && top < h; top += rows) {
        uint32_t read = rows < h - top ? rows : h - top;
        image.row_offset = (int)top;
        if (!TIFFRGBAImageGet(&image, buffer, w, read)) {
            ok = 0;
            break;
        }
        for (size_t i = 0; i < (size_t)w * read; i++, output += 3) {
            output[0] = TIFFGetR(buffer[i]);
            output[1] = TIFFGetG(buffer[i]);
            output[2] = TIFFGetB(buffer[i]);
        }
    }
    free(buffer);
    TIFFRGBAImageEnd(&image);
    return ok;
}

static int decode_blocks(TIFF *tif, uint8_t *output, uint32_t w, uint32_t h, uint16_t samples,
                         uint16_t planar, uint32_t bands) {
    const int tiled = TIFFIsTiled(tif);
    const int separate = planar == PLANARCONFIG_SEPARATE;
    const uint32_t stride = separate ? 1 : samples;
    uint32_t block_w = w, block_h = h;
    if (tiled) {
        if (!TIFFGetField(tif, TIFFTAG_TILEWIDTH, &block_w) ||
            !TIFFGetField(tif, TIFFTAG_TILELENGTH, &block_h)) return 0;
    } else {
        TIFFGetFieldDefaulted(tif, TIFFTAG_ROWSPERSTRIP, &block_h);
        if (block_h > h) block_h = h;
    }
    const uint64_t row = tiled ? TIFFTileRowSize64(tif) : TIFFScanlineSize64(tif);
    const uint64_t bytes = tiled ? TIFFTileSize64(tif) : TIFFStripSize64(tif);
    if (!block_h || !block_w || !bytes || bytes > INT32_MAX ||
        row < (uint64_t)block_w * stride || row > bytes) return 0;
    uint8_t *buffer = malloc((size_t)bytes);
    if (!buffer) return 0;
    int ok = 1;
    for (uint32_t plane = 0; plane < (separate ? bands : 1) && ok; plane++) {
        for (uint32_t y = 0; y < h && ok; y += block_h) {
            const uint32_t rows = block_h < h - y ? block_h : h - y;
            for (uint32_t x = 0; x < w; x += block_w) {
                const uint32_t cols = block_w < w - x ? block_w : w - x;
                tmsize_t n;
                if (tiled) {
                    const uint32_t tile = TIFFComputeTile(tif,x,y,0,plane);
                    n = TIFFReadEncodedTile(tif,tile,buffer,(tmsize_t)bytes);
                } else {
                    const uint32_t strip = TIFFComputeStrip(tif,y,plane);
                    n = TIFFReadEncodedStrip(tif,strip,buffer,(tmsize_t)bytes);
                }
                if (n < 0 || (uint64_t)n < row * (rows-1) + (uint64_t)cols * stride) {
                    ok = 0;
                    break;
                }
                for (uint32_t j = 0; j < rows; j++) {
                    const uint8_t *src = buffer + row*j;
                    uint8_t *dest = output + ((size_t)(y+j)*w+x)*bands + plane;
                    for (uint32_t i = 0; i < cols; i++, dest += bands, src += stride) {
                        if (separate) *dest = *src;
                        else memcpy(dest, src, bands);
                    }
                }
            }
        }
    }
    free(buffer);
    return ok;
}

uint8_t *pillow_tiff_jpeg_decode(const uint8_t *source, size_t length, uint32_t w, uint32_t h,
                                uint32_t bands) {
    const uint64_t n = (uint64_t)w * h * bands;
    if (!w || !h || !bands || bands > 4 || n > INT32_MAX) return NULL;
    MemoryInput in = {source,length,0};
    TIFFOpenOptions *opts = TIFFOpenOptionsAlloc();
    if (!opts) return NULL;
    TIFFOpenOptionsSetErrorHandlerExtR(opts,ignore_message,NULL);
    TIFFOpenOptionsSetWarningHandlerExtR(opts,ignore_message,NULL);
    TIFF *tif = TIFFClientOpenExt("memory","rC",&in,read_bytes,no_write,seek_bytes,no_close,byte_size,
                                 NULL,NULL,opts);
    TIFFOpenOptionsFree(opts);
    if (!tif) return NULL;
    uint8_t *result = NULL;
    uint32_t width = 0, height = 0;
    uint16_t bits = 0, samples = 0, planar = 0, photo = 0, method = 0;
    TIFFGetField(tif, TIFFTAG_IMAGEWIDTH, &width);
    TIFFGetField(tif, TIFFTAG_IMAGELENGTH, &height);
    TIFFGetFieldDefaulted(tif, TIFFTAG_BITSPERSAMPLE, &bits);
    TIFFGetFieldDefaulted(tif, TIFFTAG_SAMPLESPERPIXEL, &samples);
    TIFFGetFieldDefaulted(tif, TIFFTAG_PLANARCONFIG, &planar);
    TIFFGetFieldDefaulted(tif, TIFFTAG_PHOTOMETRIC, &photo);
    TIFFGetFieldDefaulted(tif, TIFFTAG_COMPRESSION, &method);
    const int jpeg = method == COMPRESSION_OJPEG || method == COMPRESSION_JPEG;
    const int webp = method == COMPRESSION_WEBP;
    if (w != width || h != height || bits != 8 || samples < bands ||
        (!jpeg && !webp && (photo != PHOTOMETRIC_YCBCR || samples != 3 || method == COMPRESSION_NONE))) goto done;

    result = malloc((size_t)n);
    if (result) {
        int ok = photo == PHOTOMETRIC_YCBCR ? bands == 3 && decode_ycbcr(tif,result,w,h,jpeg) :
            decode_blocks(tif,result,w,h,samples,planar,bands);
        if (!ok) {
            free(result);
            result = NULL;
        }
    }
done:
    TIFFClose(tif);
    return result;
}
