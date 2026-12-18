import {AModule} from './AModule.js';
import {ElementBlur} from '../../elements/ElementBlur.js';
export class ModuleBlur extends AModule {
constructor(){super([["inputImage", "PICTURE"], ["radius", "INT"]],'Blur');}
getModuleResult(v){return new ElementBlur(v.radius.value).getResult(v.inputImage.value);}
}
