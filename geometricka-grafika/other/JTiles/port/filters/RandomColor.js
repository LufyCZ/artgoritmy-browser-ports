import {f,Random,HSBtoRGB} from '../Java.js';
import {Filter} from './Filter.js';
export class RandomColor extends Filter {
  constructor(){super();this.hue_only=false;this.hue=f(0);this.bri_min=f(0);this.bri_max=f(1);this.rand=new Random();this.name='Random Color';this.description='Vygeneruje náhodné barvy pro existující rastr kachlí, obsahuje možnost nastavení pouze jednoho odstínu a také rozsahu světlosti.';}
  filter(model){for(let y=0;y<model.getRows();y++)for(let x=0;x<model.getCols();x++){let bri=this.rand.nextFloat();bri=f(this.bri_min+f(bri*f(this.bri_max-this.bri_min)));const clr=HSBtoRGB(this.getNextHue(),f(f(0.6)+f(f(0.4)*this.rand.nextFloat())),bri);model.getTile(x,y).setColor(clr);}}
  getNextHue(){return this.hue_only?this.hue:this.rand.nextFloat();}
}
