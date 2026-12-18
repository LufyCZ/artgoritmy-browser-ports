import { RandomGenerator } from './randomNumberGenerator.js';
import { sample, mean } from './newran.js';
export class RandomGeneratorBool extends RandomGenerator {
  constructor(){super(1);this.bool_value=1;}
  setValue(v){this.bool_value=v?1:0;}
  getBoolValue(){return this.bool_value===1;}
  genValue(frozen){
    if(arguments.length&&(!this.random_type||frozen))return;
    this.value=sample(this.random_type,this.param1,this.param2)*this.modifier_mult+this.modifier_add;
    this.bool_value=mean(this.random_type,this.param1,this.param2)*this.modifier_mult+this.modifier_add>this.value?1:0;
  }
  readConfig(s,k){if(+(s[k+'_generator']??this.random_type)!==0)throw new Error('Access violation: RandomGeneratorBool::setRNG accesses an uninitialized value field.');super.readConfig(s,k);this.setValue(String(s[k+'_checked']||'').toLowerCase()==='yes');}
  saveConfig(s,k){super.saveConfig(s,k);delete s[k+'_value'];s[k+'_checked']=this.getBoolValue()?'yes':'no';}
}
