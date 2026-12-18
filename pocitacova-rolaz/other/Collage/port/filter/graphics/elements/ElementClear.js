import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementClear extends AElement {
constructor(clearColor){super();this.clearColor=clearColor;} getResult(pic){return new Picture(pic.width,pic.height,this.clearColor);}
}
