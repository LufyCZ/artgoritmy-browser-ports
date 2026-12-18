// Translated from sources/transformations/colorSwitch.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let pixel;
let pixelr, pixelg, pixelb;
let resultr, resultg, resultb;
let r, g, b;
r = I(this.r_to.getIntValue());
g = I(this.g_to.getIntValue());
b = I(this.b_to.getIntValue());
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
pixelr = B(FXREDVAL(pixel));
pixelg = B(FXGREENVAL(pixel));
pixelb = B(FXBLUEVAL(pixel));
resultr = B((((r == 1)) ? pixelg : ((((r == 0)) ? pixelr : pixelb))));
resultg = B((((g == 2)) ? pixelb : ((((g == 0)) ? pixelr : pixelg))));
resultb = B((((b == 0)) ? pixelr : ((((b == 1)) ? pixelg : pixelb))));
this.image_data[i] = U(FXRGB(resultr, resultg, resultb));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean(((((this.r_to.getRNG() || this.g_to.getRNG()) || this.b_to.getRNG())) ? true : false));
},
selfTest() {
return true;
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.r_to.genIntValue(this.is_frozen);
this.g_to.genIntValue(this.is_frozen);
this.b_to.genIntValue(this.is_frozen);
return true;
}
};
