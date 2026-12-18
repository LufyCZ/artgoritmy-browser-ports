// Translated from sources/transformations/contrast.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
doTransform() {
let rc, gc, bc;
rc = this.r.getValue();
if ((!this.sameValue.getBoolValue())) {
gc = this.g.getValue();
bc = this.b.getValue();
} else {
gc = bc = rc;
}
let pixel;
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
pixel = U(this.env.transforms[this.source].image_data[i]);
this.image_data[i] = U(FXRGB(B(FXCLAMP(0, (128 + (rc * F((((FXREDVAL(pixel) - 128) | 0))))), 255)), B(FXCLAMP(0, (128 + (gc * F((((FXGREENVAL(pixel) - 128) | 0))))), 255)), B(FXCLAMP(0, (128 + (bc * F((((FXBLUEVAL(pixel) - 128) | 0))))), 255))));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean((((((this.sameValue.getRNG() || this.r.getRNG()) || this.g.getRNG()) || this.b.getRNG())) ? true : false));
},
selfTest() {
let t;
t = F(this.r.getValue());
if ((t < 0)) this.r.setValue(0);
if ((!this.same)) {
t = F(this.g.getValue());
if ((t < 0)) this.g.setValue(0);
t = F(this.b.getValue());
if ((t < 0)) this.b.setValue(0);
}
return true;
},
genValues() {
this.sameValue.genValue(this.is_frozen);
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.r.genValue(this.is_frozen);
if ((!this.sameValue.getBoolValue())) {
this.g.genValue(this.is_frozen);
this.b.genValue(this.is_frozen);
this.same = Boolean(true);
} else this.same = Boolean(false);
this.onCmdSame(null, ID_SAME, null);
return true;
}
};
