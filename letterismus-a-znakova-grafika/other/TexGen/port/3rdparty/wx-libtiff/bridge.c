/* Memory-only adapter for the wxWidgets 2.8.10 TIFF import path. */
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "tiffio.h"

typedef struct {
    const uint8_t *bytes;
    uint32_t length, pos;
} Input;
static uint32 width, height, alpha;
static char diagnostic[4096];
static int failed, failure_kind;

static tsize_t read_memory(thandle_t handle, tdata_t out, tsize_t count) {
    Input *in = handle;
    if (count < 0 || in->pos >= in->length) return 0;
    uint32_t n = in->length - in->pos;
    if (n > (uint32_t)count) n = count;
    memcpy(out, in->bytes + in->pos, n);
    in->pos += n;
    return n;
}
static tsize_t no_write(thandle_t h, tdata_t src, tsize_t n) {
    (void)h; (void)src; (void)n;
    return 0;
}
static toff_t seek_memory(thandle_t handle, toff_t offset, int mode) {
    Input *in = handle;
    int64_t next;
    if (mode == SEEK_SET) next = offset;
    else if (mode == SEEK_CUR) next = (int64_t)in->pos + (int32_t)offset;
    else if (mode == SEEK_END) next = (int64_t)in->length + (int32_t)offset;
    else return (toff_t)-1;
    if (next < 0 || next > in->length) return (toff_t)-1;
    return in->pos = (uint32_t)next;
}
static int no_close(thandle_t h) { (void)h; return 0; }
static toff_t stream_size(thandle_t handle) { return ((Input *)handle)->length; }
static int no_map(thandle_t h, tdata_t *b, toff_t *n) { (void)h; (void)b; (void)n; return 0; }
static void no_unmap(thandle_t h, tdata_t b, toff_t n) { (void)h; (void)b; (void)n; }

static void record_message(const char *module, const char *format, va_list args) {
    size_t n = strlen(diagnostic);
    if (n+2 >= sizeof(diagnostic)) return;
    if (n) diagnostic[n++]='\n';
    if (module) {
        int written=snprintf(diagnostic+n, sizeof(diagnostic)-n, "tiff module: %s\n",module);
        if (written<0 || (size_t)written>=sizeof(diagnostic)-n) return;
        n+=(size_t)written;
    }
    vsnprintf(diagnostic+n, sizeof(diagnostic)-n, format, args);
}
static void record_error(const char *module, const char *format, va_list args) {
    failed=1;
    record_message(module,format,args);
}
TIFFErrorHandler _TIFFerrorHandler = record_error;
TIFFErrorHandler _TIFFwarningHandler = record_message;

tdata_t _TIFFmalloc(tsize_t n) { return n < 0 ? NULL : malloc((size_t)n); }
tdata_t _TIFFrealloc(tdata_t p, tsize_t n) { return n < 0 ? NULL : realloc(p, (size_t)n); }
void _TIFFfree(tdata_t p) { free(p); }
void _TIFFmemset(tdata_t p,int b,tsize_t n) { if (n > 0) memset(p,b,(size_t)n); }
void _TIFFmemcpy(tdata_t p,const tdata_t q,tsize_t n) { if (n > 0) memcpy(p,q,(size_t)n); }
int _TIFFmemcmp(const tdata_t p,const tdata_t q,tsize_t n) { return n > 0 ? memcmp(p,q,(size_t)n) : 0; }

uint32 *decode_tiff(const uint8_t *source,uint32_t length) {
    Input in = {source,length,0};
    width = height = alpha = 0;
    failed = failure_kind = 0;
    diagnostic[0] = 0;
    TIFF *tif = TIFFClientOpen("image","r",&in,read_memory,no_write,seek_memory,
                               no_close,stream_size,no_map,no_unmap);
    if (!tif) {
        failure_kind=1;
        return NULL;
    }
    uint32 *raster = NULL;
    if (!TIFFSetDirectory(tif,0)) {
        failure_kind=2;
        goto end;
    }
    if (!TIFFGetField(tif,TIFFTAG_IMAGEWIDTH,&width)
        || !TIFFGetField(tif,TIFFTAG_IMAGELENGTH,&height)) goto end;

    const uint64_t count=(uint64_t)width*height;
    if (!width || !height || count > INT32_MAX/4) goto end;
    uint16 extra=0,*types=NULL;
    TIFFGetFieldDefaulted(tif,TIFFTAG_EXTRASAMPLES,&extra,&types);
    alpha = extra == 1 && types && (types[0] == EXTRASAMPLE_ASSOCALPHA || types[0] == EXTRASAMPLE_UNASSALPHA);
    raster = calloc((size_t)count,sizeof(*raster));
    if (!raster) {
        failure_kind=3;
        goto end;
    }
    if (!TIFFReadRGBAImage(tif,width,height,raster,0) || failed) {
        free(raster);
        raster = NULL;
    }
end:
    TIFFClose(tif);
    return raster;
}
uint32_t tiff_width(void) { return width; }
uint32_t tiff_height(void) { return height; }
uint32_t tiff_has_alpha(void) { return alpha; }
const char *tiff_diagnostic(void) { return diagnostic; }
int tiff_failure_kind(void) { return failure_kind; }
