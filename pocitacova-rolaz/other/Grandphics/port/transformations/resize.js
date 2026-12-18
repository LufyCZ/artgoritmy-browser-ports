// Translated from sources/transformations/resize.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
resizeRules() {
this.new_image_width = U(this.newWidth.getIntValue());
this.new_image_height = U(this.newHeight.getIntValue());
},
selfTest() {
if ((this.newWidth.getIntValue() < 1)) this.newWidth.setValue(1);
if ((this.newHeight.getIntValue() < 1)) this.newHeight.setValue(1);
return true;
},
doTransform() {
let new_width = I(this.newWidth.getIntValue());
let new_height = I(this.newHeight.getIntValue());
let original_width = I(this.env.transforms[this.source].getImageWidth());
let original_height = I(this.env.transforms[this.source].getImageHeight());
let width_ratio = F(F((F(original_width) / F(new_width))));
let height_ratio = F(F((F(original_height) / F(new_height))));
for (let i = I(0), y = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
this.image_data[i] = U(this.env.transforms[this.source].image_data[((roundInt(F((x * width_ratio)), ROUND_MATH) + (Math.imul(roundInt(F((y * height_ratio)), ROUND_MATH), original_width) | 0)) | 0)]);
}
}
return true;
},
setRandomized() {
this.randomized = Boolean(((this.newWidth.getRNG() || this.newHeight.getRNG())));
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.newWidth.genIntValue(this.is_frozen);
this.newHeight.genIntValue(this.is_frozen);
return true;
}
};
