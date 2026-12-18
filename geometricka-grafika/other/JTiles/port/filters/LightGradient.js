import {f,int} from '../Java.js';
import {Filter} from './Filter.js';
export class LightGradient extends Filter {
  constructor(){super();this.do_sat=false;this.reverse=false;this.dark=f(0);this.light=f(1);this.name='Light Gradient';this.description='Vytvoří stínovaný přechod od krajů ke středu, resp. od středu ke kraji s možností nastavení světlostí a směru stínování.';}
  filter(model){const shorterSide=Math.min(model.getCols(),model.getRows()),cycles=Math.trunc(shorterSide/2)+shorterSide%2;let xMin=0,xMax=model.getCols()-1,yMin=0,yMax=model.getRows()-1;const spectrum=f(this.light-this.dark);
    for(let i=0;i<cycles;i++){const multiply=this.reverse?f(this.dark+f(spectrum/f(i+1))):f(this.light-f(spectrum/f(i+1)));for(let x=xMin;x<=xMax;x++){this.changeAlpha(model.getTile(x,yMin),multiply);this.changeAlpha(model.getTile(x,yMax),multiply);}yMin++;yMax--;for(let y=yMin;y<=yMax;y++){this.changeAlpha(model.getTile(xMin,y),multiply);this.changeAlpha(model.getTile(xMax,y),multiply);}xMin++;xMax--;}
  }
  changeAlpha(t,multiply){const rgb=t.getColor();let alpha=(rgb>>24)&255;alpha=int(f(f(alpha)*multiply));t.setColor(((rgb&0xffffff)|((alpha<<24)&0xff000000))|0);}
}
