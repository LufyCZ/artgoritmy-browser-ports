import {div,opaque} from '../Java.js';
import {Filter} from './Filter.js';
import {argb,whiteColor} from '../model/ColorReference.js';
export class Gradient extends Filter {
  constructor(){super();this.color1=whiteColor;this.color2=whiteColor;this.horizontal=true;this.name='Gradient';this.description='Vytvoří barevný přechod mezi dvěma zvolemými barvami, lze zvolit také horizontální nebo vertikální směr.';}
  filter(model){const rows=this.horizontal?model.getCols():model.getRows(),cols=this.horizontal?model.getRows():model.getCols();const color1=argb(this.color1),color2=argb(this.color2);
    const r_delta=((color1>>16)&255)-((color2>>16)&255),g_delta=((color1>>8)&255)-((color2>>8)&255),b_delta=(color1&255)-(color2&255);
    const r_step=div(r_delta,rows-1),g_step=div(g_delta,rows-1),b_step=div(b_delta,rows-1);
    for(let x=0;x<rows;x++){const color=opaque((((((color1>>16)&255)-Math.imul(r_step,x))<<16)&0xff0000)|((((((color1>>8)&255)-Math.imul(g_step,x))<<8)&0xff00))|(((color1&255)-Math.imul(b_step,x))&255));for(let y=0;y<cols;y++)model.getTile(this.horizontal?x:y,this.horizontal?y:x).setColor(color);}
  }
}
