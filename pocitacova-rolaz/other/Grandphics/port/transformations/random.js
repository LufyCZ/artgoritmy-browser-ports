// Translated from sources/transformations/random.cpp; C casts and float operations are explicit.
import { I, U, B, F, FXRGB, FXREDVAL, FXGREENVAL, FXBLUEVAL, FXMIN, FXMAX, FXCLAMP, BORDERS, BINTHRESH, roundInt, ROUND_MATH, ID_SAME, PI, BLACK_COLOR, WHITE_COLOR, allocatePixels, allocationError } from '../functions.js';
export const algorithms = {
fit() {
let i;
let oldSizes = [I(0), I(0), I(this.sizeX.getIntValue()), I(0), I(0), I(this.sizeY.getIntValue()), I(this.sizeX.getIntValue()), I(this.sizeY.getIntValue())];
if ((this.rotation.getValue() != 0.0)) {
let center_x = I(((oldSizes[2] / 2) | 0));
let center_y = I(((oldSizes[5] / 2) | 0));
for (i = I(0); (i < 8); i = I(((i + 2) | 0))) oldSizes[i] = I(((oldSizes[i] - center_x) | 0));
for (i = I(1); (i < 8); i = I(((i + 2) | 0))) oldSizes[i] = I(((oldSizes[i] - center_y) | 0));
let alpha = (((PI / 180)) * this.rotation.getValue());
let msina = Math.sin((-alpha));
let mcosa = Math.cos((-alpha));
this.new_sizes[0] = I(I((((oldSizes[0] * mcosa) - (oldSizes[1] * msina)))));
this.new_sizes[1] = I(I((((oldSizes[0] * msina) + (oldSizes[1] * mcosa)))));
this.new_sizes[2] = I(I((((oldSizes[2] * mcosa) - (oldSizes[3] * msina)))));
this.new_sizes[3] = I(I((((oldSizes[2] * msina) + (oldSizes[3] * mcosa)))));
this.new_sizes[4] = I(I((((oldSizes[4] * mcosa) - (oldSizes[5] * msina)))));
this.new_sizes[5] = I(I((((oldSizes[4] * msina) + (oldSizes[5] * mcosa)))));
this.new_sizes[6] = I(I((((oldSizes[6] * mcosa) - (oldSizes[7] * msina)))));
this.new_sizes[7] = I(I((((oldSizes[6] * msina) + (oldSizes[7] * mcosa)))));
let nminx = I(this.new_sizes[0]);
let nminy = I(this.new_sizes[1]);
for (i = I(2); (i < 8); i = I(((i + 2) | 0))) nminx = I((((nminx > this.new_sizes[i])) ? this.new_sizes[i] : nminx));
for (i = I(3); (i < 8); i = I(((i + 2) | 0))) nminy = I((((nminy > this.new_sizes[i])) ? this.new_sizes[i] : nminy));
let nmaxx = I(I((-nminx)));
let nmaxy = I(I((-nminy)));
this.new_sizes[0] = I(this.new_sizes[1] = I(0));
this.new_sizes[2] = I(this.new_sizes[6] = I((Math.imul(2, nmaxx) | 0)));
this.new_sizes[3] = I(this.new_sizes[4] = I(0));
this.new_sizes[5] = I(this.new_sizes[7] = I((Math.imul(2, nmaxy) | 0)));
} else for (i = I(0); (i < 8); i++) this.new_sizes[i] = I(oldSizes[i]);
let sx = I(this.shiftX.getIntValue());
let sy = I(this.shiftY.getIntValue());
let resultX = I(this.resultSizeWidth.getIntValue());
let resultY = I(this.resultSizeHeight.getIntValue());
let fitInResult = new Array(8);
switch (this.shiftType.getIntValue()) {
case 0:
fitInResult[0] = I((((((((resultX / 2) | 0)) + this.shiftX.getIntValue()) | 0) - (((this.new_sizes[2] / 2) | 0))) | 0));
fitInResult[1] = I((((((((resultY / 2) | 0)) + this.shiftY.getIntValue()) | 0) - (((this.new_sizes[5] / 2) | 0))) | 0));
break;
case 1:
fitInResult[0] = I(this.shiftX.getIntValue());
fitInResult[1] = I(this.shiftY.getIntValue());
break;
case 2:
fitInResult[0] = I(((((resultX + this.shiftX.getIntValue()) | 0) - this.new_sizes[2]) | 0));
fitInResult[1] = I(this.shiftY.getIntValue());
break;
case 3:
fitInResult[0] = I(this.shiftX.getIntValue());
fitInResult[1] = I(((((resultY + this.shiftY.getIntValue()) | 0) - this.new_sizes[5]) | 0));
break;
case 4:
fitInResult[0] = I(((((resultX + this.shiftX.getIntValue()) | 0) - this.new_sizes[2]) | 0));
fitInResult[1] = I(((((resultY + this.shiftY.getIntValue()) | 0) - this.new_sizes[5]) | 0));
break;
}
fitInResult[2] = I(((fitInResult[0] + this.new_sizes[2]) | 0));
fitInResult[3] = I(fitInResult[1]);
fitInResult[4] = I(fitInResult[0]);
fitInResult[5] = I(((fitInResult[1] + this.new_sizes[5]) | 0));
fitInResult[6] = I(fitInResult[2]);
fitInResult[7] = I(fitInResult[5]);
if ((fitInResult[0] > resultX)) return false;
if ((fitInResult[1] > resultY)) return false;
if ((fitInResult[2] < 0)) return false;
if ((fitInResult[5] < 0)) return false;
this.fit_from[0] = I((((fitInResult[0] < 0)) ? I((-fitInResult[0])) : 0));
this.fit_from[1] = I((((fitInResult[1] < 0)) ? I((-fitInResult[1])) : 0));
this.fit_from[2] = I((((fitInResult[2] > resultX)) ? ((this.new_sizes[2] - (((fitInResult[2] - resultX) | 0))) | 0) : this.new_sizes[2]));
this.fit_from[3] = I(this.fit_from[1]);
this.fit_from[4] = I(this.fit_from[0]);
this.fit_from[5] = I((((fitInResult[5] > resultY)) ? ((this.new_sizes[5] - (((fitInResult[5] - resultY) | 0))) | 0) : this.new_sizes[5]));
this.fit_from[6] = I(this.fit_from[2]);
this.fit_from[7] = I(this.fit_from[5]);
this.fit_to[0] = I((((fitInResult[0] < 0)) ? 0 : fitInResult[0]));
this.fit_to[1] = I((((fitInResult[1] < 0)) ? 0 : fitInResult[1]));
this.fit_to[2] = I((((fitInResult[2] > resultX)) ? resultX : fitInResult[2]));
this.fit_to[3] = I(this.fit_to[1]);
this.fit_to[4] = I(this.fit_to[0]);
this.fit_to[5] = I((((fitInResult[5] > resultY)) ? resultY : fitInResult[5]));
this.fit_to[6] = I(this.fit_to[2]);
this.fit_to[7] = I(this.fit_to[5]);
this.place_shift_x = I(((this.fit_to[0] - this.fit_from[0]) | 0));
this.place_shift_y = I(((this.fit_to[1] - this.fit_from[1]) | 0));
return true;
},
doTransformPaste() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.random_data[i] = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformAlpha() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.alphar = F(F((F(this.pixelr) / 255)));
this.alphag = F(F((F(this.pixelg) / 255)));
this.alphab = F(F((F(this.pixelb) / 255)));
if ((this.sourcePixelPlacing.getIntValue() == 4)) {
this.minusAlphar = F(F((1 - this.alphar)));
this.minusAlphag = F(F((1 - this.alphag)));
this.minusAlphab = F(F((1 - this.alphab)));
this.random_data[i] = U(FXRGB(F(((F((this.resultr * this.minusAlphar))) + (F((this.pixelr * this.alphar))))), F(((F((this.resultg * this.minusAlphag))) + (F((this.pixelg * this.alphag))))), F(((F((this.resultb * this.minusAlphab))) + (F((this.pixelb * this.alphab)))))));
} else {
this.alphar = F((((this.alphar * this.aggAlphaR.getValue()) + (this.alphag * this.aggAlphaG.getValue())) + (this.alphab * this.aggAlphaB.getValue())));
if ((this.alphar > 1)) this.alphar = F(1);
this.minusAlphar = F(F((1 - this.alphar)));
this.random_data[i] = U(FXRGB(F(((F((this.resultr * this.minusAlphar))) + (F((this.pixelr * this.alphar))))), F(((F((this.resultg * this.minusAlphar))) + (F((this.pixelg * this.alphar))))), F(((F((this.resultb * this.minusAlphar))) + (F((this.pixelb * this.alphar)))))));
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformAlphaSource() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
if ((this.sourceMaskApply.getIntValue() == 0)) {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(this.old_ix) / this.old_width))) * this.mask_width)))) : (((this.old_ix % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(this.old_iy) / this.old_height))) * this.mask_height)))) : (((this.old_iy % this.mask_height) | 0))));
} else {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(x) / F(this.new_sizes[2])))) * this.mask_width)))) : (((x % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(y) / F(this.new_sizes[5])))) * this.mask_height)))) : (((y % this.mask_height) | 0))));
}
this.source_mask_pixel = U(this.env.transforms[this.mask_source].image_data[(((Math.imul(this.y_in_source_mask, this.mask_width) | 0) + this.x_in_source_mask) | 0)]);
if ((this.sourceMaskColor.getIntValue() == 1)) {
if ((this.source_mask_pixel == BLACK_COLOR)) {
this.random_data[i] = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
} else if ((this.source_mask_pixel != WHITE_COLOR)) {
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.minusAlphar = F(F((F(FXREDVAL(this.source_mask_pixel)) / 255)));
this.minusAlphag = F(F((F(FXBLUEVAL(this.source_mask_pixel)) / 255)));
this.minusAlphab = F(F((F(FXGREENVAL(this.source_mask_pixel)) / 255)));
if ((this.sourcePixelPlacing.getIntValue() == 4)) {
this.alphar = F(F((1 - this.minusAlphar)));
this.alphag = F(F((1 - this.minusAlphag)));
this.alphab = F(F((1 - this.minusAlphab)));
this.random_data[i] = U(FXRGB(F(((F((this.resultr * this.minusAlphar))) + (F((this.pixelr * this.alphar))))), F(((F((this.resultg * this.minusAlphag))) + (F((this.pixelg * this.alphag))))), F(((F((this.resultb * this.minusAlphab))) + (F((this.pixelb * this.alphab)))))));
} else {
this.minusAlphar = F((((this.aggAlphaR.getValue() * this.minusAlphar) + (this.aggAlphaG.getValue() * this.minusAlphag)) + (this.aggAlphaB.getValue() * this.alphab)));
if ((this.minusAlphar > 1)) this.minusAlphar = F(1);
this.alphar = F(F((1 - this.minusAlphar)));
this.random_data[i] = U(FXRGB(F(((F((this.resultr * this.minusAlphar))) + (F((this.pixelr * this.alphar))))), F(((F((this.resultg * this.minusAlphar))) + (F((this.pixelg * this.alphar))))), F(((F((this.resultb * this.minusAlphar))) + (F((this.pixelb * this.alphar)))))));
}
}
} else {
if ((this.source_mask_pixel == WHITE_COLOR)) {
this.random_data[i] = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
} else if ((this.source_mask_pixel != BLACK_COLOR)) {
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.alphar = F(F((F(FXREDVAL(this.source_mask_pixel)) / 255)));
this.alphag = F(F((F(FXBLUEVAL(this.source_mask_pixel)) / 255)));
this.alphab = F(F((F(FXGREENVAL(this.source_mask_pixel)) / 255)));
if ((this.sourcePixelPlacing.getIntValue() == 4)) {
this.minusAlphar = F(F((1 - this.alphar)));
this.minusAlphag = F(F((1 - this.alphag)));
this.minusAlphab = F(F((1 - this.alphab)));
this.random_data[i] = U(FXRGB(F(((F((this.resultr * this.minusAlphar))) + (F((this.pixelr * this.alphar))))), F(((F((this.resultg * this.minusAlphag))) + (F((this.pixelg * this.alphag))))), F(((F((this.resultb * this.minusAlphab))) + (F((this.pixelb * this.alphab)))))));
} else {
this.alphar = F((((this.aggAlphaR.getValue() * this.alphar) + (this.aggAlphaG.getValue() * this.alphag)) + (this.aggAlphaB.getValue() * this.alphab)));
if ((this.alphar > 1)) this.alphar = F(1);
this.minusAlphar = F(F((1 - this.alphar)));
this.random_data[i] = U(FXRGB(F(((F((this.resultr * this.minusAlphar))) + (F((this.pixelr * this.alphar))))), F(((F((this.resultg * this.minusAlphar))) + (F((this.pixelg * this.alphar))))), F(((F((this.resultb * this.minusAlphar))) + (F((this.pixelb * this.alphar)))))));
}
}
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformMin() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
if ((this.sourcePixelPlacing.getIntValue() == 2)) {
this.resultPixel = U(this.random_data[i]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB(FXMIN(this.pixelr, this.resultr), FXMIN(this.pixelg, this.resultg), FXMIN(this.pixelb, this.resultb)));
} else {
let minR = F(this.aggMinR.getValue());
let minG = F(this.aggMinG.getValue());
let minB = F(this.aggMinB.getValue());
this.resultPixel = U(this.random_data[i]);
this.maskr = F(F((F((F((minR * FXREDVAL(this.pixel))) + F((minG * FXGREENVAL(this.pixel))))) + F((minB * FXBLUEVAL(this.pixel))))));
this.maskb = F(F((F((F((minR * FXREDVAL(this.resultPixel))) + F((minG * FXGREENVAL(this.resultPixel))))) + F((minB * FXBLUEVAL(this.resultPixel))))));
this.random_data[i] = U((((this.maskr < this.maskb)) ? this.pixel : this.resultPixel));
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformMinSource() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
if ((this.sourceMaskApply.getIntValue() == 0)) {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(this.old_ix) / this.old_width))) * this.mask_width)))) : (((this.old_ix % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(this.old_iy) / this.old_height))) * this.mask_height)))) : (((this.old_iy % this.mask_height) | 0))));
} else {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(x) / F(this.new_sizes[2])))) * this.mask_width)))) : (((x % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(y) / F(this.new_sizes[5])))) * this.mask_height)))) : (((y % this.mask_height) | 0))));
}
this.source_mask_pixel = U(this.env.transforms[this.mask_source].image_data[(((Math.imul(this.y_in_source_mask, this.mask_width) | 0) + this.x_in_source_mask) | 0)]);
if ((this.sourceMaskColor.getIntValue() == 1)) {
if ((this.source_mask_pixel == BLACK_COLOR)) {
this.random_data[i] = U(this.pixel);
} else if ((this.source_mask_pixel != WHITE_COLOR)) {
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.pixelr = B(I((F((F(((((255 - this.pixelr) | 0)) * this.maskr)) + this.pixelr)))));
this.pixelg = B(I((F((F(((((255 - this.pixelg) | 0)) * this.maskg)) + this.pixelg)))));
this.pixelb = B(I((F((F(((((255 - this.pixelb) | 0)) * this.maskb)) + this.pixelb)))));
if ((this.sourcePixelPlacing.getIntValue() == 2)) {
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB(FXMIN(this.pixelr, this.resultr), FXMIN(this.pixelg, this.resultg), FXMIN(this.pixelb, this.resultb)));
} else {
let minR = F(this.aggMinR.getValue());
let minG = F(this.aggMinG.getValue());
let minB = F(this.aggMinB.getValue());
this.resultPixel = U(this.random_data[i]);
this.maskr = F(F((F((F((minR * FXREDVAL(this.pixel))) + F((minG * FXGREENVAL(this.pixel))))) + F((minB * FXBLUEVAL(this.pixel))))));
this.maskb = F(F((F((F((minR * FXREDVAL(this.resultPixel))) + F((minG * FXGREENVAL(this.resultPixel))))) + F((minB * FXBLUEVAL(this.resultPixel))))));
this.random_data[i] = U((((this.maskr < this.maskb)) ? FXRGB(this.pixelr, this.pixelg, this.pixelb) : this.resultPixel));
}
}
} else {
if ((this.source_mask_pixel == WHITE_COLOR)) {
this.random_data[i] = U(this.pixel);
} else if ((this.source_mask_pixel != BLACK_COLOR)) {
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.pixelr = B(I((F((this.pixelr * this.maskr)))));
this.pixelg = B(I((F((this.pixelg * this.maskg)))));
this.pixelb = B(I((F((this.pixelb * this.maskb)))));
if ((this.sourcePixelPlacing.getIntValue() == 2)) {
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB(FXMIN(this.pixelr, this.resultr), FXMIN(this.pixelg, this.resultg), FXMIN(this.pixelb, this.resultb)));
} else {
let minR = F(this.aggMinR.getValue());
let minG = F(this.aggMinG.getValue());
let minB = F(this.aggMinB.getValue());
this.resultPixel = U(this.random_data[i]);
this.maskr = F(F((F((F((minR * FXREDVAL(this.pixel))) + F((minG * FXGREENVAL(this.pixel))))) + F((minB * FXBLUEVAL(this.pixel))))));
this.maskb = F(F((F((F((minR * FXREDVAL(this.resultPixel))) + F((minG * FXGREENVAL(this.resultPixel))))) + F((minB * FXBLUEVAL(this.resultPixel))))));
this.random_data[i] = U((((this.maskr < this.maskb)) ? FXRGB(this.pixelr, this.pixelg, this.pixelb) : this.resultPixel));
}
}
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformMax() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
if ((this.sourcePixelPlacing.getIntValue() == 3)) {
this.resultPixel = U(this.random_data[i]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB(FXMAX(this.pixelr, this.resultr), FXMAX(this.pixelg, this.resultg), FXMAX(this.pixelb, this.resultb)));
} else {
let maxR = F(this.aggMaxR.getValue());
let maxG = F(this.aggMaxG.getValue());
let maxB = F(this.aggMaxB.getValue());
this.resultPixel = U(this.random_data[i]);
this.maskr = F(F((F((F((maxR * FXREDVAL(this.pixel))) + F((maxG * FXGREENVAL(this.pixel))))) + F((maxB * FXBLUEVAL(this.pixel))))));
this.maskb = F(F((F((F((maxR * FXREDVAL(this.resultPixel))) + F((maxG * FXGREENVAL(this.resultPixel))))) + F((maxB * FXBLUEVAL(this.resultPixel))))));
this.random_data[i] = U((((this.maskr > this.maskb)) ? this.pixel : this.resultPixel));
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformMaxSource() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
if ((this.sourceMaskApply.getIntValue() == 0)) {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(this.old_ix) / this.old_width))) * this.mask_width)))) : (((this.old_ix % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(this.old_iy) / this.old_height))) * this.mask_height)))) : (((this.old_iy % this.mask_height) | 0))));
} else {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(x) / F(this.new_sizes[2])))) * this.mask_width)))) : (((x % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(y) / F(this.new_sizes[5])))) * this.mask_height)))) : (((y % this.mask_height) | 0))));
}
this.source_mask_pixel = U(this.env.transforms[this.mask_source].image_data[(((Math.imul(this.y_in_source_mask, this.mask_width) | 0) + this.x_in_source_mask) | 0)]);
if ((this.sourceMaskColor.getIntValue() == 1)) {
if ((this.source_mask_pixel == BLACK_COLOR)) {
this.random_data[i] = U(this.pixel);
} else if ((this.source_mask_pixel != WHITE_COLOR)) {
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.pixelr = B(I((F((F(((((255 - this.pixelr) | 0)) * this.maskr)) + this.pixelr)))));
this.pixelg = B(I((F((F(((((255 - this.pixelg) | 0)) * this.maskg)) + this.pixelg)))));
this.pixelb = B(I((F((F(((((255 - this.pixelb) | 0)) * this.maskb)) + this.pixelb)))));
if ((this.sourcePixelPlacing.getIntValue() == 3)) {
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB(FXMAX(this.pixelr, this.resultr), FXMAX(this.pixelg, this.resultg), FXMAX(this.pixelb, this.resultb)));
} else {
let maxR = F(this.aggMaxR.getValue());
let maxG = F(this.aggMaxG.getValue());
let maxB = F(this.aggMaxB.getValue());
this.resultPixel = U(this.random_data[i]);
this.maskr = F(F((F((F((maxR * FXREDVAL(this.pixel))) + F((maxG * FXGREENVAL(this.pixel))))) + F((maxB * FXBLUEVAL(this.pixel))))));
this.maskb = F(F((F((F((maxR * FXREDVAL(this.resultPixel))) + F((maxG * FXGREENVAL(this.resultPixel))))) + F((maxB * FXBLUEVAL(this.resultPixel))))));
this.random_data[i] = U((((this.maskr > this.maskb)) ? FXRGB(this.pixelr, this.pixelg, this.pixelb) : this.resultPixel));
}
}
} else {
if ((this.source_mask_pixel == WHITE_COLOR)) {
this.random_data[i] = U(this.pixel);
} else if ((this.source_mask_pixel != BLACK_COLOR)) {
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.pixelr = B(I((F((this.pixelr * this.maskr)))));
this.pixelg = B(I((F((this.pixelg * this.maskg)))));
this.pixelb = B(I((F((this.pixelb * this.maskb)))));
if ((this.sourcePixelPlacing.getIntValue() == 3)) {
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB(FXMAX(this.pixelr, this.resultr), FXMAX(this.pixelg, this.resultg), FXMAX(this.pixelb, this.resultb)));
} else {
let maxR = F(this.aggMaxR.getValue());
let maxG = F(this.aggMaxG.getValue());
let maxB = F(this.aggMaxB.getValue());
this.resultPixel = U(this.random_data[i]);
this.maskr = F(F((F((F((maxR * FXREDVAL(this.pixel))) + F((maxG * FXGREENVAL(this.pixel))))) + F((maxB * FXBLUEVAL(this.pixel))))));
this.maskb = F(F((F((F((maxR * FXREDVAL(this.resultPixel))) + F((maxG * FXGREENVAL(this.resultPixel))))) + F((maxB * FXBLUEVAL(this.resultPixel))))));
this.random_data[i] = U((((this.maskr > this.maskb)) ? FXRGB(this.pixelr, this.pixelg, this.pixelb) : this.resultPixel));
}
}
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformAvg() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.resultPixel = U(this.random_data[i]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB((((((this.pixelr + this.resultr) | 0)) / 2) | 0), (((((this.pixelg + this.resultg) | 0)) / 2) | 0), (((((this.pixelb + this.resultb) | 0)) / 2) | 0)));
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformAvgSource() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
if ((this.sourceMaskApply.getIntValue() == 0)) {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(this.old_ix) / this.old_width))) * this.mask_width)))) : (((this.old_ix % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(this.old_iy) / this.old_height))) * this.mask_height)))) : (((this.old_iy % this.mask_height) | 0))));
} else {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(x) / F(this.new_sizes[2])))) * this.mask_width)))) : (((x % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(y) / F(this.new_sizes[5])))) * this.mask_height)))) : (((y % this.mask_height) | 0))));
}
this.source_mask_pixel = U(this.env.transforms[this.mask_source].image_data[(((Math.imul(this.y_in_source_mask, this.mask_width) | 0) + this.x_in_source_mask) | 0)]);
if ((this.sourceMaskColor.getIntValue() == 1)) {
if ((this.source_mask_pixel == BLACK_COLOR)) {
this.random_data[i] = U(this.pixel);
} else if ((this.source_mask_pixel != WHITE_COLOR)) {
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.pixelr = B(I((F((F(((((255 - this.pixelr) | 0)) * this.maskr)) + this.pixelr)))));
this.pixelg = B(I((F((F(((((255 - this.pixelg) | 0)) * this.maskg)) + this.pixelg)))));
this.pixelb = B(I((F((F(((((255 - this.pixelb) | 0)) * this.maskb)) + this.pixelb)))));
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB((((((this.pixelr + this.resultr) | 0)) / 2) | 0), (((((this.pixelg + this.resultg) | 0)) / 2) | 0), (((((this.pixelb + this.resultb) | 0)) / 2) | 0)));
}
} else {
if ((this.source_mask_pixel == WHITE_COLOR)) {
this.random_data[i] = U(this.pixel);
} else if ((this.source_mask_pixel != BLACK_COLOR)) {
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.pixelr = B(I((F((this.pixelr * this.maskr)))));
this.pixelg = B(I((F((this.pixelg * this.maskg)))));
this.pixelb = B(I((F((this.pixelb * this.maskb)))));
this.resultPixel = U(this.random_data[i]);
this.resultr = B(FXREDVAL(this.resultPixel));
this.resultg = B(FXGREENVAL(this.resultPixel));
this.resultb = B(FXBLUEVAL(this.resultPixel));
this.random_data[i] = U(FXRGB((((((this.pixelr + this.resultr) | 0)) / 2) | 0), (((((this.pixelg + this.resultg) | 0)) / 2) | 0), (((((this.pixelb + this.resultb) | 0)) / 2) | 0)));
}
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransformPasteSource() {
for (let y = I(this.fit_from[1]), i = I(U(Math.imul(this.image_width, this.fit_to[1]))); (y < this.fit_from[5]); y++) {
i = I(((i + this.fit_to[0]) | 0));
for (let x = I(this.fit_from[0]); (x < this.fit_from[2]); x++, i++) {
this.new_x = I(((x - this.new_mean_x) | 0));
this.new_y = I(((this.new_mean_y - y) | 0));
this.old_x = F(((((this.new_x * this.cosa) - (this.new_y * this.sina))) + this.resized_mean_x));
this.old_y = F((this.resized_mean_y - (((this.new_x * this.sina) + (this.new_y * this.cosa)))));
if (((((this.old_x < 0) || (this.old_x >= this.resized_width)) || (this.old_y < 0)) || (this.old_y >= this.resized_height))) continue;
this.old_ix = I(I((F(((F((this.old_x / this.resized_width))) * this.old_width)))));
this.old_iy = I(I((F(((F((this.old_y / this.resized_height))) * this.old_height)))));
if ((this.sourceMaskApply.getIntValue() == 0)) {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(this.old_ix) / this.old_width))) * this.mask_width)))) : (((this.old_ix % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(this.old_iy) / this.old_height))) * this.mask_height)))) : (((this.old_iy % this.mask_height) | 0))));
} else {
this.x_in_source_mask = I((((this.suitSourceMaskX.getIntValue() == 0)) ? I((F(((F((F(x) / F(this.new_sizes[2])))) * this.mask_width)))) : (((x % this.mask_width) | 0))));
this.y_in_source_mask = I((((this.suitSourceMaskY.getIntValue() == 0)) ? I((F(((F((F(y) / F(this.new_sizes[5])))) * this.mask_height)))) : (((y % this.mask_height) | 0))));
}
this.source_mask_pixel = U(this.env.transforms[this.mask_source].image_data[(((Math.imul(this.y_in_source_mask, this.mask_width) | 0) + this.x_in_source_mask) | 0)]);
if ((this.sourceMaskColor.getIntValue() == 1)) {
if ((this.source_mask_pixel == BLACK_COLOR)) {
this.random_data[i] = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
} else if ((this.source_mask_pixel != WHITE_COLOR)) {
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.maskr = F(F(((F(FXREDVAL(this.source_mask_pixel))) / 255)));
this.maskg = F(F(((F(FXGREENVAL(this.source_mask_pixel))) / 255)));
this.maskb = F(F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255)));
this.random_data[i] = U(FXRGB(I((F((F(((((255 - this.pixelr) | 0)) * this.maskr)) + this.pixelr)))), I((F((F(((((255 - this.pixelg) | 0)) * this.maskg)) + this.pixelg)))), I((F((F(((((255 - this.pixelb) | 0)) * this.maskb)) + this.pixelb))))));
}
} else {
if ((this.source_mask_pixel == WHITE_COLOR)) {
this.random_data[i] = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
} else if ((this.source_mask_pixel != BLACK_COLOR)) {
this.pixel = U(this.env.transforms[this.source].image_data[(((Math.imul(this.old_iy, this.old_width) | 0) + this.old_ix) | 0)]);
this.pixelr = B(FXREDVAL(this.pixel));
this.pixelg = B(FXGREENVAL(this.pixel));
this.pixelb = B(FXBLUEVAL(this.pixel));
this.maskr = F(((F(FXREDVAL(this.source_mask_pixel))) / 255.0));
this.maskg = F(((F(FXGREENVAL(this.source_mask_pixel))) / 255.0));
this.maskb = F(((F(FXBLUEVAL(this.source_mask_pixel))) / 255.0));
this.random_data[i] = U(FXRGB(I((F((this.pixelr * this.maskr)))), I((F((this.pixelg * this.maskg)))), I((F((this.pixelb * this.maskb))))));
}
}
}
i = I(U((i + (U((this.image_width - this.fit_to[2]))))));
}
},
doTransform() {
if ((!this.first_run)) {
this.first_run = Boolean(true);
if ((!this.readed_from_config[0])) this.resultSizeWidth.setValue(this.image_width);
if ((!this.readed_from_config[1])) this.resultSizeHeight.setValue(this.image_height);
if ((!this.readed_from_config[2])) this.sizeX.setValue(U((this.image_width / 10)));
if ((!this.readed_from_config[3])) this.sizeY.setValue(U((this.image_height / 10)));
for (let y = I(0), i = I(0); (y < this.image_height); y++) {
for (let x = I(0); (x < this.image_width); x++, i++) {
this.image_data[i] = U(this.bgColor);
}
}
} else {
this.fxProgress.setTotal(this.iterations.getIntValue());
this.genValues();
this.random_data = allocatePixels(this.image_size);
if ((!this.random_data)) {
allocationError(this.image_size);
return false;
}
for (let i = I(0); (i < this.image_size); i++) this.random_data[i] = U(this.bgColor);
let recalc_to = I(this.source);
let iters = I(this.iterations.getIntValue());
if (this.is_source_mask) {
for (this.progress = I(0); (this.progress < iters); this.progress++) {
this.genIterationValues();
this.alpha = (((PI / 180)) * this.rotation.getValue());
this.sina = Math.sin(this.alpha);
this.cosa = Math.cos(this.alpha);
this.resized_width = I(this.sizeX.getIntValue());
this.resized_height = I(this.sizeY.getIntValue());
this.old_width = I(this.env.transforms[this.source].getImageWidth());
this.old_height = I(this.env.transforms[this.source].getImageHeight());
this.mask_source = I(this.sourceMask.getIntValue());
this.mask_width = I(this.env.transforms[this.mask_source].getImageWidth());
this.mask_height = I(this.env.transforms[this.mask_source].getImageHeight());
if (this.fit()) {
this.new_mean_x = I(((this.new_sizes[2] / 2) | 0));
this.new_mean_y = I(((this.new_sizes[5] / 2) | 0));
this.resized_mean_x = I(((this.resized_width / 2) | 0));
this.resized_mean_y = I(((this.resized_height / 2) | 0));
recalc_to = I(FXMAX(recalc_to, this.mask_source));
this.env.recalcTo(recalc_to);
this.fxProgress.forceRefresh();
switch (this.sourcePixelPlacing.getIntValue()) {
case 0:
this.doTransformPasteSource();
break;
case 1:
this.doTransformAvgSource();
break;
case 2:
case 5:
this.doTransformMinSource();
break;
case 3:
case 6:
this.doTransformMaxSource();
break;
case 4:
case 7:
this.doTransformAlphaSource();
break;
}
}
}
} else {
for (this.progress = I(0); (this.progress < iters); this.progress++) {
this.genIterationValues();
this.alpha = (((PI / 180)) * this.rotation.getValue());
this.sina = Math.sin(this.alpha);
this.cosa = Math.cos(this.alpha);
this.resized_width = I(this.sizeX.getIntValue());
this.resized_height = I(this.sizeY.getIntValue());
this.old_width = I(this.env.transforms[this.source].getImageWidth());
this.old_height = I(this.env.transforms[this.source].getImageHeight());
if (this.fit()) {
this.new_mean_x = I(((this.new_sizes[2] / 2) | 0));
this.new_mean_y = I(((this.new_sizes[5] / 2) | 0));
this.resized_mean_x = I(((this.resized_width / 2) | 0));
this.resized_mean_y = I(((this.resized_height / 2) | 0));
this.env.recalcTo(recalc_to);
this.fxProgress.forceRefresh();
switch (this.sourcePixelPlacing.getIntValue()) {
case 0:
this.doTransformPaste();
break;
case 1:
this.doTransformAvg();
break;
case 2:
case 5:
this.doTransformMin();
break;
case 3:
case 6:
this.doTransformMax();
break;
case 4:
case 7:
this.doTransformAlpha();
break;
}
}
}
}
if (this.is_result_mask) {
this.resultPixelPlacing.genIntValue(this.is_frozen);
this.resultMaskColor.genIntValue(this.is_frozen);
this.resultMask.genIntValue(this.is_frozen);
this.env.recalcTo(FXMAX(recalc_to, this.resultMask.getIntValue()));
let i, x, y;
let x_in_mask;
let y_in_mask;
let mask_source = I(this.resultMask.getIntValue());
let mask_width = I(this.env.transforms[mask_source].getImageWidth());
let mask_height = I(this.env.transforms[mask_source].getImageHeight());
let suit_result_mask_x = I(this.suitResultMaskX.getIntValue());
let suit_result_mask_y = I(this.suitResultMaskY.getIntValue());
for (i = I(0), y = I(0); (y < this.image_height); y++) {
for (x = I(0); (x < this.image_width); x++, i++) {
x_in_mask = I((((0 == suit_result_mask_x)) ? I((F(((F((F(x) / F(this.image_width)))) * mask_width)))) : (((x % mask_width) | 0))));
y_in_mask = I((((0 == suit_result_mask_y)) ? I((F(((F((F(y) / F(this.image_height)))) * mask_height)))) : (((y % mask_height) | 0))));
this.image_data[i] = U(this.env.transforms[mask_source].image_data[(((Math.imul(y_in_mask, mask_width) | 0) + x_in_mask) | 0)]);
}
}
let mask;
let result;
let resultr, resultg, resultb;
let alphar, alphag, alphab;
switch (this.resultPixelPlacing.getIntValue()) {
case 0:
if ((this.resultMaskColor.getIntValue() == 1)) {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == BLACK_COLOR)) {
this.image_data[i] = U(this.random_data[i]);
} else if ((mask != WHITE_COLOR)) {
result = U(this.random_data[i]);
alphar = F((1.0 - ((F((FXREDVAL(mask))) / 255.0))));
alphag = F((1.0 - ((F((FXGREENVAL(mask))) / 255.0))));
alphab = F((1.0 - ((F((FXBLUEVAL(mask))) / 255.0))));
resultr = B(B((((F((alphar * F((FXREDVAL(result)))))) + ((((1.0 - alphar)) * F(FXREDVAL(this.bgColor))))))));
resultg = B(B((((F((alphag * F((FXGREENVAL(result)))))) + ((((1.0 - alphag)) * F(FXGREENVAL(this.bgColor))))))));
resultb = B(B((((F((alphab * F((FXBLUEVAL(result)))))) + ((((1.0 - alphab)) * F(FXBLUEVAL(this.bgColor))))))));
this.image_data[i] = U(FXRGB(resultr, resultg, resultb));
} else this.image_data[i] = U(this.bgColor);
}
} else {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == WHITE_COLOR)) {
this.image_data[i] = U(this.random_data[i]);
} else if ((mask != BLACK_COLOR)) {
result = U(this.random_data[i]);
alphar = F((F((FXREDVAL(mask))) / 255.0));
alphag = F((F((FXGREENVAL(mask))) / 255.0));
alphab = F((F((FXBLUEVAL(mask))) / 255.0));
resultr = B(B((((F((alphar * F((FXREDVAL(result)))))) + ((((1.0 - alphar)) * F(FXREDVAL(this.bgColor))))))));
resultg = B(B((((F((alphag * F((FXGREENVAL(result)))))) + ((((1.0 - alphag)) * F(FXGREENVAL(this.bgColor))))))));
resultb = B(B((((F((alphab * F((FXBLUEVAL(result)))))) + ((((1.0 - alphab)) * F(FXBLUEVAL(this.bgColor))))))));
this.image_data[i] = U(FXRGB(resultr, resultg, resultb));
} else this.image_data[i] = U(this.bgColor);
}
}
break;
case 1:
if ((this.resultMaskColor.getIntValue() == 1)) {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
result = U(this.random_data[i]);
if ((mask == WHITE_COLOR)) {
this.image_data[i] = U(FXRGB(((255 - FXREDVAL(result)) | 0), ((255 - FXGREENVAL(result)) | 0), ((255 - FXBLUEVAL(result)) | 0)));
} else if ((mask == BLACK_COLOR)) {
this.image_data[i] = U(this.random_data[i]);
} else {
alphar = F((F((FXREDVAL(mask))) / 255.0));
alphag = F((F((FXGREENVAL(mask))) / 255.0));
alphab = F((F((FXBLUEVAL(mask))) / 255.0));
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
this.image_data[i] = U(FXRGB(B((F(((F((F(((((((255 - resultr) | 0)) - resultr) | 0))) * alphar))) + resultr)))), B((F(((F((F(((((((255 - resultg) | 0)) - resultg) | 0))) * alphag))) + resultg)))), B((F(((F((F(((((((255 - resultb) | 0)) - resultb) | 0))) * alphab))) + resultb))))));
}
}
} else {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
result = U(this.random_data[i]);
if ((mask == BLACK_COLOR)) {
this.image_data[i] = U(FXRGB(((255 - FXREDVAL(result)) | 0), ((255 - FXGREENVAL(result)) | 0), ((255 - FXBLUEVAL(result)) | 0)));
} else if ((mask == WHITE_COLOR)) {
this.image_data[i] = U(this.random_data[i]);
} else {
alphar = F((1.0 - ((F((FXREDVAL(mask))) / 255.0))));
alphag = F((1.0 - ((F((FXGREENVAL(mask))) / 255.0))));
alphab = F((1.0 - ((F((FXBLUEVAL(mask))) / 255.0))));
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
this.image_data[i] = U(FXRGB(B((F(((F((F(((((((255 - resultr) | 0)) - resultr) | 0))) * alphar))) + resultr)))), B((F(((F((F(((((((255 - resultg) | 0)) - resultg) | 0))) * alphag))) + resultg)))), B((F(((F((F(((((((255 - resultb) | 0)) - resultb) | 0))) * alphab))) + resultb))))));
}
}
}
break;
case 2:
if ((this.resultMaskColor.getIntValue() == 1)) {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == BLACK_COLOR)) this.image_data[i] = U(this.random_data[i]); else if ((mask == WHITE_COLOR)) this.image_data[i] = U(this.bgColor); else {
result = U(this.random_data[i]);
alphar = F(((F(FXREDVAL(mask))) / 255.0));
alphag = F(((F(FXGREENVAL(mask))) / 255.0));
alphab = F(((F(FXBLUEVAL(mask))) / 255.0));
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
alphar = F(F((F((F((((255 - resultr) | 0))) * alphar)) + resultr)));
alphag = F(F((F((F((((255 - resultg) | 0))) * alphag)) + resultg)));
alphab = F(F((F((F((((255 - resultb) | 0))) * alphab)) + resultb)));
this.image_data[i] = U(FXRGB(B((F(((F((FXREDVAL(this.bgColor) + alphar))) / 2)))), B((F(((F((FXGREENVAL(this.bgColor) + alphag))) / 2)))), B((F(((F((FXBLUEVAL(this.bgColor) + alphab))) / 2))))));
}
}
} else {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == WHITE_COLOR)) this.image_data[i] = U(this.random_data[i]); else if ((mask == BLACK_COLOR)) this.image_data[i] = U(this.bgColor); else {
result = U(this.random_data[i]);
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
alphar = F(((((F(FXREDVAL(mask))) / 255.0)) * resultr));
alphag = F(((((F(FXGREENVAL(mask))) / 255.0)) * resultg));
alphab = F(((((F(FXBLUEVAL(mask))) / 255.0)) * resultb));
this.image_data[i] = U(FXRGB(B((F(((F((FXREDVAL(this.bgColor) + alphar))) / 2)))), B((F(((F((FXGREENVAL(this.bgColor) + alphag))) / 2)))), B((F(((F((FXBLUEVAL(this.bgColor) + alphab))) / 2))))));
}
}
}
break;
case 3:
if ((this.resultMaskColor.getIntValue() == 1)) {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == BLACK_COLOR)) this.image_data[i] = U(this.random_data[i]); else if ((mask == WHITE_COLOR)) this.image_data[i] = U(this.bgColor); else {
result = U(this.random_data[i]);
alphar = F(((F(FXREDVAL(mask))) / 255.0));
alphag = F(((F(FXGREENVAL(mask))) / 255.0));
alphab = F(((F(FXBLUEVAL(mask))) / 255.0));
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
resultr = B(B((F((F((F((((255 - resultr) | 0))) * alphar)) + resultr)))));
resultg = B(B((F((F((F((((255 - resultg) | 0))) * alphag)) + resultg)))));
resultb = B(B((F((F((F((((255 - resultb) | 0))) * alphab)) + resultb)))));
this.image_data[i] = U(FXRGB(FXMIN(resultr, FXREDVAL(this.bgColor)), FXMIN(resultg, FXGREENVAL(this.bgColor)), FXMIN(resultb, FXBLUEVAL(this.bgColor))));
}
}
} else {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == WHITE_COLOR)) this.image_data[i] = U(this.random_data[i]); else if ((mask == BLACK_COLOR)) this.image_data[i] = U(this.bgColor); else {
result = U(this.random_data[i]);
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
resultr = B(B(((((F(FXREDVAL(mask))) / 255.0)) * resultr)));
resultg = B(B(((((F(FXGREENVAL(mask))) / 255.0)) * resultg)));
resultb = B(B(((((F(FXBLUEVAL(mask))) / 255.0)) * resultb)));
this.image_data[i] = U(FXRGB(FXMIN(resultr, FXREDVAL(this.bgColor)), FXMIN(resultg, FXGREENVAL(this.bgColor)), FXMIN(resultb, FXBLUEVAL(this.bgColor))));
}
}
}
break;
case 4:
if ((this.resultMaskColor.getIntValue() == 1)) {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == BLACK_COLOR)) this.image_data[i] = U(this.random_data[i]); else if ((mask == WHITE_COLOR)) this.image_data[i] = U(this.bgColor); else {
result = U(this.random_data[i]);
alphar = F(((F(FXREDVAL(mask))) / 255.0));
alphag = F(((F(FXGREENVAL(mask))) / 255.0));
alphab = F(((F(FXBLUEVAL(mask))) / 255.0));
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
resultr = B(B((F((F((F((((255 - resultr) | 0))) * alphar)) + resultr)))));
resultg = B(B((F((F((F((((255 - resultg) | 0))) * alphag)) + resultg)))));
resultb = B(B((F((F((F((((255 - resultb) | 0))) * alphab)) + resultb)))));
this.image_data[i] = U(FXRGB(FXMAX(resultr, FXREDVAL(this.bgColor)), FXMAX(resultg, FXGREENVAL(this.bgColor)), FXMAX(resultb, FXBLUEVAL(this.bgColor))));
}
}
} else {
for (i = I(0); (i < this.image_size); i++) {
mask = U(this.image_data[i]);
if ((mask == WHITE_COLOR)) this.image_data[i] = U(this.random_data[i]); else if ((mask == BLACK_COLOR)) this.image_data[i] = U(this.bgColor); else {
result = U(this.random_data[i]);
resultr = B(FXREDVAL(result));
resultg = B(FXGREENVAL(result));
resultb = B(FXBLUEVAL(result));
resultr = B(B(((((F(FXREDVAL(mask))) / 255.0)) * resultr)));
resultg = B(B(((((F(FXGREENVAL(mask))) / 255.0)) * resultg)));
resultb = B(B(((((F(FXBLUEVAL(mask))) / 255.0)) * resultb)));
this.image_data[i] = U(FXRGB(FXMAX(resultr, FXREDVAL(this.bgColor)), FXMAX(resultg, FXGREENVAL(this.bgColor)), FXMAX(resultb, FXBLUEVAL(this.bgColor))));
}
}
}
break;
}
} else {
for (let i = I(0); (i < this.image_size); i++) this.image_data[i] = U(this.random_data[i]);
}
if (this.random_data) {
this.random_data = null;
this.random_data = null;
}
this.progress = I(this.iterations.getIntValue());
}
return true;
},
setRandomized() {
this.randomized = Boolean(true);
},
selfTest() {
if ((this.aggMinR.getValue() < 0)) this.aggMinR.setValue(0);
if ((this.aggMinG.getValue() < 0)) this.aggMinG.setValue(0);
if ((this.aggMinB.getValue() < 0)) this.aggMinB.setValue(0);
if ((this.aggMaxR.getValue() < 0)) this.aggMaxR.setValue(0);
if ((this.aggMaxG.getValue() < 0)) this.aggMaxG.setValue(0);
if ((this.aggMaxB.getValue() < 0)) this.aggMaxB.setValue(0);
if ((this.aggAlphaR.getValue() < 0)) this.aggAlphaR.setValue(0);
if ((this.aggAlphaG.getValue() < 0)) this.aggAlphaG.setValue(0);
if ((this.aggAlphaB.getValue() < 0)) this.aggAlphaB.setValue(0);
return true;
},
genIterationValues() {
this.sourceData.genIntValue(this.is_frozen);
this.source = U(this.sourceData.getIntValue());
this.shiftX.genIntValue(this.is_frozen);
this.shiftY.genIntValue(this.is_frozen);
this.sizeX.genIntValue(this.is_frozen);
this.sizeY.genIntValue(this.is_frozen);
this.rotation.genValue(this.is_frozen);
this.sourceMask.genIntValue(this.is_frozen);
this.sourcePixelPlacing.genIntValue(this.is_frozen);
this.shiftType.genIntValue(this.is_frozen);
this.suitSourceMaskX.genIntValue(this.is_frozen);
this.suitSourceMaskY.genIntValue(this.is_frozen);
this.suitResultMaskX.genIntValue(this.is_frozen);
this.suitResultMaskY.genIntValue(this.is_frozen);
this.sourceMaskColor.genIntValue(this.is_frozen);
this.aggMinR.genValue(this.is_frozen);
this.aggMinG.genValue(this.is_frozen);
this.aggMinB.genValue(this.is_frozen);
this.aggMaxR.genValue(this.is_frozen);
this.aggMaxG.genValue(this.is_frozen);
this.aggMaxB.genValue(this.is_frozen);
this.aggAlphaR.genValue(this.is_frozen);
this.aggAlphaG.genValue(this.is_frozen);
this.aggAlphaB.genValue(this.is_frozen);
return true;
},
genValues() {
this.resultSizeWidth.genIntValue(this.is_frozen);
this.resultSizeHeight.genIntValue(this.is_frozen);
this.iterations.genIntValue(this.is_frozen);
return true;
},
resizeRules() {
if (this.first_run) {
this.new_image_width = U(this.resultSizeWidth.getIntValue());
this.new_image_height = U(this.resultSizeHeight.getIntValue());
} else {
this.new_image_width = U(this.env.transforms[this.source].getImageWidth());
this.new_image_height = U(this.env.transforms[this.source].getImageHeight());
}
}
};
