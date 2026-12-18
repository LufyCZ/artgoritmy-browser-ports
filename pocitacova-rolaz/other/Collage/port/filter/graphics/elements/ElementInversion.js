import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementInversion extends AElement {
getResult(pic) { const out=pic.clone(); for(let i=0;i<out.data.length;i++)out.data[i]=255-pic.data[i]; return out; }
}
