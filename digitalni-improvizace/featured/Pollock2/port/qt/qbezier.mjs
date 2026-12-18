// Qt QBezier offset construction; used by QStroker's two sides of a cubic.
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const mul=(p,k)=>({x:p.x*k,y:p.y*k});
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const norm=p=>Math.sqrt(dot(p,p));
const fuzzy=(a,b)=>Math.abs(a-b)*1e12<=Math.min(Math.abs(a),Math.abs(b));
const equal=(a,b)=>fuzzy(a.x,b.x)&&fuzzy(a.y,b.y);
const unitNormal=(a,b)=>{const d=sub(b,a),l=norm(d);return {x:d.y/l,y:-d.x/l};};
export function splitCubic(p){
  const ab=mul(add(p[0],p[1]),.5),bc=mul(add(p[1],p[2]),.5),cd=mul(add(p[2],p[3]),.5),abc=mul(add(ab,bc),.5),bcd=mul(add(bc,cd),.5),m=mul(add(abc,bcd),.5);
  return [[p[0],ab,abc,m],[m,bcd,cd,p[3]]];
}
function pointAt(p,t){const s=1-t;return add(add(mul(p[0],s*s*s),mul(p[1],3*t*s*s)),add(mul(p[2],3*t*t*s),mul(p[3],t*t*t)));}
function goodOffset(p,q,offset,threshold){
  for(let t=.25;t<.99;t+=.25){
    const a=pointAt(p,t),b=pointAt(q,t),d=sub(a,b);
    if(Math.abs(dot(d,d)-offset*offset)>threshold*offset*offset)return false;
    // Qt 4 normalVector uses s*t here, without the derivative's factor 2.
    const s=1-t,v=add(add(mul(sub(p[1],p[0]),s*s),mul(sub(p[2],p[1]),s*t)),mul(sub(p[3],p[2]),t*t)),n={x:v.y,y:-v.x},l=Math.abs(n.x)+Math.abs(n.y);
    if(l&&Math.abs(n.x*d.y-n.y*d.x)/l>threshold*offset)return false;
  }
  return true;
}
function shift(p,offset,threshold){
  const points=[p[0]],map=[0];for(let i=1;i<4;i++){if(!equal(p[i-1],p[i]))points.push(p[i]);map.push(points.length-1);}
  if(points.length===1)return {result:'discard'};
  const xs=p.map(p=>p.x),ys=p.map(p=>p.y);
  if(points.length===4&&Math.max(...xs)-Math.min(...xs)<.1*offset&&Math.max(...ys)-Math.min(...ys)<.1*offset){
    const a=sub(p[0],p[1]),b=sub(p[2],p[3]),l=a.x*a.x+a.y*a.y*b.x*b.x+b.y*b.y,d=dot(a,b);
    if(d<0&&d*d<.8*l)return {result:'circle'};
  }
  if(!norm(sub(points[1],points[0])))return {result:'discard'};
  let normal=unitNormal(points[0],points[1]);const shifted=[add(points[0],mul(normal,offset))];
  for(let i=1;i<points.length-1;i++){
    const next=unitNormal(points[i],points[i+1]),r=1+dot(normal,next);
    shifted.push(add(points[i],Math.abs(r)<=1e-12?mul(normal,offset):mul(add(normal,next),offset/r)));normal=next;
  }
  shifted.push(add(points.at(-1),mul(normal,offset)));const curve=map.map(i=>shifted[i]);
  return {result:points.length>2&&!goodOffset(p,curve,offset,threshold)?'split':'ok',curve};
}
function addCircle(p,offset){
  const n=[sub(p[1],p[0]),null,sub(p[3],p[2])].map(v=>v?{x:v.y,y:-v.x}:null);
  if(norm(n[0])<=1e-12||norm(n[2])<=1e-12)return [];
  n[0]=mul(n[0],1/norm(n[0]));n[2]=mul(n[2],1/norm(n[2]));
  n[1]=add(sub(p[0],p[1]),sub(p[3],p[2]));n[1]=mul(n[1],-1/norm(n[1]));
  const angles=[0,1].map(i=>Math.acos(Math.max(-1,Math.min(1,dot(n[i],n[i+1]))))/Math.PI);let sign=1;
  if(angles[0]+angles[1]>1){n[1]=mul(n[1],-1);angles[0]=1-angles[0];angles[1]=1-angles[1];sign=-1;}
  const circle=[add(p[0],mul(n[0],offset)),add(mul(add(p[0],p[3]),.5),mul(n[1],offset)),add(p[3],mul(n[2],offset))];
  return [0,1].map(i=>{const k=2*.5522847498*sign*offset*angles[i];return [circle[i],add(circle[i],{x:-n[i].y*k,y:n[i].x*k}),add(circle[i+1],{x:n[i+1].y*k,y:-n[i+1].x*k}),circle[i+1]];});
}
export function shiftedCubic(points,offset,threshold=.25){
  if(points.every(p=>equal(p,points[0])))return [];
  threshold=Math.fround(threshold);
  for(;;){
    const stack=[points],out=[];let restart=false,giveUp=false;
    while(stack.length){
      if(!giveUp&&(stack.length===10||out.length===15-stack.length)){
        threshold=Math.fround(threshold*1.5);if(threshold>2)giveUp=true;else{restart=true;break;}
      }
      const p=stack.pop(),s=shift(p,offset,threshold);
      if(s.result==='ok'||giveUp&&s.result==='split')out.push(s.curve);
      else if(!giveUp&&s.result==='circle'&&15-out.length>=2)out.push(...addCircle(p,offset));
      else if(!giveUp&&s.result!=='discard'){const [a,b]=splitCubic(p);stack.push(b,a);}
    }
    if(!restart)return out;
  }
}
