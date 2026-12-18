import {tables} from './colormap-data.js';
export const cols=['RdYlGn','RdYlBu_r','afmhot','jet_r','Pastel2','PuBu_r','rainbow','YlGnBu','YlGn_r','seismic','ocean','Paired','flag','bone','bone_r','Accent'];
const clamp=n=>Math.max(0,Math.min(1,n));
function segment(points,x) {
  if(x===0)return points[0][2];if(x===1)return points.at(-1)[1];
  // matplotlib scales both the knots and sample coordinates by N-1.
  const scaled=x*255;
  let i=1;while(i<points.length-1&&scaled>points[i][0]*255)i++;
  const a=points[i-1],b=points[i];
  return (scaled-a[0]*255)/(b[0]*255-a[0]*255)*(b[1]-a[2])+a[2];
}
function rgb(name,x) {
  if(tables[name])return ['red','green','blue'].map(c=>segment(tables[name][c],x));
  if(name==='afmhot')return [2*x,2*x-0.5,2*x-1];
  if(name==='rainbow')return [Math.abs(2*x-0.5),Math.sin(x*Math.PI),Math.cos(x*Math.PI/2)];
  if(name==='ocean')return [3*x-2,Math.abs(3*x-1)/2,x];
  if(name==='flag')return [0.75*Math.sin((31.5*x+0.25)*Math.PI)+0.5,Math.sin(31.5*x*Math.PI),0.75*Math.sin((31.5*x-0.25)*Math.PI)+0.5];
  if(name==='seismic')return ['red','green','blue'].map((_,c)=>segment([[0,[0,0,0.3][c],[0,0,0.3][c]],[0.25,[0,0,1][c],[0,0,1][c]],[0.5,1,1],[0.75,[1,0,0][c],[1,0,0][c]],[1,[0.5,0,0][c],[0.5,0,0][c]]],x));
  throw Error(`Unknown colormap ${name}`);
}
const cache=new Map();
export function lut(name,mode=false) {
  // Image Colormap.__call__(bytes=True) truncates. Vector path colors stay
  // floating-point through Matplotlib until AGG rgba8 rounds the channels.
  const key=mode==='float'?name+" (float)":mode?name+" (path)":name;
  if(cache.has(key))return cache.get(key);
  const reversed=name.endsWith('_r'),base=reversed?name.slice(0,-2):name;
  const reverseTable=reversed&&tables[base]?Object.fromEntries(['red','green','blue'].map(c=>[c,[...tables[base][c]].reverse().map(p=>[1-p[0],p[2],p[1]])])):null;
  const floats=mode==='float',data=floats?new Float64Array(256*4):new Uint8Array(256*4);
  for(let i=0;i<256;i++) {
    const x=i*(1/255);
    const values=reverseTable?['red','green','blue'].map(c=>segment(reverseTable[c],x)):rgb(base,reversed?1-x:x);
    for(let c=0;c<3;c++)data[i*4+c]=floats?clamp(values[c]):(mode?Math.round:Math.trunc)(clamp(values[c])*255);
    data[i*4+3]=floats?1:255;
  }
  cache.set(key,data);return data;
}
export function limits(data) {
  let min=Infinity,max=-Infinity;
  for(const v of data)if(Number.isFinite(v)){if(v<min)min=v;if(v>max)max=v;}
  return min===Infinity?[0,0]:[min,max];
}
export function colorIndex(v,min,max) {
  if(!Number.isFinite(v))return -1;
  if(max===min)return 0;
  return Math.max(0,Math.min(255,Math.trunc(((v-min)/(max-min))*256)));
}
export function rgba(data,name,vmin,vmax) {
  if(vmin===undefined)[vmin,vmax]=limits(data);
  const table=lut(name),out=new Uint8Array(data.length*4);
  for(let i=0;i<data.length;i++) {const j=colorIndex(data[i],vmin,vmax);if(j>=0)out.set(table.subarray(j*4,j*4+4),i*4);}
  return out;
}
