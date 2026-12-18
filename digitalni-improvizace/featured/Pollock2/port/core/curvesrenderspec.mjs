import {solid} from '../qt/color.mjs';
export class RandomRange {constructor(min=0,max=0){this.min=min;this.max=max;}setValue(v){this.min=this.max=v;}}
export class RandomPoint {constructor(){this.x=new RandomRange();this.y=new RandomRange();}}
export class CurvesRenderSpec {constructor(){this.brush=solid([0,0,0,65535]);this.layer=null;this.width=new RandomRange();this.count=new RandomRange();this.points=Array.from({length:4},()=>new RandomPoint());}}
