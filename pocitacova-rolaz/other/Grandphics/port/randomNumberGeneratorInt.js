import { RandomGenerator } from './randomNumberGenerator.js';
import { roundInt } from './functions.js';
export class RandomGeneratorInt extends RandomGenerator {
  constructor(v=1,min,max){super(v,min,max);this.int_value=v;this.round_type=0;}
  getIntValue(){return this.int_value;}
  setValue(v){this.value=this.int_value=v;}
  genIntValue(frozen) {
    if(arguments.length&&(!this.random_type||frozen))return;
    this.genValue();this.value=this.int_value=roundInt(this.value,this.round_type);
  }
  configureValue(){this.genIntValue();}
}
