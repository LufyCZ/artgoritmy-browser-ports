import { roundInt } from './functions.js';
import { sample } from './newran.js';
export class RandomGenerator {
  constructor(v=1,min,max) {
    this.random_type=0;this.param1=this.value=v;this.param2=1;this.modifier_add=0;this.modifier_mult=1;
    this.is_min=min!==undefined;this.is_max=max!==undefined;this.min_value=min;this.max_value=max;this.is_disabled=false;
  }
  getValue(){return this.value;}
  setValue(v){this.value=v;}
  getRNG(){return this.random_type;}
  setMinValue(v){this.is_min=true;if(this.is_max&&v>this.max_value)v=this.max_value;this.min_value=v;if(this.value<v)this.setValue(v);}
  setMaxValue(v){this.is_max=true;if(this.is_min&&v<this.min_value)v=this.min_value;this.max_value=v;if(this.value>v)this.setValue(v);}
  enable(){this.is_disabled=false;}
  disable(){this.is_disabled=true;}
  genValue(frozen) {
    if(arguments.length && (!this.random_type || frozen))return;
    this.value=sample(this.random_type,this.param1,this.param2)*this.modifier_mult+this.modifier_add;
    if(this.is_min&&this.value<this.min_value)this.value=this.min_value;
    if(this.is_max&&this.value>this.max_value)this.value=this.max_value;
  }
  readConfig(s,key) {
    const get=(suffix,fallback)=>s[key+'_'+suffix]??fallback;
    this.random_type=+get('generator',this.random_type);this.setValue(+get('value',this.value));
    this.param1=+get('generator_param1',this.param1);this.param2=+get('generator_param2',this.param2);
    this.modifier_add=+get('add',this.modifier_add);this.modifier_mult=+get('mult',this.modifier_mult);
    if(key+'_min' in s)this.setMinValue(+s[key+'_min']);else this.is_min=false;
    if(key+'_max' in s)this.setMaxValue(+s[key+'_max']);else this.is_min=false;
    // The original clears is_min (not is_max) when _max is absent.
    this.enable();
  }
  saveConfig(s,key) {
    for(const [k,v] of Object.entries({generator:this.random_type,value:this.value,generator_param1:this.param1,generator_param2:this.param2,add:this.modifier_add,mult:this.modifier_mult}))s[key+'_'+k]=String(v);
    if(this.is_min)s[key+'_min']=String(this.min_value);
    if(this.is_max)s[key+'_max']=String(this.max_value);
  }
  configureValue() {this.genValue();}
}
