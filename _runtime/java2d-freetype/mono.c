#include <stdint.h>
#include <string.h>
#include "ProcessPath.h"
#include "java_awt_geom_PathIterator.h"

typedef struct {
    uint8_t *mask;
    int x, y, width;
} MonoMask;

static void scanline(DrawHandler *handler, int left, int right, int y) {
    const MonoMask *dst = handler->pData;
    if (left < handler->xMin) left = handler->xMin;
    if (right >= handler->xMax) right = handler->xMax - 1;
    if (left <= right && y >= handler->yMin && y < handler->yMax) {
        memset(dst->mask + (y - dst->y) * dst->width + left - dst->x, 255, right - left + 1);
    }
}

int mono_outline(uint8_t *mask, int x, int y, int width, int height,
                 float *coords, int count, int8_t *types, int type_count) {
    MonoMask data = { mask, x, y, width };
    DrawHandler handler = {
        .pDrawScanline = scanline,
        .xMin = x, .yMin = y, .xMax = x + width, .yMax = y + height,
        .pData = &data
    };
    memset(mask, 0, (size_t)width * height);
    return doFillPath(&handler, 0, 0, coords, count, types, type_count,
                      PH_STROKE_DEFAULT, java_awt_geom_PathIterator_WIND_NON_ZERO);
}
