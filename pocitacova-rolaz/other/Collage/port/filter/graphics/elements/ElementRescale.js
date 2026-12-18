import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementRescale extends AElement {
constructor(mult,add){super();this.mult=mult;this.add=add;} getResult(pic){const out=pic.clone();for(let i=0;i<out.data.length;i++)out.data[i]=Math.max(0,Math.min(255,jint(f(f(pic.data[i]*this.mult)+this.add))));return out;}
}
