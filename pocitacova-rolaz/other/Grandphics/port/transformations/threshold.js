// Translated from sources/transformations/threshold.cpp; C casts and float operations are explicit.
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
this.image_data[i] = U(FXRGB(BORDERS(rl, r, rh, FXREDVAL(pixel)), BORDERS(gl, g, gh, FXGREENVAL(pixel)), BORDERS(bl, b, bh, FXBLUEVAL(pixel))));
}
}
return true;
},
setRandomized() {
if (this.same) {
this.randomized = Boolean(((((this.rg_r.getRNG() || this.rg_lr.getRNG()) || this.rg_hr.getRNG())) ? true : false));
} else {
this.randomized = Boolean(((((((((((this.rg_r.getRNG() || this.rg_g.getRNG()) || this.rg_b.getRNG()) || this.rg_lr.getRNG()) || this.rg_lg.getRNG()) || this.rg_lb.getRNG()) || this.rg_hr.getRNG()) || this.rg_hg.getRNG()) || this.rg_hb.getRNG())) ? true : false));
}
},
selfTest() {
return true;
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.rg_lr.genIntValue(this.is_frozen);
this.rg_lg.genIntValue(this.is_frozen);
this.rg_lb.genIntValue(this.is_frozen);
if ((!this.same)) {
this.rg_r.genIntValue(this.is_frozen);
this.rg_g.genIntValue(this.is_frozen);
this.rg_b.genIntValue(this.is_frozen);
this.rg_hr.genIntValue(this.is_frozen);
this.rg_hg.genIntValue(this.is_frozen);
this.rg_hb.genIntValue(this.is_frozen);
}
return true;
}
};
