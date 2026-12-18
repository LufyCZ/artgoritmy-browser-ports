import {div,fromNumber,extended,integer,mul,add,toNumber,quotient} from './numeric.mjs';
import {percent} from './generators.mjs';
const ratio=(a,b)=>toNumber(quotient(extended(a),extended(b)));
const decrement=(a,b)=>{const q=quotient(extended(a),extended(b));return toNumber(add(extended(1),{n:-q.n,e:q.e}));};
// 00448b6c–00448dd4. Coordinates are one-based within the clipped destination block.
export function combineFactor(id,x,y,p,source){
  switch(id){
    case 410:return percent(p&255);
    case 420:return Math.min(1,ratio(x,p));
    case 430:return Math.min(1,ratio(y,p));
    case 440:return Math.max(0,decrement(x,p));
    case 450:return Math.max(0,decrement(y,p));
    case 520:return (div(x,p)+div(y,p))&1;
    case 530:{const dx=x-div(source.width,2),dy=y-div(source.height,2);return Math.min(1,ratio((Math.imul(dx,dx)+Math.imul(dy,dy))|0,Math.imul(p,p)));}
    case 540:div(y,p);return y%p<(p>>>1)?0:1;
    case 550:div(x,p);return x%p<(p>>>1)?0:1;
    default:throw Error('Unknown combine operation');
  }
}
export function blendChannel(target,source,factor,constant=false){
  const f=fromNumber(factor),difference=add(extended(1),{n:-f.n,e:f.e}),inv=constant?fromNumber(toNumber(difference)):difference;
  const v=integer(add(mul(extended(target),f),mul(extended(source),inv)));
  if(v<0||v>255)throw Error('Range check error');return v;
}
// 0044b880 / 0044b9c0; clipped blends read the TOP source rows (Paste reads the bottom).
export function combine(target,source,x,y,id,p,mask=null){
  if(!source)throw Error('Access violation');x&=65535;y&=65535;
  if(id===300){target.paste(source,x,y);return target;}
  const w=Math.min(source.width,target.width-x),h=Math.min(source.height,target.height-y);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const q=(source.height-h+j)*source.stride+i*3,d=(target.height-y-h+j)*target.stride+(x+i)*3;
    const f=mask?mask(j*w+i):combineFactor(id,i+1,j+1,p,source);
    for(let c=0;c<3;c++)target.write(d+c,blendChannel(target.read(d+c),source.read(q+c),f,id===410));
  }
  return target;
}
// 0044bdc0: the mask is three independent BGR weights, not a grayscale alpha mask.
export function combineMasked(target,source,mask,x,y){
  x&=65535;y&=65535;const w=Math.min(source.width,target.width-x,mask.width),h=Math.min(source.height,target.height-y,mask.height);
  const unit=extended(9259542123273814145n,-71);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)for(let c=0;c<3;c++){
    const d=(target.height-y-h+j)*target.stride+(x+i)*3+c,q=(source.height-h+j)*source.stride+i*3+c;
    target.write(d,blendChannel(target.read(d),source.read(q),toNumber(mul(extended(mask.get(i,j,c)),unit))));
  }return target;
}
