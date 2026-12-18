#include <stdlib.h>
#include "Renderer.h"
#include "Stroker.h"
static void setup_renderer(void) {
    static int initialized;
    if (!initialized) { Renderer_setup(3, 3); initialized = 1; }
}

int heart_mask(float *points, int count, int width, int height, float lineWidth, int join,
               int bounds[4], unsigned char *mask) {
    setup_renderer();
    Renderer renderer;
    Renderer_init(&renderer);
    Renderer_reset(&renderer, 0, 0, width, height, WIND_NON_ZERO);
    PathConsumer *path = &renderer.consumer;
    Stroker stroker;
    if (lineWidth > 0) {
        Stroker_init(&stroker, path, lineWidth, CAP_SQUARE, join, 10);
        path = &stroker.consumer;
    }
    path->moveTo(path, points[0], points[1]);
    for (int i = 1; i < count; i++) path->lineTo(path, points[2*i], points[2*i+1]);
    path->closePath(path);
    path->pathDone(path);
    if (lineWidth > 0) Stroker_destroy(&stroker);
    Renderer_getOutputBounds(&renderer, bounds);
    AlphaConsumer out = {bounds[0], bounds[1], bounds[2]-bounds[0], bounds[3]-bounds[1], (jbyte*)mask};
    if (out.width > 0 && out.height > 0) Renderer_produceAlphas(&renderer, &out);
    Renderer_destroy(&renderer);
    return 0;
}

void heart_ellipse(float *points, int left, int top, int width, int height,
                   int bounds[4], unsigned char *mask) {
    setup_renderer();
    Renderer renderer;
    Renderer_init(&renderer);
    Renderer_reset(&renderer, left, top, width, height, WIND_NON_ZERO);
    PathConsumer *path = &renderer.consumer;
    path->moveTo(path, points[0], points[1]);
    for (int i = 2; i < 26; i += 6)
        path->curveTo(path, points[i], points[i+1], points[i+2], points[i+3], points[i+4], points[i+5]);
    path->closePath(path);
    path->pathDone(path);
    Renderer_getOutputBounds(&renderer, bounds);
    AlphaConsumer out = {bounds[0], bounds[1], bounds[2]-bounds[0], bounds[3]-bounds[1], (jbyte*)mask};
    if (out.width > 0 && out.height > 0) Renderer_produceAlphas(&renderer, &out);
    Renderer_destroy(&renderer);
}

void prism_path(const float *vertices, int count, int left, int top, int width, int height,
                int bounds[4], unsigned char *mask) {
    setup_renderer();
    Renderer renderer;
    Renderer_init(&renderer);
    Renderer_reset(&renderer, left, top, width, height, WIND_NON_ZERO);
    PathConsumer *p = &renderer.consumer;
    for (int i = 0; i < count;) {
        int op = (int)vertices[i++];
        const float *v = vertices + i;
        switch (op) {
        case 0: p->moveTo(p, v[0], v[1]); i += 2; break;
        case 1: p->lineTo(p, v[0], v[1]); i += 2; break;
        case 2: p->quadTo(p, v[0], v[1], v[2], v[3]); i += 4; break;
        case 3: p->curveTo(p, v[0], v[1], v[2], v[3], v[4], v[5]); i += 6; break;
        case 4: p->closePath(p); break;
        default: i = count;
        }
    }
    p->pathDone(p);
    Renderer_getOutputBounds(&renderer, bounds);
    AlphaConsumer out = {bounds[0], bounds[1], bounds[2]-bounds[0], bounds[3]-bounds[1], (jbyte*)mask};
    if (out.width > 0 && out.height > 0) Renderer_produceAlphas(&renderer, &out);
    Renderer_destroy(&renderer);
}
