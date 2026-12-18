#include "agg_conv_stroke.h"
#include "agg_conv_curve.h"
#include "path_converters.h"
#include "agg_rasterizer_scanline_aa.h"
#include "agg_scanline_p.h"
#include <cmath>
#include <cstdlib>

extern "C" __attribute__((import_module("env"), import_name("emit_span")))
void emit_span(int y, int x, int length, const unsigned char *covers);
extern "C" __attribute__((import_module("env"), import_name("emit_vertex")))
void emit_vertex(double x, double y, unsigned command);

struct coordinates {
    const double *points;
    unsigned count, i;
    bool new_path, cubic;
    void rewind(unsigned) { i = 0; new_path = true; }
    unsigned vertex(double *x, double *y) {
        while (i < count) {
            *x = points[2*i];
            *y = points[2*i+1];
            ++i;
            if (std::isnan(*x)) {
                new_path = true;
                continue;
            }
            if (new_path) {
                new_path = false;
                return agg::path_cmd_move_to;
            }
            return cubic ? agg::path_cmd_curve4 : agg::path_cmd_line_to;
        }
        return agg::path_cmd_stop;
    }
};

extern "C" void clean_polyline(const double *points, unsigned count, unsigned vertices,
        double left, double bottom, double right, double top) {
    coordinates paths{points, count, 0, true, false};
    const agg::rect_base<double> rect(left, bottom, right, top);
    PathClipper<coordinates> clipped(paths, true, rect);
    PathSimplifier<decltype(clipped)> simplified(clipped, vertices >= 128, 1.0 / 9.0);
    double x, y;
    for (unsigned command; (command = simplified.vertex(&x, &y)) != agg::path_cmd_stop;)
        emit_vertex(x, y, command);
}

extern "C" int render_coverage(const double *points, unsigned count,
        double width, int square, double left, double top, double right, double bottom,
        int cubic, unsigned original_vertices, int canvas_width, int canvas_height, bool collection) {
    coordinates paths{points, count, 0, true, cubic != 0};
    agg::rasterizer_scanline_aa<agg::rasterizer_sl_clip_dbl> rasterizer;
    agg::scanline_p8 scanline;
    rasterizer.clip_box(left, top, right, bottom);
    if (cubic) {
        agg::conv_curve<coordinates> curves(paths);
        rasterizer.add_path(curves);
    } else if (width > 0) {
        if (original_vertices > 0) {
            // Matplotlib's collection renderer snaps straight paths without
            // the individual-line simplifier or its preliminary clipping.
            PathClipper<coordinates> clipped(paths, !collection, canvas_width, canvas_height);
            PathSnapper<PathClipper<coordinates>> snapped(clipped, SNAP_AUTO, original_vertices, width);
            PathSimplifier<decltype(snapped)> simplified(snapped, !collection && original_vertices >= 128, 1.0 / 9.0);
            agg::conv_stroke<decltype(simplified)> stroke(simplified);
            stroke.width(width);
            stroke.line_cap(square ? agg::square_cap : agg::butt_cap);
            stroke.line_join(agg::round_join);
            rasterizer.add_path(stroke);
        } else {
            agg::conv_stroke<coordinates> stroke(paths);
            stroke.width(width);
            stroke.line_cap(square ? agg::square_cap : agg::butt_cap);
            stroke.line_join(agg::round_join);
            rasterizer.add_path(stroke);
        }
    } else if (collection) {
        PathSnapper<coordinates> snapped(paths, SNAP_AUTO, original_vertices, width);
        rasterizer.add_path(snapped);
    } else {
        rasterizer.add_path(paths);
    }
    if (!rasterizer.rewind_scanlines()) return 1;
    scanline.reset(rasterizer.min_x(), rasterizer.max_x());
    while (rasterizer.sweep_scanline(scanline)) {
        auto span = scanline.begin();
        for (unsigned count = scanline.num_spans(); count; --count, ++span) {
            emit_span(scanline.y(), span->x, span->len, span->covers);
        }
    }
    return 1;
}
