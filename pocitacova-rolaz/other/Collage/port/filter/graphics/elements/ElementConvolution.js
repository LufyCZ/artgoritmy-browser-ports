import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementConvolution extends AElement {
constructor(kernel){super();this.kernel={...kernel,data:kernel.data.map(v=>v===0?f(1e-20):v)};} getResult(pic){return convolve(pic,this.kernel);}
}
