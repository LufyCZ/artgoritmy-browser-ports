import {shiftedCubic} from './qbezier.mjs';
const equal=(a,b)=>a.x===b.x&&a.y===b.y;
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const delta=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
const unit=(a,b)=>{const d=delta(a,b),l=Math.sqrt(d.x*d.x+d.y*d.y);return l?{x:d.x/l,y:d.y/l}:{x:0,y:0};};
const mul=(v,k)=>({x:v.x*k,y:v.y*k});
function tangent(p){const q=p.slice(1).find(q=>!equal(q,p[0]));return q?[p[0],q]:[p[0],p[0]];}
const cross=(a,b)=>a.x*b.y-a.y*b.x;
// QStroker::joinPoints and the quarter-circle arc construction.
// https://codebrowser.dev/qt5/qtbase/src/gui/painting/qstroker.cpp.html
const kappa=.5522847498;
const norm=v=>Math.hypot(v.x,v.y);
const angle=v=>(Math.atan2(-v.y,v.x)*180/Math.PI+360)%360;
const near=(a,b)=>Math.abs(a-b)<=1e-12*Math.min(Math.abs(a),Math.abs(b));
function arcParameter(degrees){
  if(degrees<1e-12)return 0;
  if(90-degrees<1e-12)return 1;
  const radians=degrees*Math.PI/180,k=kappa;
  const a=2-3*k,b=3*(k-1),c=3*k;
  let x=degrees/90;
  for(let i=0;i<2;i++)x-=(1+(a*x+b)*x*x-Math.cos(radians))/((3*a*x+2*b)*x);
  let y=x;
  for(let i=0;i<2;i++)y-=(((-a*y-2*b-3)*y+c)*y-Math.sin(radians))/((-3*a*y-4*b-6)*y+c);
  return (x+y)/2;
}
function subdivide(points,t){
  const mix=(a,b)=>add(a,mul(delta(a,b),t));
  const [a,b,c,d]=points,ab=mix(a,b),bc=mix(b,c),cd=mix(c,d),abc=mix(ab,bc),bcd=mix(bc,cd),m=mix(abc,bcd);
  return [[a,ab,abc,m],[m,bcd,cd,d]];
}
function clockwiseArc(center,radius,start,sweep,emit){
  if(sweep<1e-12)return;
  const end=start-sweep;
  for(let q=Math.ceil(start/90)-1;q>=Math.floor(end/90);q--){
    const high=(q+1)*90,low=q*90;
    const t0=arcParameter(high-Math.min(start,high)),t1=arcParameter(high-Math.max(end,low));
    if(t0>=t1)continue;
    const axes=[{x:1,y:0},{x:0,y:-1},{x:-1,y:0},{x:0,y:1}];
    const a=mul(axes[((q+1)%4+4)%4],radius),b=mul(axes[(q%4+4)%4],radius);
    let curve=[a,add(a,mul(b,kappa)),add(b,mul(a,kappa)),b].map(p=>add(center,p));
    if(t1<1)curve=subdivide(curve,t1)[0];
    if(t0>0)curve=subdivide(curve,t0/t1)[1];
    emit(...curve.slice(1));
  }
}
// Join the offset edges, not the original path tangents. In particular a
// shifted closed cubic can reverse the direction of its last control edge.
function corner(center,last,next,previousStart,nextEnd,width,style,miterLimit,line,cubic){
  if(near(last.x,next.x)&&near(last.y,next.y))return;
  const prev=delta(previousStart,last),following=delta(next,nextEnd),gap=delta(last,next);
  const det=cross(prev,following),s=cross(gap,following)/det,t=cross(gap,prev)/det;
  // Intersection must lie on both finite offset edges.
  const bounded=-1<=s&&s<=0&&0<=t&&t<=1;
  const turn=(angle(prev)-angle(gap)+360)%360;
  const inside=bounded||(turn>(style===0x80?90.01:90)&&!near(turn,90));
  if(inside&&(style!==0x80||norm(following)>width/2)){
    line(center);
  }else if(style===0x80){
    // Keep Qt's absolute difference, including sweeps across the angle origin.
    const from=angle(prev),to=angle(following);
    clockwiseArc(center,width/2,from+90,Math.abs(to-from),cubic);
  }else if(style===0||style===0x100){
    const intersect=add(last,mul(prev,s));
    const limit=width*miterLimit*(style===0x100?.5:1);
    const origin=style===0x100?center:last;
    if(det!==0&&norm(delta(origin,intersect))<=limit){
      line(intersect);
    }else if(style===0){
      line(add(last,mul(unit(previousStart,last),limit)));
      line(add(next,mul(unit(next,nextEnd),-limit)));
    }
  }
  line(next);
}
// Pollock's path is one cubic, usually with QPen's SquareCap and BevelJoin.
export function strokeCubic(points,width,cap=0x10,threshold=null,joinStyle=0x40,miterLimit=2){
  const half=width/2,forward=shiftedCubic(points,half,threshold??.25),backward=shiftedCubic(points.slice().reverse(),half,threshold??.25);
  if(!forward.length||!backward.length)return [];
  const contours=[[]];let segments=contours[0],last=null;
  const line=p=>{if(last&&!equal(last,p))segments.push([last,p]);last=p;};
  const cubic=p=>{segments.push([last??p[0],...p.slice(1)]);last=p[3];};
  const join=(next,original,mode)=>{
    const previous=segments.at(-1),prevUnit=unit(previous.at(-2),last),nextUnit=unit(...tangent(original)),half=width/2;
    if(mode===0x10){line(add(last,mul(prevUnit,half)));line(add(next,mul(nextUnit,-half)));line(next);}
    else if(mode===0x20){
      const k=.5522847498,center=original[0],normal=delta(center,last),mid=add(center,mul(prevUnit,half));
      cubic([last,add(last,mul(prevUnit,k*half)),add(mid,mul(normal,k)),mid]);
      cubic([mid,add(mid,mul(normal,-k)),add(next,mul(nextUnit,-k*half)),next]);
    }else line(next);
  };
  const closed=equal(points[0],points[3]);
  last=forward[0][0];for(const p of forward)cubic(p);
  const seam=(side,original)=>{const start=side[0][0],u=delta(...tangent(original));corner(original[0],last,start,segments.at(-1).at(-2),add(start,u),width,joinStyle,miterLimit,line,(a,b,c)=>cubic([last,a,b,c]));};
  if(closed){seam(forward,points);segments=[];contours.push(segments);last=backward[0][0];}
  else join(backward[0][0],points.slice().reverse(),cap);
  for(const p of backward)cubic(p);
  if(closed)seam(backward,points.slice().reverse());else join(forward[0][0],points,cap);
  return contours;
}
export function controlPointRect(points){
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);
  return {x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y};
}

// Trace the forward and backward offset lines as a single outline, as
// QStroker does. Independent rectangles introduce internal scanline edges.
export function strokePolyline(points,width,cap,join,miterLimit){
  const half=width/2,contours=[[]],closed=equal(points[0],points.at(-1)),k=.5522847498;
  let segments=contours[0],last=null,prevDirection=null,prevStart=null;
  const line=p=>{if(last&&!equal(last,p))segments.push([last,p]);last=p;};
  const cubic=(c1,c2,p)=>{segments.push([last,c1,c2,p]);last=p;};
  const joinAt=(point,next,finish)=>corner(point,last,next,prevStart,finish,width,join,miterLimit,line,cubic);
  const end=(center,next,right)=>{
    const v=mul(prevDirection,half),w=mul(right,half);
    if(cap===0x10){line(add(last,v));line(add(next,mul(w,-1)));}
    else if(cap===0x20){
      const midpoint=add(center,v),n=delta(center,last);
      cubic(add(last,mul(v,k)),add(midpoint,mul(n,k)),midpoint);
      cubic(add(midpoint,mul(n,-k)),add(next,mul(w,-k)),next);
    }
    line(next);
  };
  const trace=(side,capFirst)=>{
    let first=null;
    for(let i=1;i<side.length;i++){
      const a=side[i-1],b=side[i],u=unit(a,b);
      if(equal(a,b))continue;
      const n={x:u.y*half,y:-u.x*half},start=add(a,n),finish=add(b,n);
      if(!first){
        first={start,u,finish};
        if(capFirst)end(a,start,u);else line(start);
      }else joinAt(a,start,finish);
      line(finish);
      prevDirection=u;prevStart=start;
    }
    if(closed&&first)joinAt(side[0],first.start,first.finish);
    return first;
  };
  const start=trace(points,false);
  if(!start)return [];
  if(closed){contours.push(segments=[]);last=null;}
  trace(points.slice().reverse(),!closed);
  if(!closed)end(points[0],start.start,start.u);
  return contours;
}
