import {AModule} from './AModule.js';
import {ElementInversion} from '../../elements/ElementInversion.js';
export class ModuleInversion extends AModule {
constructor(){super([["inputImage", "PICTURE"]],'Inversion');}
getModuleResult(v){return new ElementInversion().getResult(v.inputImage.value);}
}
