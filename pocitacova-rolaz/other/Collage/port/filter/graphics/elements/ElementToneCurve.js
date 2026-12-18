import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementToneCurve extends AElement {
constructor(curve){super();this.curve=curve.slice();} getCurveValue(x){if(x<0||x>255)throw Error('Input value out of bounds.');const i=jint(f(Math.imul(this.curve.length-1,x)/f(255)));if(i>=this.curve.length)throw Error('Index: '+i+', Size: '+this.curve.length);return this.curve[i];} getResult(pic){const out=new Picture(pic.width,pic.height);for(let i=0;i<pic.data.length;i+=3){const old=Array.from(pic.data.slice(i,i+3)),hsb=RGBtoHSB(...old),next=old.map(v=>this.getCurveValue(v));colorCheck(next);out.data.set(HSBtoRGB(hsb[0],hsb[1],RGBtoHSB(...next)[2]),i);}return out;}
}
