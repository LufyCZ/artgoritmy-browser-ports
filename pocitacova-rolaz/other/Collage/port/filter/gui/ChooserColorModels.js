import {f} from '../../Java.js';

const minus=(a,b)=>f(a-b), plus=(a,b)=>f(a+b), times=(a,b)=>f(a*b), over=(a,b)=>f(a/b);
const inverse=a=>minus(1,a);
const as8=a=>Math.trunc(times(255,a));
const percent=[360,100,100,100];
export const models={
 HSV:{labels:['Hue','Saturation','Value','Transparency'],max:percent,defaults:[null,1,1]},
 HSL:{labels:['Hue','Saturation','Lightness','Transparency'],max:percent,defaults:[null,1,.5]},
 RGB:{labels:['Red','Green','Blue','Alpha'],max:[255,255,255,255],defaults:[0,0,0]},
 CMYK:{labels:['Cyan','Magenta','Yellow','Black','Alpha'],max:[255,255,255,255,255],defaults:[0,0,0]}
};

// The Java 8 chooser uses its own float models and truncates to 8 bits.
// The application's grayscale and tone curves use java.awt.Color instead.
export function fromRGBA(model,rgba){
 const [r,g,b,a]=rgba.map(v=>over(v,255));
 if(model==='RGB')return [r,g,b,a];
 const max=Math.max(r,g,b),min=Math.min(r,g,b);
 if(model==='CMYK')return [max?inverse(over(r,max)):0,max?inverse(over(g,max)):0,
   max?inverse(over(b,max)):0,inverse(max),a];
 const span=minus(max,min),sum=plus(max,min);
 let hue=0;
 if(span){
   if(max===r){
     hue=over(minus(g,b),span);
     if(hue<0)hue=plus(hue,6);
   }else if(max===g)hue=plus(2,over(minus(b,r),span));
   else hue=plus(4,over(minus(r,g),span));
   hue=over(hue,6);
 }
 if(model==='HSV')return [hue,span?over(span,max):0,max,inverse(a)];
 return [hue,span?over(span,sum>1?minus(2,sum):sum):0,over(sum,2),inverse(a)];
}
export function toRGBA(model,[x,y,z,a,k]){
 if(model==='RGB')return [x,y,z,a].map(as8);
 if(model==='CMYK')return [x,y,z].map(c=>as8(minus(minus(plus(1,times(c,a)),a),c))).concat(as8(k));
 const hue=x<1?times(x,6):0;
 let r=z,g=z,b=z;
 if(y>0){
   if(model==='HSV'){
     const sector=Math.trunc(hue),fraction=minus(hue,sector);
     const low=times(z,inverse(y)),rise=times(z,inverse(times(y,inverse(fraction)))),
       fall=times(z,inverse(times(y,fraction)));
     [r,g,b]=[[z,rise,low],[fall,z,low],[low,z,rise],[low,fall,z],[rise,low,z],[z,low,fall]][sector];
   }else{
     const q=plus(z,times(y,z>.5?inverse(z):z)),p=minus(times(2,z),q);
     const channel=t=>t<1?plus(p,times(minus(q,p),t)):t<3?q:t<4?plus(p,times(minus(q,p),minus(4,t))):p;
     r=channel(hue<4?plus(hue,2):minus(hue,4));
     g=channel(hue);
     b=channel(hue<2?plus(hue,4):minus(hue,2));
   }
 }
 return [r,g,b,inverse(a)].map(as8);
}
