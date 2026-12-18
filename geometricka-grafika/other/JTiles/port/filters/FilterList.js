import {RandomColor} from './RandomColor.js';
import {RandomSize} from './RandomSize.js';
import {Gradient} from './Gradient.js';
import {LightGradient} from './LightGradient.js';
import {Sinus} from './Sinus.js';
export class FilterList {static list;static initList(){this.list=[new RandomColor(),new RandomSize(),new Gradient(),new LightGradient(),new Sinus()];}}
