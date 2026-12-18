import { RandomGeneratorInt } from './randomNumberGeneratorInt.js';
export class RandomGeneratorSpin extends RandomGeneratorInt {
  constructor(v=1,step=1,min,max){super(v,min,max);this.step=step;}
  readConfig(s,k){const min=this.min_value,max=this.max_value;super.readConfig(s,k);this.setMinValue(+(s[k+'_min']??min));this.setMaxValue(+(s[k+'_max']??max));this.step=+(s[k+'_step']??this.step);this.genIntValue(false);}
  saveConfig(s,k){super.saveConfig(s,k);s[k+'_step']=String(this.step);s[k+'_min']=String(this.min_value);s[k+'_max']=String(this.max_value);}
}
