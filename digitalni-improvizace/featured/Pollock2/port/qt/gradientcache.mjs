import {rgba} from './color.mjs';

const capacity=60;
// QHash grows from 17 to 37 to 67 buckets before the 60-table cache is full.
const bucketSizes=[17,37,67];
const rawColor=stop=>stop.colorData??stop.color.qcolor??{
  spec:1,values:[stop.color[3],...stop.color.slice(0,3),0],
};
function equalColor(left,right){
  if(left.spec!==right.spec)return false;
  const [a,r,g,b,p]=left.values,[A,R,G,B,P]=right.values;
  const hue=r===R||r%36000===R%36000;
  if(left.spec===4)return a===A&&hue&&Math.abs(b-B)<50&&(
    Math.abs(g-G)<50||b===0||B===0||b===65535||B===65535);
  return a===A&&(r===R||left.spec===2&&hue)&&g===G&&b===B&&p===P;
}
function keyFor(stops){
  let key=0;
  for(const stop of stops.slice(0,3)){
    const [r,g,b,a]=rgba(stop.color);
    key+=((a<<24)|(r<<16)|(g<<8)|b)>>>0;
  }
  return key;
}
const hashFor=key=>((key>>>0)^Math.floor(key/0x80000000))>>>0;

export class GradientCache {
  constructor(qrand){
    this.qrand=qrand;
    this.size=0;
    this.buckets=Array.from({length:bucketSizes[0]},()=>[]);
  }
  get(stops,interpolationMode,create){
    const key=keyFor(stops),hash=hashFor(key);
    const colors=stops.map(s=>({pos:s.pos,color:rawColor(s)}));
    const hit=this.buckets[hash%this.buckets.length].find(entry=>entry.key===key
      &&entry.interpolationMode===interpolationMode&&entry.colors.length===colors.length
      &&entry.colors.every((stop,i)=>stop.pos===colors[i].pos&&equalColor(stop.color,colors[i].color)));
    if(hit)return hit.table;

    if(this.size===capacity){
      let victim=this.qrand()%capacity;
      for(const bucket of this.buckets){
        if(victim<bucket.length){bucket.splice(victim,1);break;}
        victim-=bucket.length;
      }
      this.size--;
    }
    if(this.size===this.buckets.length){
      const next=bucketSizes[bucketSizes.indexOf(this.buckets.length)+1];
      const grown=Array.from({length:next},()=>[]);
      for(const bucket of this.buckets)
        for(const entry of bucket)grown[entry.hash%next].push(entry);
      this.buckets=grown;
    }
    const bucket=this.buckets[hash%this.buckets.length];
    const before=bucket.findIndex(entry=>entry.key===key);
    const table=create();
    bucket.splice(before<0?bucket.length:before,0,{
      key,hash,interpolationMode,
      colors:colors.map(({pos,color})=>({pos,color:{spec:color.spec,values:color.values.slice()}})),
      table,
    });
    this.size++;
    return table;
  }
}
