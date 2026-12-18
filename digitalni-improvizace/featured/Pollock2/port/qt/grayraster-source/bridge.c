#include <string.h>
#define QT_FT_BEGIN_HEADER
#define QT_FT_END_HEADER
#define QT_FT_EXPORT_VAR(type) extern type
#include "private/qgrayraster_p.h"

enum { max_points = 384, max_size = 176 };
static QT_FT_Vector points[max_points];
static char tags[max_points];
static int contours[2];
static unsigned char mask[max_size * max_size];
static _Alignas(16) unsigned char pool[8 * MINIMUM_POOL_SIZE];
static QT_FT_Raster raster;

QT_FT_Vector *raster_points(void) { return points; }
char *raster_tags(void) { return tags; }
int *raster_contours(void) { return contours; }

typedef struct {
    int left;
    int width;
} MaskBounds;

static void paint(int count, const QT_FT_Span *spans, void *data)
{
    const MaskBounds *bounds = data;
    for (int i = 0; i < count; ++i, ++spans) {
        memset(mask + spans->y * bounds->width + spans->x - bounds->left,
               spans->coverage, spans->len);
    }
}

unsigned char *raster_mask(int n_points, int n_contours, int left, int width, int height)
{
    if (n_points < 1 || n_points > max_points || n_contours < 1 || n_contours > 2 ||
        width < 1 || width > max_size || height < 1 || height > max_size)
        return NULL;
    if (!raster && qt_ft_grays_raster.raster_new(&raster))
        return NULL;

    MaskBounds bounds = {left, width};
    QT_FT_Outline outline = {n_contours, n_points, points, tags, contours, QT_FT_OUTLINE_NONE};
    QT_FT_Raster_Params params = {
        .source = &outline,
        .flags = QT_FT_RASTER_FLAG_AA | QT_FT_RASTER_FLAG_DIRECT | QT_FT_RASTER_FLAG_CLIP,
        .gray_spans = paint,
        .user = &bounds,
        .clip_box = {left, 0, left + width, height},
    };
    memset(mask, 0, width * height);
    qt_ft_grays_raster.raster_reset(raster, pool, sizeof(pool));
    return qt_ft_grays_raster.raster_render(raster, &params) ? NULL : mask;
}
