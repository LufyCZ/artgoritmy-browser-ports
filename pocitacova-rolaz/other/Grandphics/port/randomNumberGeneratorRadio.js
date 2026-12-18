import { RandomGeneratorInt } from './randomNumberGeneratorInt.js';
export class RandomGeneratorRadio extends RandomGeneratorInt {
  constructor(items){super(0,0,items.length-1);this.items=items;}
  readConfig(s,k){const min=this.min_value,max=this.max_value;super.readConfig(s,k);this.min_value=min;this.max_value=max;this.is_min=this.is_max=true;}
  saveConfig(s,k){super.saveConfig(s,k);delete s[k+'_min'];delete s[k+'_max'];}
}
