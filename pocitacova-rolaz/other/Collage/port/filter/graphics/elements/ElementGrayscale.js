import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementGrayscale extends AElement {
getResult(pic) { const out=pic.clone(); for(let i=0;i<out.data.length;i+=3) { const v=jint(f(f(f(f(.299)*pic.data[i])+f(f(.587)*pic.data[i+1]))+f(f(.114)*pic.data[i+2]))); out.data.set([v,v,v],i); } return out; }
}
