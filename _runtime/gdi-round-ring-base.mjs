import {bezierChords} from './gdi-cubic.mjs';

export const firstSweptWidth=257, lastSweptWidth=8191;
export const angleOrder=(a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]);

export function idealRoundRing(width){
  const r=width*8,k=4*(Math.sqrt(2)-1)*r/3,x=Math.ceil(k),y=Math.floor(k);
  const quadrants=[
    [r,0,r,y,x,r,0,r], [0,r,-x,r,-r,y,-r,0],
    [-r,0,-r,-y,-x,-r,0,-r], [0,-r,x,-r,r,-y,r,0],
  ];
  return quadrants
    .flatMap(curve=>bezierChords(curve.map(v=>v/16)).slice(0,-1).map(p=>p.map(v=>v*16-Math.sign(v))))
    .sort(angleOrder);
}
