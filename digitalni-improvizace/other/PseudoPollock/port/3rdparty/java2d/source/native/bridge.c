#include <stdint.h>
#include <stdlib.h>
#include "ProcessPath.h"
#include "DrawLineStandalone.c"
#include "ShapeSpanStandalone.h"

typedef struct {
  uint32_t *pixels;
  uint32_t color;
  int width, height;
} CanvasData;

static unsigned mul8(unsigned v, unsigned a) {
  return ((v*a+128)*257)>>16;
}

static void store(uint32_t *target, uint32_t color) {
  const unsigned a=color>>24;
  if(a==255) {*target=color;return;}
  if(!a) return;
  const uint32_t old=*target;
  uint32_t newColor=0xff000000;
  for(int s=0;s<24;s+=8)
    newColor|=(mul8((color>>s)&255,a)+mul8((old>>s)&255,255-a))<<s;
  *target=newColor;
}

static void point(DrawHandler *h, int x, int y) {
  CanvasData *d = h->pData;
  if ((unsigned)x < (unsigned)d->width && (unsigned)y < (unsigned)d->height)
    store(&d->pixels[y*d->width+x],d->color);
}

static void line(DrawHandler *h, int x0, int y0, int x1, int y1) {
  if (y0 == y1) {
    if (x1 < x0) { const int tmp=x0; x0=x1; x1=tmp; }
    for (int x=x0; x<=x1; x++) point(h,x,y0);
  } else if (x0 == x1) {
    if (y1 < y0) { const int tmp=y0; y0=y1; y1=tmp; }
    for (int y=y0; y<=y1; y++) point(h,x0,y);
  } else {
    SurfaceDataBounds b = {h->xMin,h->yMin,h->xMax,h->yMax};
    int x,y,steps,err,errmajor,major,errminor,minor;
    if (!LineUtils_SetupBresenham(x0,y0,x1,y1,0,&b,&x,&y,&steps,&err,&errmajor,&major,&errminor,&minor)) return;
    const int dx = (major & BUMP_POS_PIXEL) ? 1 : (major & BUMP_NEG_PIXEL) ? -1 : 0;
    const int dy = (major & BUMP_POS_SCAN) ? 1 : (major & BUMP_NEG_SCAN) ? -1 : 0;
    const int sx = (minor & BUMP_POS_PIXEL) ? 1 : (minor & BUMP_NEG_PIXEL) ? -1 : 0;
    const int sy = (minor & BUMP_POS_SCAN) ? 1 : (minor & BUMP_NEG_SCAN) ? -1 : 0;
    while (steps--) {
      point(h,x,y);
      x += dx; y += dy;
      if (err < 0) err += errmajor;
      else { x += sx; y += sy; err -= errminor; }
    }
  }
}

void draw_thin(uint32_t *pixels,int width,int height,uint32_t color,
               float ax,float ay,float bx,float by,float cx,float cy,float dx,float dy) {
  CanvasData data = {.pixels=pixels,.color=color,.width=width,.height=height};
  DrawHandler handler = {.pDrawLine=line,.pDrawPixel=point,.xMax=width,.yMax=height,.pData=&data};
  float coords[8] = {ax,ay,bx,by,cx,cy,dx,dy};
  jbyte types[2] = {0,3};
  doDrawPath(&handler,NULL,0,0,coords,8,types,2,PH_STROKE_DEFAULT);
}

typedef struct {
  pathData path;
  CanvasData canvas;
  int failed;
} Stroke;

Stroke *begin_wide(uint32_t *pixels,int width,int height,uint32_t color) {
  Stroke *s = calloc(1,sizeof(*s));
  if (s) {
    s->path.hix=width; s->path.hiy=height;
    s->path.state=STATE_HAVE_RULE; s->path.first=1;
    s->canvas=(CanvasData){.pixels=pixels,.width=width,.height=height,.color=color};
  }
  return s;
}

void path_cmd(Stroke *s,int cmd,float ax,float ay,float bx,float by,float cx,float cy) {
  if (!s || s->failed) return;
  PathConsumerVec *p = &s->path.funcs;
  switch (cmd) {
    case 0: s->failed=PCMoveTo(p,ax,ay); break;
    case 1: s->failed=PCLineTo(p,ax,ay); break;
    case 2: s->failed=PCQuadTo(p,ax,ay,bx,by); break;
    case 3: s->failed=PCCubicTo(p,ax,ay,bx,by,cx,cy); break;
    case 4: s->failed=PCClosePath(p); break;
  }
}

int end_wide(Stroke *s,int draw) {
  if (!s) return 0;
  if (draw && !s->failed) s->failed=PCPathDone(&s->path.funcs);
  if (draw && !s->failed && s->path.numSegments) {
    // FillSpans intersects the stroke's bounds with the destination clip
    // before consuming any spans.
    pathData *p=&s->path;
    int x0=spanInt(floor(p->pathlox)), y0=spanInt(floor(p->pathloy));
    int x1=spanInt(ceil(p->pathhix)), y1=spanInt(ceil(p->pathhiy));
    if (x0>p->lox) p->lox=x0;
    if (y0>p->loy) p->loy=y0;
    if (x1<p->hix) p->hix=x1;
    if (y1<p->hiy) p->hiy=y1;
    if (p->lox>=p->hix || p->loy>=p->hiy) draw=0;
    else s->failed=!initSegmentTable(p);
  }
  if (draw && !s->failed && s->path.numSegments) {
    int box[4];
    CanvasData *d=&s->canvas;
    while (ShapeSINextSpan(&s->path,box)) {
      int left=box[0]<0?0:box[0], top=box[1]<0?0:box[1];
      int right=box[2]>d->width?d->width:box[2], bottom=box[3]>d->height?d->height:box[3];
      for (int y=top;y<bottom;y++)
        for (int x=left;x<right;x++)
          store(&d->pixels[y*d->width+x],d->color);
    }
  }
  const int ok=!s->failed;
  free(s->path.segmentTable); free(s->path.segments);
  free(s);
  return ok;
}

static void scanline(DrawHandler *h,int x0,int x1,int y) {
  for (int x=x0;x<=x1;x++) point(h,x,y);
}

void paint_poly(uint32_t *pixels,int width,int height,uint32_t color,float *coords,int size,int fill) {
  CanvasData data = {.pixels=pixels,.color=color,.width=width,.height=height};
  DrawHandler handler = {.pDrawLine=line,.pDrawPixel=point,.pDrawScanline=scanline,.xMax=width,.yMax=height,.pData=&data};
  jbyte types[21];
  if (size<1 || size>20) return;
  types[0]=0;
  for (int i=1;i<size;i++) types[i]=1;
  types[size]=4;
  if (fill) doFillPath(&handler,0,0,coords,size*2,types,size+1,PH_STROKE_DEFAULT,1);
  else doDrawPath(&handler,NULL,0,0,coords,size*2,types,size+1,PH_STROKE_DEFAULT);
}
