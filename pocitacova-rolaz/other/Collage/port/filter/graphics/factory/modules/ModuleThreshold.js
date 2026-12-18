import {AModule} from './AModule.js';
import {ElementThreshold} from '../../elements/ElementThreshold.js';
export class ModuleThreshold extends AModule {
constructor(){super([["inputImage", "PICTURE"], ["lowImage", "PICTURE"], ["highImage", "PICTURE"], ["threshold", "INT"]],'Threshold');}
getModuleResult(v){return new ElementThreshold(v.lowImage.value,v.highImage.value,v.threshold.value).getResult(v.inputImage.value);}
}
