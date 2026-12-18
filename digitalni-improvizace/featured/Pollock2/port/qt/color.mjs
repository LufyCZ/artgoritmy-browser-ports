import {qRound,clamp} from '../core/utils.mjs';
// The shipped Qt 4.8.1 QColor takes the high byte of each stored channel.
const channelByte = n => n >>> 8;
export const fromRgbF = (r,g,b,a=1) => [r,g,b,a].map(v=>qRound(clamp(v,0,1)*65535));
export function fromHsvF(h,s,v,a=1) {
  const h16=h===-1?65535:qRound(h*36000), s16=qRound(s*65535), v16=qRound(v*65535),a16=qRound(a*65535);
  let result;
  if (!s16 || h16===65535) result=[v16,v16,v16,a16];
  else {
    const hue=(h16===36000?0:h16)/6000, i=Math.trunc(hue), f=hue-i, sat=s16/65535,val=v16/65535;
    const p=val*(1-sat),q=val*(1-sat*f),t=val*(1-sat*(1-f));
    result=fromRgbF(...[[val,t,p],[q,val,p],[p,val,t],[p,q,val],[t,p,val],[val,p,q]][i],a);
  }
  result.qcolor={spec:2,values:[a16,h16,s16,v16,0]};
  return result;
}
export function toHsvF(c) {
  if(c.qcolor?.spec===2){const [a,h,s,v]=c.qcolor.values;return [h===65535?-1:h/36000,s/65535,v/65535,a/65535];}
  const [r,g,b]=c.slice(0,3).map(n=>n/65535), max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min;
  let h=-1;
  if(d) { h=max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d; h*=60; if(h<0)h+=360; h=qRound(h*100)/36000; }
  return [h,max?qRound(d/max*65535)/65535:0,max,c[3]/65535];
}
export const rgba = c => c.map(channelByte);
export const name = c => '#'+c.slice(0,3).map(channelByte).map(n=>n.toString(16).padStart(2,'0')).join('');
export const css = c => {const [r,g,b,a]=rgba(c);return `rgba(${r},${g},${b},${a/255})`;};
export let colorNames = {};
export function setColorNames(names) {colorNames=names;}
export function parseColor(text) {
  text=text.trim().toLowerCase();
  if(text==='transparent') return [0,0,0,0];
  // QColor accepts spaces between words in named colors, unlike hex syntax.
  const named=text.replaceAll(' ','');
  if(Object.hasOwn(colorNames,named))text=colorNames[named];
  let m;
  if((m=/^#([\da-f]{3})$/.exec(text))) return [...m[1]].map(n=>parseInt(n,16)*4369).concat(65535);
  if((m=/^#([\da-f]{6})$/.exec(text)))return [0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)*257).concat(65535);
  if((m=/^#([\da-f]{9}|[\da-f]{12})$/.exec(text))) {
    // Qt 4 takes the high byte of each RGB component before storing QColor.
    const n=m[1].length/3;
    return [0,n,2*n].map(i=>parseInt(m[1].slice(i,i+2),16)*257).concat(65535);
  }
  return Object.assign([0,0,0,65535],{qcolor:{spec:0,values:[65535,0,0,0,0]}});
}
export const solid = c => ({style:1,color:c,transform:[1,0,0,0,1,0,0,0,1]});
