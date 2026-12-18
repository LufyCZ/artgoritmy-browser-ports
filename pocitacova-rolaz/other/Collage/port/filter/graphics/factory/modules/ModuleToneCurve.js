import {AModule} from './AModule.js';
import {ElementToneCurve} from '../../elements/ElementToneCurve.js';
export class ModuleToneCurve extends AModule {
constructor(){super([["inputImage", "PICTURE"], ["curve", "INT_ARRAY"]],'Tone curve');}
getModuleResult(v){return new ElementToneCurve(v.curve.value).getResult(v.inputImage.value);}
}
