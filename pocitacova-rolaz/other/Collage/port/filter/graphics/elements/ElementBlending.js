import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementBlending extends AElement {
constructor(pic2,weight2){super();this.pic2=pic2;this.weight2=weight2===-1?1:weight2;this.weight1=weight2===-1?1:f(1-weight2);} getResult(pic){if(pic.width!==this.pic2.width||pic.height!==this.pic2.height)throw Error('Images must have the same size for mixing.');const out=pic.clone();for(let i=0;i<out.data.length;i+=3)out.data.set(colorCheck([0,1,2].map(c=>jint(Math.min(f(f(pic.data[i+c]*this.weight1)+f(this.pic2.data[i+c]*this.weight2)),255)))),i);return out;}
}
