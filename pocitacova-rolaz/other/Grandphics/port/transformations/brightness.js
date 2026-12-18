// Translated from sources/transformations/brightness.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let rc, gc, bc;
rc = I(this.r.getIntValue());
if ((!this.same.getBoolValue())) {
gc = I(this.g.getIntValue());
bc = I(this.b.getIntValue());
} else {
bc = I(gc = I(rc));
}
let pixel;
let r, g, b;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
r = B(B(FXCLAMP(0, ((rc + FXREDVAL(pixel)) | 0), 255)));
g = B(B(FXCLAMP(0, ((gc + FXGREENVAL(pixel)) | 0), 255)));
b = B(B(FXCLAMP(0, ((bc + FXBLUEVAL(pixel)) | 0), 255)));
this.image_data[i] = U(FXRGB(r, g, b));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean((((((this.same.getRNG() || this.r.getRNG()) || this.g.getRNG()) || this.b.getRNG())) ? true : false));
},
selfTest() {
return true;
},
genValues() {
this.same.genValue(this.is_frozen);
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.r.genValue(this.is_frozen);
if ((!this.same.getBoolValue())) {
this.s = Boolean(true);
this.g.genValue(this.is_frozen);
this.b.genValue(this.is_frozen);
} else this.s = Boolean(false);
this.onCmdSame(null, ID_SAME, null);
return true;
}
};
