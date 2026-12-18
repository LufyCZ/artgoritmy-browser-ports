import {CollageCreator} from './function_collager.js';
import {create_grammar_from_config} from './function_generator.js';
import {trigFloat32} from './numpy-trig.js';
export function main() {
    const config = {minIters: 7, maxIters: 12, binary: ['mod'], unary: ['sin', 'cos'], constants: true, oscillations: 30};
    const float32Trig = new URLSearchParams(location.search).get('numpy-trig') === 'fma' ? trigFloat32 : undefined;
    return new CollageCreator(create_grammar_from_config(config), config, float32Trig);
}
export const window_instance = main();
