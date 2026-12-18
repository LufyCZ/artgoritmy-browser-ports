// Translated from sources/transformations/swapSides.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let swap_x = Boolean(this.x_axis.getBoolValue());
let swap_y = Boolean(this.y_axis.getBoolValue());
if (((!swap_x) && (!swap_y))) for (let i = I(0); (i < this.image_size); i++) this.image_data[i] = U(this.env.transforms[this.source].image_data[i]); else if ((swap_x && swap_y)) {
for (let i = I(0), j = I(U((this.image_size - 1))); (i < this.image_size); i++, j--) this.image_data[i] = U(this.env.transforms[this.source].image_data[j]);
} else if (swap_x) {
let j = I(U((this.image_width - 1)));
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++, j--) {
this.image_data[i] = U(this.env.transforms[this.source].image_data[j]);
}
j = I(U((j + U((this.image_width + this.image_width)))));
}
} else {
let j = I(U((U((this.image_size - this.image_width)) - 1)));
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++, j++) {
this.image_data[i] = U(this.env.transforms[this.source].image_data[j]);
}
j = I(U((j - (U((this.image_width + this.image_width))))));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean((((this.x_axis.getRNG() || this.y_axis.getRNG())) ? true : false));
},
selfTest() {
return true;
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.x_axis.genValue(this.is_frozen);
this.y_axis.genValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
return true;
}
};
