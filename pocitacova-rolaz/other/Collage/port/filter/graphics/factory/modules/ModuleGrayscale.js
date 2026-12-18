import {AModule} from './AModule.js';
import {ElementGrayscale} from '../../elements/ElementGrayscale.js';
export class ModuleGrayscale extends AModule {
constructor(){super([["inputImage", "PICTURE"]],'Grayscale');}
getModuleResult(v){return new ElementGrayscale().getResult(v.inputImage.value);}
}
