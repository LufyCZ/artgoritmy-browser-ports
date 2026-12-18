import {AElement} from './AElement.js';
import {Picture} from '../Picture.js';
import {f,jint,RGBtoHSB,HSBtoRGB,colorCheck} from '../../../Java.js';
import {convolve} from '../../../Java2D.js';
import {ElementGrayscale} from './ElementGrayscale.js';
export class ElementThreshold extends AElement {
constructor(lowColors,highColors,threshold){super();if(threshold<0||threshold>255)throw Error('Threshold out of bounds (0..255).');this.lowColors=lowColors.clone();this.highColors=highColors.clone();this.threshold=threshold;} getResult(pic){const out=new Picture(pic.width,pic.height),inputPic=new ElementGrayscale().getResult(pic);for(let y=0;y<pic.height;y++)for(let x=0;x<pic.width;x++)out.setRGB(x,y,(inputPic.getRGB(x,y)[0]<this.threshold?this.lowColors:this.highColors).getRGB(x,y));return out;}
}
