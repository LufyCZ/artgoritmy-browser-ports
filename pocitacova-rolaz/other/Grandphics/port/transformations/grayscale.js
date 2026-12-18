// Translated from sources/transformations/grayscale.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let rc, gc, bc;
rc = this.r.getValue();
gc = this.g.getValue();
bc = this.b.getValue();
let pixel;
let greycolor;
let grey;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
greycolor = ((((rc * FXREDVAL(pixel))) + ((((gc * FXGREENVAL(pixel))) + ((bc * FXBLUEVAL(pixel)))))));
grey = U((((greycolor <= 255)) ? U((greycolor)) : 255));
this.image_data[i] = U(FXRGB(grey, grey, grey));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean(((((this.r.getRNG() || this.g.getRNG()) || this.b.getRNG())) ? true : false));
},
selfTest() {
let t;
t = F(this.r.getValue());
if ((t < 0)) this.r.setValue(0);
t = F(this.g.getValue());
if ((t < 0)) this.g.setValue(0);
t = F(this.b.getValue());
if ((t < 0)) this.b.setValue(0);
return true;
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.r.genValue(this.is_frozen);
this.g.genValue(this.is_frozen);
this.b.genValue(this.is_frozen);
return true;
}
};
