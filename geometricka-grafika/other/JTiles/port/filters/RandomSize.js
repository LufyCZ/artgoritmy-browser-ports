import {f,Random} from '../Java.js';
import {Filter} from './Filter.js';
export class RandomSize extends Filter {
  constructor(){super();this.size_min=f(0);this.size_max=f(300);this.rand=new Random();this.name='Random Size';this.description='Vygeneruje náhodné velikosti pro existující rastr kachlí, obsahuje možnost nastavení rozsahu velikostí';}
  filter(model){for(let y=0;y<model.getRows();y++)for(let x=0;x<model.getCols();x++){let size=this.rand.nextFloat();size=f(this.size_min+f(size*f(this.size_max-this.size_min)));const t=model.getTile(x,y);t.setWidthPercent(size);t.setHeightPercent(size);}}
}
