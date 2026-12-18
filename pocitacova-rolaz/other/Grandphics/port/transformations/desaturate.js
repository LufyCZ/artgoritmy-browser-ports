// Translated from sources/transformations/desaturate.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let r, g, b;
let gray;
let pixel;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = B(this.env.transforms[this.source].image_data[i]);
r = B(FXREDVAL(pixel));
g = B(FXGREENVAL(pixel));
b = B(FXBLUEVAL(pixel));
gray = B((((((FXMIN(FXMIN(r, g), b) + FXMAX(FXMAX(r, g), b)) | 0)) / 2) | 0));
this.image_data[i] = U(FXRGB(gray, gray, gray));
}
}
return true;
}
};
