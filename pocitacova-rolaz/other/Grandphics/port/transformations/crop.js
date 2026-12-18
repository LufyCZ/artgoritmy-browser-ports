// Translated from sources/transformations/crop.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
resizeRules() {
this.new_image_width = U(((((this.right.getIntValue() - this.left.getIntValue()) | 0) + 1) | 0));
this.new_image_height = U(((((this.bottom.getIntValue() - this.top.getIntValue()) | 0) + 1) | 0));
},
selfTest() {
let l, r, t, b;
l = I(this.left.getIntValue());
r = I(this.right.getIntValue());
t = I(this.top.getIntValue());
b = I(this.bottom.getIntValue());
if ((l > r)) {
this.left.setValue(r);
this.right.setValue(l);
}
if ((t > b)) {
this.top.setValue(b);
this.bottom.setValue(t);
}
return true;
},
doTransform() {
let l = I(this.left.getIntValue());
let r = I(this.right.getIntValue());
let t = I(this.top.getIntValue());
let b = I(this.bottom.getIntValue());
let sourceWidth = I(this.env.transforms[this.source].getImageWidth());
let sourceSkip = I(((((l + (((sourceWidth - r) | 0))) | 0) - 1) | 0));
let sourcePixel = I((((Math.imul(t, sourceWidth) | 0) + l) | 0));
for (let i = I(0), y = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++, sourcePixel++) {
this.image_data[i] = U(this.env.transforms[this.source].image_data[sourcePixel]);
}
sourcePixel = I(((sourcePixel + sourceSkip) | 0));
}
return true;
},
setRandomized() {
this.randomized = Boolean(((((this.left.getRNG() || this.right.getRNG()) || this.top.getRNG()) || this.bottom.getRNG())));
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
let source_image_width = I(this.env.transforms[this.source].getImageWidth());
let source_image_height = I(this.env.transforms[this.source].getImageHeight());
this.left.setMaxValue(((source_image_width - 1) | 0));
this.right.setMaxValue(((source_image_width - 1) | 0));
this.top.setMaxValue(((source_image_height - 1) | 0));
this.bottom.setMaxValue(((source_image_height - 1) | 0));
this.right.genValue(this.is_frozen);
this.bottom.genValue(this.is_frozen);
this.left.genValue(this.is_frozen);
this.top.genValue(this.is_frozen);
return true;
}
};
