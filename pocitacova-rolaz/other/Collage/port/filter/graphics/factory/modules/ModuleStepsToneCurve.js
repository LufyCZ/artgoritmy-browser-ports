import {AModule} from './AModule.js';
import {f,jint} from '../../../../Java.js';
export class ModuleStepsToneCurve extends AModule {
 constructor(){super([['steps','INT']],'Steps (tone curve generator)','INT_ARRAY');}
 getModuleResult(v){const steps=v.steps.value;if(steps<0)throw Error('java.lang.NegativeArraySizeException');return Array.from({length:steps},(_,i)=>jint(Math.min(f(f(255/(steps-1))*i),255)));}
}
