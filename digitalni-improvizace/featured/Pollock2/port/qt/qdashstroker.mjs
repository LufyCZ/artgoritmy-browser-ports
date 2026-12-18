import {splitCubic} from './qbezier.mjs';

const patterns=[null,null,[4,2],[1,2],[4,2,1,2],[4,2,1,2,1,2]];
export function penDashSequence(pen){
  const style=pen.flags&15;
  if(style===0||style===1)return [];
  return pen.dash?.length?pen.dash:patterns[style]??[];
}
export function dashPattern(pen){
  const pattern=penDashSequence(pen);
  return pattern.length>=2?pattern:null;
}

export function flattenDashCurve(points,threshold=.5){
  const polygon=[points[0]];
  const visit=(p,depth)=>{
    const [a,b,c,d]=p,x=d.x-a.x,y=d.y-a.y,len=Math.abs(x)+Math.abs(y);
    const error=len>1
      ?Math.abs(x*(a.y-b.y)-y*(a.x-b.x))+Math.abs(x*(a.y-c.y)-y*(a.x-c.x))
      :Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.x-c.x)+Math.abs(a.y-c.y);
    if(error<threshold*Math.max(len,1)||depth===31)polygon.push(d);
    else for(const child of splitCubic(p))visit(child,depth+1);
  };
  visit(points,0);
  return polygon;
}

const wrap=(v,p)=>((v%p)+p)%p;
const lerp=(a,b,t)=>t===0?a:t===1?b:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
function visibleRange(a,b,bounds){
  if(!bounds)return [0,1];
  let low=0,high=1;
  for(const [key,min,max] of [['x',bounds.left,bounds.right],['y',bounds.top,bounds.bottom]]){
    const d=b[key]-a[key];
    if(!d){if(a[key]<min||a[key]>max)return null;continue;}
    const t1=(min-a[key])/d,t2=(max-a[key])/d;
    low=Math.max(low,Math.min(t1,t2));high=Math.min(high,Math.max(t1,t2));
    if(low>=high)return null;
  }
  return [low,high];
}

export function dashSubpaths(points,pattern,width,offset,bounds,threshold=.5){
  const lengths=pattern.slice(0,32).map(v=>Math.max(0,v)*width);
  lengths.length&=~1;
  const period=lengths.reduce((sum,v)=>sum+v,0);
  if(!Number.isFinite(period)||period<=1e-12)return [];
  const polygon=flattenDashCurve(points,threshold),out=[];
  let phase=wrap(offset*width,period),joined=null;
  for(let i=1;i<polygon.length;i++){
    const a=polygon[i-1],b=polygon[i],length=Math.hypot(b.x-a.x,b.y-a.y);
    if(!length)continue;
    const visible=visibleRange(a,b,bounds);
    if(!visible){joined=null;phase=wrap(phase+length,period);continue;}
    const [min,max]=visible,start=min*length,stop=max*length;
    let pos=start,inDash=wrap(phase+start,period),index=0;
    while(inDash>=lengths[index]&&index<lengths.length-1)inDash-=lengths[index++];
    if(min!==0||index%2)joined=null;
    while(pos<stop){
      const size=lengths[index]-inDash,end=Math.min(pos+size,stop);
      if(end>pos&&(index&1)===0){
        const p=lerp(a,b,pos/length),q=lerp(a,b,end/length);
        if(joined)joined.push(q);else{joined=[p,q];out.push(joined);}
      }
      if(end>=pos+size){index=(index+1)%lengths.length;inDash=0;if(index&1)joined=null;}
      if(end===pos&&size>0)break;
      pos=end;
    }
    if(max!==1)joined=null;
    phase=wrap(phase+length,period);
  }
  return out;
}
