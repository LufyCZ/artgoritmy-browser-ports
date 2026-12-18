// Translated from sources/transformations/saturation.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let rc, gc, bc;
let s, minus_s;
let minus_s_r, minus_s_g, minus_s_b;
rc = this.r.getValue();
gc = this.g.getValue();
bc = this.b.getValue();
s = this.saturation.getValue();
minus_s = (1 - s);
let pixel;
let pixelr, pixelg, pixelb;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
pixelr = U(FXREDVAL(pixel));
pixelg = U(FXGREENVAL(pixel));
pixelb = U(FXBLUEVAL(pixel));
minus_s_r = (minus_s * rc);
minus_s_g = (minus_s * gc);
minus_s_b = (minus_s * bc);
this.image_data[i] = U(FXRGB(B((FXCLAMP(0, ((((((minus_s * rc) + s)) * pixelr) + (minus_s_g * pixelg)) + (minus_s_b * pixelb)), 255))), B((FXCLAMP(0, (((minus_s_r * pixelr) + ((((minus_s * gc) + s)) * pixelg)) + (minus_s_b * pixelb)), 255))), B((FXCLAMP(0, (((minus_s_r * pixelr) + (minus_s_g * pixelg)) + ((((minus_s * bc) + s)) * pixelb)), 255)))));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean((((((this.r.getRNG() || this.g.getRNG()) || this.b.getRNG()) || this.saturation.getRNG())) ? true : false));
},
selfTest() {
let s = this.saturation.getValue();
if ((s < 0)) this.saturation.setValue(0);
return true;
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.r.genValue(this.is_frozen);
this.g.genValue(this.is_frozen);
this.b.genValue(this.is_frozen);
this.saturation.genValue(this.is_frozen);
return true;
}
};
