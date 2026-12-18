// Translated from sources/transformations/inversion.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let pixel;
for (let i = I(0); (i < this.image_size); i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
this.image_data[i] = U(FXRGB(((this.negate_r.getBoolValue()) ? ((255 - FXREDVAL(pixel)) | 0) : FXREDVAL(pixel)), ((this.negate_g.getBoolValue()) ? ((255 - FXGREENVAL(pixel)) | 0) : FXGREENVAL(pixel)), ((this.negate_b.getBoolValue()) ? ((255 - FXBLUEVAL(pixel)) | 0) : FXBLUEVAL(pixel))));
}
return true;
},
setRandomized() {
this.randomized = Boolean(((((this.negate_r.getRNG() || this.negate_g.getRNG()) || this.negate_b.getRNG())) ? true : false));
},
selfTest() {
return true;
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.negate_r.genValue(this.is_frozen);
this.negate_g.genValue(this.is_frozen);
this.negate_b.genValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
return true;
}
};
