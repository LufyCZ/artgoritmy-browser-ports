#include <stdint.h>
#include "LayoutEngine.h"
#include "LEFontInstance.h"
#include "LELanguages.h"
#include "LEScripts.h"

extern "C" unsigned host_glyph(unsigned code)
    __attribute__((import_module("env"), import_name("host_glyph")));
extern "C" int host_point(unsigned glyph, int index, LEPoint *point)
    __attribute__((import_module("env"), import_name("host_point")));

static unsigned read16(const uint8_t *p) {
    return p[0] * 256u + p[1];
}

static unsigned read32(const uint8_t *p) {
    return read16(p) * 65536u + read16(p + 2);
}

class Font final : public LEFontInstance {
    const uint8_t *bytes;
    size_t length;
    unsigned units, metrics;
    const uint8_t *advances;
    mutable void *pairs = nullptr;

public:
    using LEFontInstance::mapCharToGlyph;

    Font(const uint8_t *bytes, size_t length) : bytes(bytes), length(length) {
        size_t size;
        auto head = static_cast<const uint8_t *>(getFontTable(0x68656164, size)); // head
        units = head && size >= 20 ? read16(head + 18) : 0;
        auto hhea = static_cast<const uint8_t *>(getFontTable(0x68686561, size)); // hhea
        metrics = hhea && size >= 36 ? read16(hhea + 34) : 0;
        advances = static_cast<const uint8_t *>(getFontTable(0x686d7478, size)); // hmtx
        if (!advances || size < metrics * 4) metrics = 0;
    }

    const void *getFontTable(LETag tag) const override {
        size_t size;
        return getFontTable(tag, size);
    }

    const void *getFontTable(LETag tag, size_t &size) const override {
        size = 0;
        if (length < 12 || read16(bytes + 4) > (length - 12) / 16) return nullptr;
        unsigned entries = read16(bytes + 4);
        for (unsigned i = 0; i < entries; ++i) {
            const auto record = bytes + 12 + i * 16;
            if (read32(record) != tag) continue;
            unsigned offset = read32(record + 8);
            unsigned count = read32(record + 12);
            if (offset > length || count > length - offset) return nullptr;
            size = count;
            return bytes + offset;
        }
        return nullptr;
    }

    void *getKernPairs() const override { return pairs; }
    void setKernPairs(void *value) const override { pairs = value; }
    le_int32 getUnitsPerEM() const override { return units; }
    le_int32 getAscent() const override { return 0; }
    le_int32 getDescent() const override { return 0; }
    le_int32 getLeading() const override { return 0; }
    float getXPixelsPerEm() const override { return units; }
    float getYPixelsPerEm() const override { return units; }
    float getScaleFactorX() const override { return 1; }
    float getScaleFactorY() const override { return 1; }
    LEGlyphID mapCharToGlyph(LEUnicode32 ch) const override { return host_glyph(ch); }

    float designAdvance(LEGlyphID glyph) const {
        unsigned index = LE_GET_GLYPH(glyph);
        if (index >= 0xfffe || !metrics) return 0;
        return read16(advances + 4 * (index < metrics ? index : metrics - 1));
    }

    void getGlyphAdvance(LEGlyphID glyph, LEPoint &advance) const override {
        advance = {designAdvance(glyph), 0};
    }

    void getKerningAdjustment(LEPoint &) const override {}

    le_bool getGlyphPoint(LEGlyphID glyph, le_int32 index, LEPoint &point) const override {
        return host_point(LE_GET_GLYPH(glyph), index, &point);
    }
};

extern "C" int font_units_per_em(const uint8_t *bytes, size_t size) {
    return Font(bytes, size).getUnitsPerEM();
}

extern "C" int shape_run(const uint8_t *bytes, size_t size, const LEUnicode *text, int length,
                         int script, int rtl, LEGlyphID *glyphs, float *positions, float *advances, int capacity) {
    if (script != bengScriptCode && script != tamlScriptCode && script != teluScriptCode && script != thaiScriptCode) return 0;
    const Font font(bytes, size);
    if (!font.getUnitsPerEM() || length <= 0 || length > capacity / 3) return 0;

    LEErrorCode err = LE_NO_ERROR;
    LayoutEngine *engine = LayoutEngine::layoutEngineFactory(&font, script, nullLanguageCode, 0, err);
    if (!engine) return 0;

    int count = engine->layoutChars(text, 0, length, length, rtl, 0, 0, err);
    if (LE_SUCCESS(err) && count > 0 && count <= capacity) {
        engine->getGlyphs(glyphs, err);
        engine->getGlyphPositions(positions, err);
        for (int i = 0; i < count; ++i) advances[i] = font.designAdvance(glyphs[i]);
    } else {
        count = 0;
    }
    delete engine;
    return LE_SUCCESS(err) ? count : 0;
}
