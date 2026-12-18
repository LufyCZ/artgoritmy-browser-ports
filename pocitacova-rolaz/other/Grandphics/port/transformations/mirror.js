// Translated from sources/transformations/mirror.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
resizeRules() {
this.new_image_width = U(this.env.transforms[this.source].getImageWidth());
this.new_image_height = U(this.env.transforms[this.source].getImageHeight());
if ((this.left.getBoolValue() && this.right.getBoolValue())) this.new_image_width = U(U(Math.imul(this.new_image_width, 3))); else if ((this.left.getBoolValue() || this.right.getBoolValue())) this.new_image_width = U(U(Math.imul(this.new_image_width, 2)));
if ((this.top.getBoolValue() && this.bottom.getBoolValue())) this.new_image_height = U(U(Math.imul(this.new_image_height, 3))); else if ((this.top.getBoolValue() || this.bottom.getBoolValue())) this.new_image_height = U(U(Math.imul(this.new_image_height, 2)));
},
doTransform() {
let mirror_left = Boolean(this.left.getBoolValue());
let mirror_right = Boolean(this.right.getBoolValue());
let mirror_top = Boolean(this.top.getBoolValue());
let mirror_bottom = Boolean(this.bottom.getBoolValue());
let original_width = I(this.env.transforms[this.source].getImageWidth());
let original_height = I(this.env.transforms[this.source].getImageHeight());
let original_size = I((Math.imul(original_width, original_height) | 0));
let result_x = I(0);
let result_y = I(0);
let skip_x = I(0);
let skip_y = I(0);
let position = I(0);
let mirror_position;
if (mirror_left) {
result_x = I(((result_x + original_width) | 0));
skip_x = I(((skip_x + original_width) | 0));
}
if (mirror_right) {
skip_x = I(((skip_x + original_width) | 0));
}
if (mirror_top) {
result_y = I(((result_y + original_height) | 0));
skip_y = I(((skip_y + original_size) | 0));
if (mirror_right) skip_y = I(((skip_y + original_size) | 0));
if (mirror_left) skip_y = I(((skip_y + original_size) | 0));
}
position = I(((skip_y + result_x) | 0));
for (let i = I(0), y = I(0); (y < original_height); y++) {
for (let x = I(0); (x < original_width); x++, i++, position++) {
this.image_data[position] = U(this.env.transforms[this.source].image_data[i]);
}
position = I(((position + skip_x) | 0));
}
if (mirror_left) {
position = I(((skip_y + result_x) | 0));
mirror_position = I(((position - 1) | 0));
for (let y = I(0); (y < original_height); y++) {
for (let x = I(0); (x < original_width); x++, position++, mirror_position--) {
this.image_data[mirror_position] = U(this.image_data[position]);
}
position = I(((position + skip_x) | 0));
mirror_position = I(U((mirror_position + U((original_width + this.image_width)))));
}
}
if (mirror_right) {
position = I(((skip_y + result_x) | 0));
mirror_position = I(((((((position + original_width) | 0) + original_width) | 0) - 1) | 0));
for (let y = I(0); (y < original_height); y++) {
for (let x = I(0); (x < original_width); x++, position++, mirror_position--) {
this.image_data[mirror_position] = U(this.image_data[position]);
}
position = I(((position + skip_x) | 0));
mirror_position = I(U((mirror_position + U((original_width + this.image_width)))));
}
}
if (mirror_top) {
position = I(skip_y);
mirror_position = I(U((position - this.image_width)));
for (let y = I(0); (y < original_height); y++) {
for (let x = I(0); (x < this.image_width); x++, position++, mirror_position++) {
this.image_data[mirror_position] = U(this.image_data[position]);
}
mirror_position = I(U((mirror_position - (U((this.image_width + this.image_width))))));
}
}
if (mirror_bottom) {
position = I(skip_y);
mirror_position = I(U((this.image_size - this.image_width)));
for (let y = I(0); (y < original_height); y++) {
for (let x = I(0); (x < this.image_width); x++, position++, mirror_position++) {
this.image_data[mirror_position] = U(this.image_data[position]);
}
mirror_position = I(U((mirror_position - (U((this.image_width + this.image_width))))));
}
}
return true;
},
setRandomized() {
this.randomized = Boolean(((((this.left.getRNG() || this.right.getRNG()) || this.top.getRNG()) || this.bottom.getRNG())));
},
genValues() {
this.sourceData.genIntValue(this.is_frozen);
this.right.genValue(this.is_frozen);
this.bottom.genValue(this.is_frozen);
this.left.genValue(this.is_frozen);
this.top.genValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
return true;
}
};
