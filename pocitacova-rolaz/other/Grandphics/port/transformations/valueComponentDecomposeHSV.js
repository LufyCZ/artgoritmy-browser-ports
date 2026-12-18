// Translated from sources/transformations/valueComponentDecomposeHSV.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let gray;
let pixel;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = B(this.env.transforms[this.source].image_data[i]);
gray = B(FXMAX(FXMAX(FXREDVAL(pixel), FXGREENVAL(pixel)), FXBLUEVAL(pixel)));
this.image_data[i] = U(FXRGB(gray, gray, gray));
}
}
return true;
}
};
