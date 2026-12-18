import {angleOrder,firstSweptWidth,lastSweptWidth,idealRoundRing} from './gdi-round-ring-base.mjs';
import {roundRingCorrections} from './gdi-round-ring-data.mjs';

let data,rows;
function readVar(state){
  let value=0,place=1,b;
  do{
    b=data.charCodeAt(state.at++);
    value+=(b%128)*place;
    place*=128;
  }while(b>=128);
  return value;
}
function readSigned(state){
  const n=readVar(state);
  return n%2 ? -(n+1)/2 : n/2;
}
function init(){
  data=atob(roundRingCorrections);
  rows=new Uint32Array(lastSweptWidth-firstSweptWidth+2);
  const state={at:0};
  for(let i=0;i<rows.length-1;i++){
    rows[i]=state.at;
    const length=readVar(state);
    state.at+=length;
  }
  rows[rows.length-1]=state.at;
}

export function roundRing(width){
  const ideal=idealRoundRing(width);
  if(width<firstSweptWidth||width>lastSweptWidth)return ideal;
  if(!data)init();
  const i=width-firstSweptWidth,state={at:rows[i]},end=rows[i+1];
  if(!readVar(state))return ideal;
  const mode=data.charCodeAt(state.at++);
  if(mode===0){
    // If GDI changed its subdivision count, use the complete off-axis ring.
    const count=readVar(state),ring=ideal.filter(([x,y])=>!x||!y);
    let x=0,y=0;
    for(let j=0;j<count;j++){
      x+=readSigned(state);
      y+=readSigned(state);
      ring.push([x,y]);
    }
    return ring.sort(angleOrder);
  }
  const offAxis=ideal.filter(([x,y])=>x&&y);
  let j=-1;
  while(state.at<end){
    const packed=readVar(state),d=packed%9;
    j+=Math.floor(packed/9)+1;
    offAxis[j][0]+=Math.floor(d/3)-1;
    offAxis[j][1]+=d%3-1;
  }
  return ideal;
}
