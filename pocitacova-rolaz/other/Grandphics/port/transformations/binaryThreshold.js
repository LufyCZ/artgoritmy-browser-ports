// Translated from sources/transformations/binaryThreshold.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let r, g, b, rl, rh, gl, gh, bl, bh;
r = B(this.rg_r.getIntValue());
rl = B(this.rg_lr.getIntValue());
rh = B(this.rg_hr.getIntValue());
if ((!this.same)) {
g = B(this.rg_g.getIntValue());
gl = B(this.rg_lg.getIntValue());
gh = B(this.rg_hg.getIntValue());
b = B(this.rg_b.getIntValue());
bl = B(this.rg_lb.getIntValue());
bh = B(this.rg_hb.getIntValue());
} else {
g = B(b = B(r));
gl = B(bl = B(rl));
gh = B(bh = B(rh));
}
let pixel;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
this.image_data[i] = U(FXRGB(BINTHRESH(rl, r, rh, FXREDVAL(pixel)), BINTHRESH(gl, g, gh, FXGREENVAL(pixel)), BINTHRESH(bl, b, bh, FXBLUEVAL(pixel))));
}
}
return true;
}
};
