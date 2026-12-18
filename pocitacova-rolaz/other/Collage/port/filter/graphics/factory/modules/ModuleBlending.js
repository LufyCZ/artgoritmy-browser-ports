import {AModule} from './AModule.js';
import {ElementBlending} from '../../elements/ElementBlending.js';
export class ModuleBlending extends AModule {
constructor(){super([["inputImage1", "PICTURE"], ["inputImage2", "PICTURE"], ["weight2", "FLOAT"]],'Blending');}
getModuleResult(v){return new ElementBlending(v.inputImage2.value,v.weight2.value).getResult(v.inputImage1.value);}
}
