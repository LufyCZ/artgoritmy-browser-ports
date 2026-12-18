/* The archived Borland decoder uses the older floating-point AA&N inverse
 * transform. Keep the explicit single-precision stores and its signed
 * truncate-then-descale operation. The ordinary decoder still uses ISLOW. */
#define JPEG_INTERNALS
#include "jinclude.h"
#include "jpeglib.h"
#include "jdct.h"

static void butterfly(const float *v, float *even, float *odd) {
    const float a = v[0] + v[4], b = v[0] - v[4], c = v[2] + v[6];
    const float d = ((double)v[2] - v[6]) * 1.414213562f - c;
    even[0] = a + c;
    even[3] = a - c;
    even[1] = b + d;
    even[2] = b - d;
    const float s53 = v[5] + v[3], d53 = v[5] - v[3];
    const float s17 = v[1] + v[7], d17 = v[1] - v[7];
    const float sum = s17 + s53, step = ((double)s17 - s53) * 1.414213562f;
    const float z = ((double)d53 + d17) * 1.847759065f;
    const float lo = (double)d17 * 1.082392200f - z;
    const float hi = (double)d53 * (-2.613125930f) + z;
    odd[0] = sum;
    odd[1] = hi - sum;
    odd[2] = step - odd[1];
    odd[3] = -lo - odd[2];
}

GLOBAL(void)
jpeg_idct_float(j_decompress_ptr jpeg, jpeg_component_info *component,
                JCOEFPTR coefficients, JSAMPARRAY rows, JDIMENSION x) {
    const float *multipliers = component->dct_table;
    float workspace[8][8], v[8], even[4], odd[4];
    for (int col = 0; col < 8; col++) {
        int ac = 0;
        for (int k = 1; k < 8; k++) ac |= coefficients[8 * k + col];
        if (!ac) {
            const float dc = coefficients[col] * multipliers[col];
            for (int k = 0; k < 8; k++) workspace[k][col] = dc;
            continue;
        }
        for (int k = 0; k < 8; k++) v[k] = coefficients[8 * k + col] * multipliers[8 * k + col];
        butterfly(v, even, odd);
        for (int k = 0; k < 4; k++) {
            workspace[k][col] = even[k] + odd[k];
            workspace[7 - k][col] = even[k] - odd[k];
        }
    }
    const JSAMPLE *limit = IDCT_range_limit(jpeg);
    for (int y = 0; y < 8; y++) {
        butterfly(workspace[y], even, odd);
        for (int k = 0; k < 4; k++) {
            const int a = (int)((double)even[k] + odd[k]);
            const int b = (int)((double)even[k] - odd[k]);
            rows[y][x + k] = limit[((a + 4) >> 3) & RANGE_MASK];
            rows[y][x + 7 - k] = limit[((b + 4) >> 3) & RANGE_MASK];
        }
    }
}
