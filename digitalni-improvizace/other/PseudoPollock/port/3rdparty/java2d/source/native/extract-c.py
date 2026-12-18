from pathlib import Path
lines=Path('DrawLine.c').read_text()
Path('DrawLineStandalone.c').write_text(lines[:lines.index('#include')] + """#include "jni_util.h"
typedef struct { jint x1,y1,x2,y2; } SurfaceDataBounds;
#include "LineUtils.h"
""" + lines[lines.index('#define OUTCODE_TOP'):lines.index('static void\nRefineBounds')]+lines[lines.index('#define _out'):lines.index('/*\n * Class:     sun_java2d_loops_DrawLine')])
src=Path('ShapeSpanIterator.c').read_text()
Path('ShapeSpanStandalone.h').write_text(src[:src.index('#include "jni.h"')] + """#include "jni_util.h"
#include "PathConsumer2D.h"
""" +src[src.index('/*\n * This structure holds'):src.index('static void *ShapeSIOpen')] + 'static jboolean ShapeSINextSpan(void *state, jint spanbox[]);\n' + src[src.index('#define PDBOXPOINT'):src.index('static pathData *')] + src[src.index('static jboolean\nPCMoveTo'):src.index('static void *\nShapeSIOpen')] + src[src.index('static jboolean\nShapeSINextSpan'):])
