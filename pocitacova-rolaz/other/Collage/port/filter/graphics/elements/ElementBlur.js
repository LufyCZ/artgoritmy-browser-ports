import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
export class ElementBlur extends AElement {
constructor(radius){super();if(radius<1)throw Error('Radius has to be > 0.');this.radius=radius; const size=2*radius+1; this.kernel={width:size,height:size,data:Array(size*size).fill(f(1/(size*size)))};} getResult(pic){return convolve(pic,this.kernel);}
}
