#include <stdint.h>
#include <stdlib.h>
#include <math.h>
#include <ft2build.h>
#include FT_FREETYPE_H
#include FT_GLYPH_H
#include FT_MODULE_H
#include FT_OUTLINE_H
#include FT_SYNTHESIS_H

/* Java2D's FreeType grayscale/mono strike, using the original 26.6 size
   quantization and 16.16 font transform. Java2D scan conversion and
   layout are separate from FreeType's face API. */
static FT_Library library;
static int32_t info[7];

FT_Face open_face(const uint8_t *bytes, uint32_t length) {
    if (!library) {
        if (FT_Init_FreeType(&library)) return NULL;
        unsigned version = 35;
        if (FT_Property_Set(library, "truetype", "interpreter-version", &version)) return NULL;
    }
    FT_Face face = NULL;
    if (FT_New_Memory_Face(library, bytes, length, 0, &face)) return NULL;
    return face;
}

unsigned glyph_index(FT_Face face, unsigned codepoint) {
    return FT_Get_Char_Index(face, codepoint);
}

int prepare_strike(FT_Face face, double size, double cos_angle, double sin_angle,
                   int synthetic_italic, int synthetic_bold) {
    double cs = cos_angle * size, sn = sin_angle * size;
    double points = sqrt(cs * cs + sn * sn);
    if (points < 1) points = 1;
    FT_Fixed cx = (FT_Fixed)((float)cs / points * 65536.0);
    FT_Fixed sx = (FT_Fixed)((float)sn / points * 65536.0);
    FT_Matrix matrix = {cx, sx, -sx, cx};
    if (synthetic_italic) {
        /* Java 8 composes the FreeType oblique shear with the strike matrix. */
        FT_Matrix oblique = {0x10000, 0x0366A, 0, 0x10000};
        FT_Matrix_Multiply(&matrix, &oblique);
        matrix = oblique;
    }
    FT_Set_Transform(face, &matrix, NULL);
    face->generic.data = (void *)(uintptr_t)synthetic_bold;
    return FT_Set_Char_Size(face, 0, (FT_F26Dot6)(points * 64), 72, 72) == 0;
}

static FT_Error load_glyph(FT_Face face, unsigned glyph, FT_Int32 flags) {
    FT_Error error = FT_Load_Glyph(face, glyph, flags);
    FT_GlyphSlot slot = face->glyph;
    if (!error && face->generic.data && slot->format == FT_GLYPH_FORMAT_OUTLINE) {
        /* The reference Java 8 Linux scaler adds weight horizontally. */
        FT_Pos strength = FT_MulFix(face->units_per_EM, face->size->metrics.y_scale) / 24;
        FT_Outline_EmboldenXY(&slot->outline, strength, 0);
        if (slot->advance.x) slot->advance.x += strength;
    }
    return error;
}

static const int32_t *raster(FT_Face face, unsigned glyph, int mono, FT_Int32 extra) {
    FT_Int32 flags = extra | FT_LOAD_NO_BITMAP | (mono ? FT_LOAD_TARGET_MONO : FT_LOAD_TARGET_NORMAL);
    if (load_glyph(face, glyph, flags)) return NULL;
    FT_GlyphSlot slot = face->glyph;
    if (FT_Render_Glyph(slot, mono ? FT_RENDER_MODE_MONO : FT_RENDER_MODE_NORMAL)) return NULL;
    info[0] = slot->bitmap_left;
    info[1] = -slot->bitmap_top;
    info[2] = slot->bitmap.width;
    info[3] = slot->bitmap.rows;
    info[4] = slot->bitmap.pitch;
    info[5] = slot->advance.x;
    info[6] = -slot->advance.y;
    return info;
}

const int32_t *raster_glyph(FT_Face face, unsigned glyph, int mono) {
    return raster(face, glyph, mono, 0);
}

/* An untransformed JavaFX software strike uses grayscale coverage without hinting. */
const int32_t *prism_glyph(FT_Face face, unsigned glyph) {
    return raster(face, glyph, 0, FT_LOAD_NO_HINTING | FT_LOAD_IGNORE_TRANSFORM);
}

const uint8_t *glyph_buffer(FT_Face face) { return face->glyph->bitmap.buffer; }

const int32_t *layout_glyph_point(FT_Face face, unsigned glyph, unsigned index) {
    if (load_glyph(face, glyph, FT_LOAD_NO_HINTING | FT_LOAD_NO_BITMAP)) return NULL;
    const FT_Outline *outline = &face->glyph->outline;
    if (outline->n_points <= 0 || index >= (unsigned)outline->n_points) return NULL;
    info[0] = outline->points[index].x;
    info[1] = -outline->points[index].y;
    return info;
}

/* The Java2D large-font path lays out in the unrotated font and then
   rotates the compound unhinted outline. Coordinates here are in 26.6. */
static int32_t outline[16384];
static int edge;
static int emit(int op, const FT_Vector *a, const FT_Vector *b, const FT_Vector *c) {
    if (edge + 7 > sizeof(outline) / sizeof(*outline)) return 1;
    outline[edge++] = op;
    outline[edge++] = a->x;
    outline[edge++] = -a->y;
    if (b) { outline[edge++] = b->x; outline[edge++] = -b->y; }
    if (c) { outline[edge++] = c->x; outline[edge++] = -c->y; }
    return 0;
}
static int move_to(const FT_Vector *a, void *u) { (void)u; return emit(0, a, NULL, NULL); }
static int line_to(const FT_Vector *a, void *u) { (void)u; return emit(1, a, NULL, NULL); }
static int quad_to(const FT_Vector *a, const FT_Vector *b, void *u) { (void)u; return emit(2, a, b, NULL); }
static int cubic_to(const FT_Vector *a, const FT_Vector *b, const FT_Vector *c, void *u) {
    (void)u;
    return emit(3, a, b, c);
}

const int32_t *outline_glyph(FT_Face face, unsigned glyph) {
    if (load_glyph(face, glyph, FT_LOAD_NO_BITMAP | FT_LOAD_TARGET_NORMAL)) return NULL;
    info[1] = face->glyph->advance.x >> 6;
    if (FT_Load_Glyph(face, glyph, FT_LOAD_NO_HINTING | FT_LOAD_NO_BITMAP)) return NULL;
    /* Java's large outline path keeps FreeType's default two-axis emboldening. */
    if (face->generic.data) FT_GlyphSlot_Embolden(face->glyph);
    edge = 0;
    const FT_Outline_Funcs funcs = {move_to, line_to, quad_to, cubic_to, 0, 0};
    if (FT_Outline_Decompose(&face->glyph->outline, &funcs, NULL)) return NULL;
    info[0] = edge;
    info[2] = (uintptr_t)outline;
    return info;
}
