import {f,int,div,opaque} from '../Java.js';
import {Filter} from './Filter.js';
import {asColor,argb} from '../model/ColorReference.js';
export class Sinus extends Filter {
  static SET_GRADIENT=1;static SET_COLOR=2;static SET_ALPHA=4;static SET_SIZE=8;
  constructor(){super();this.amplitude=f(1);this.periods=f(1);this.shift=f(0);this.start=f(0.5);this.steps=1;this.flags=0;this.clr=null;this.minMultiply=f(0.3);this.name='Sinus';this.description='Použije na mřížku funkci sinus s přechodem podle nastavených parametrů';}
  filter(model){const cols=model.getCols(),maxAmplitude=div(model.getRows(),2),start=int(f(f(model.getRows())*this.start)),color=asColor(this.clr);for(let x=0;x<cols;x++){const argument=2*Math.PI*(x/cols),sin=f(this.amplitude*f(Math.sin(this.periods*argument+this.shift))),y=-int(f(sin*f(maxAmplitude)));for(let i=0;i<this.steps;i++){const apply=t=>{if(this.flags&2)this.changeColor(t,i,color);if(this.flags&8)this.changeSize(t,i);if(this.flags&4)this.changeAlpha(t,i);};apply(model.getTile(x,(start+y+i)|0));if(i>0)apply(model.getTile(x,(start+y-i)|0));}}}
  changeColor(t,step,color){if(t===null)return;if(this.steps===1){t.setColor(color);return;}const color1=argb(color),color2=t.getColor();const r_step=div(((color1>>16)&255)-((color2>>16)&255),this.steps-1),g_step=div(((color1>>8)&255)-((color2>>8)&255),this.steps-1),b_step=div((color1&255)-(color2&255),this.steps-1);t.setColor(opaque((((((color1>>16)&255)-Math.imul(r_step,step))<<16)&0xff0000)|((((((color1>>8)&255)-Math.imul(g_step,step))<<8)&0xff00))|(((color1&255)-Math.imul(b_step,step))&255)));}
  percent(step){return f(this.minMultiply+f(f(step)*f(f(1-this.minMultiply)/f(this.steps-1))));}
  changeSize(t,step){if(t===null)return;const percent=this.percent(step);t.setWidthPercent(f(t.getWidthPercent()*percent));t.setHeightPercent(f(t.getHeightPercent()*percent));}
  changeAlpha(t,step){if(t===null)return;const rgb=t.getColor(),alpha=int(f(f((rgb>>24)&255)*this.percent(step)));t.setColor(((rgb&0xffffff)|((alpha<<24)&0xff000000))|0);}
}
