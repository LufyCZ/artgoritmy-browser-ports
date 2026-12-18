import {AModule} from './AModule.js';
import {ElementClear} from '../../elements/ElementClear.js';
export class ModuleClear extends AModule {
constructor(){super([["inputImage", "PICTURE"], ["color", "COLOR"]],'Clear');}
getModuleResult(v){return new ElementClear(v.color.value).getResult(v.inputImage.value);}
}
