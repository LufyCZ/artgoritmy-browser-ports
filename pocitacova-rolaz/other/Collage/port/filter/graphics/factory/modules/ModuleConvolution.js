import {AModule} from './AModule.js';
import {ElementConvolution} from '../../elements/ElementConvolution.js';
export class ModuleConvolution extends AModule {
constructor(){super([["inputImage", "PICTURE"], ["kernel", "CONV_KERNEL"]],'Convolution');}
getModuleResult(v){return new ElementConvolution(v.kernel.value).getResult(v.inputImage.value);}
}
