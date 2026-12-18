import {extended,fromNumber,mul,add,toNumber,integer,quotient} from './numeric.mjs';
import {percent} from './generators.mjs';
import {EfxImage} from './image.mjs';
const negative=a=>({n:-a.n,e:a.e}),sub=(a,b)=>add(a,negative(b));
const unit=extended(9259542123273814145n,-71); // 0044d75c: 1/255.
// 0044d550 / 0044d77c: V,S,H; COLORREF's low byte is the first channel.
export function colorToHSV(b,g,r){
  const [x,y,z]=[b,g,r].map(v=>toNumber(mul(extended(v),unit)));
  const v=Math.max(x,y,z),delta=toNumber(sub(fromNumber(v),fromNumber(Math.min(x,y,z)))),s=v===0?0:toNumber(quotient(fromNumber(delta),fromNumber(v)));let h=-1;
  if(s!==0){const relative=c=>toNumber(quotient(sub(fromNumber(v),fromNumber(c)),fromNumber(delta)));const a=relative(x),c=relative(y),d=relative(z);
    h=toNumber(x===v?sub(fromNumber(d),fromNumber(c)):y===v?sub(add(fromNumber(a),extended(2)),fromNumber(d)):sub(add(fromNumber(c),extended(4)),fromNumber(a)));h=toNumber(mul(fromNumber(h),extended(60)));if(h<0)h+=360;
  }return [v,s,h];
}
export function hsvToColor([v,s,h]){
  let channels=[v,v,v];
  if(h!==-1&&s!==0){if(h===360)h=0;h=toNumber(mul(fromNumber(h),extended(9838263505978427529n,-69)));
    const sector=Math.max(0,Math.trunc(h)),f=fromNumber(h-sector),vs=fromNumber(v),ss=fromNumber(s),one=extended(1);
    const p=toNumber(mul(sub(one,ss),vs)),q=toNumber(mul(sub(one,mul(ss,f)),vs)),t=toNumber(mul(sub(one,mul(sub(one,f),ss)),vs));
    channels=sector===1?[q,v,p]:sector===2?[p,v,t]:sector===3?[p,q,v]:sector===4?[t,p,v]:sector===5?[v,p,q]:[v,t,p];
  }
  return channels.map(c=>{const n=integer(mul(fromNumber(c),extended(255)));if(n<0)throw Error('Range check error');return Math.min(255,n);});
}
// 0044da98: row buffers rotate before computing, output begins at column TWO.
export function sharpen(img,level){
  const w=img.width,h=img.height,f=percent(level&255),coefficient=toNumber(mul(fromNumber(f),extended(16397105843297379214n,-67))),denominator=1-f;
  const row=(y,shift)=>Array.from({length:w},(_,x)=>colorToHSV(...[0,1,2].map(c=>img.read(y*img.stride+(x+shift)*3+c))));
  let prev=Array.from({length:w},()=>[0,0,0]),current=row(0,0),next=row(1,0);
  for(let y=2;y<h;y++){
    [prev,current,next]=[current,next,prev];next=row(y,1);
    for(let x=0;x<w-2;x++){
      const sum=[prev[x][0],prev[x+1][0],prev[x+2][0],current[x][0],current[x+1][0],current[x+2][0],next[x][0],next[x+1][0],next[x+2][0]].map(fromNumber).reduce(add);
      if(denominator===0)throw Error('Floating point division by zero');
      const value=Math.max(0,Math.min(1,toNumber(quotient(sub(fromNumber(current[x+1][0]),mul(fromNumber(coefficient),sum)),fromNumber(denominator)))));
      const color=hsvToColor([value,current[x+1][1],current[x+1][2]]);
      for(let c=0;c<3;c++)img.write((y-1)*img.stride+(x+2)*3+c,color[c]);
    }
  }return img;
}
// 0044c38c: native displacement pointer remains one past the allocation on every row.
export function shear(img,rng){
  rng.Randomize();const xs=new Int32Array(img.width);let displacement=0;
  for(let x=0;x<img.width;x++){displacement+=rng.Random(256)<128?-1:1;xs[x]=displacement;}
  const out=new EfxImage(img.width,img.height);
  // shortcut: unknown native heap DWORD is zero here, replace only with recovered heap semantics.
  for(let y=0;y<img.height;y++){
    const dx=rng.Random(256)<128?-1:1;
    for(let x=0;x<img.width;x++){const sx=x+dx,sy=y+xs[x];if(sx>=0&&sx<img.width&&sy>=0&&sy<img.height)out.copyPixel(img,sy*img.stride+sx*3,y*out.stride+x*3);}
  }return out;
}
