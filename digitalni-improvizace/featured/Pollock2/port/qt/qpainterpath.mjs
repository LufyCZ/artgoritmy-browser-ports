// Qt 4.8 qpainterpath.cpp: winding tests and rectangle crossing thresholds.
import {splitCubic} from './qbezier.mjs';
import {controlPointRect} from './qstroker.mjs';
const equal=(a,b)=>a.x===b.x&&a.y===b.y;
const contains=(r,p)=>p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height;
export function pathContains(contours,pt){
  let winding=0;
  const line=(a,b)=>{
    if(Math.abs(a.y-b.y)*1e12<=Math.min(Math.abs(a.y),Math.abs(b.y)))return;
    let dir=1;if(b.y<a.y){[a,b]=[b,a];dir=-1;}
    if(pt.y>=a.y&&pt.y<b.y&&a.x+(b.x-a.x)/(b.y-a.y)*(pt.y-a.y)<=pt.x)winding+=dir;
  };
  const curve=(p,depth=0)=>{
    const b=controlPointRect(p);if(pt.y<b.y||pt.y>=b.y+b.height)return;
    if(depth===32||b.width<.001&&b.height<.001){if(p[0].x<=pt.x)winding+=p[3].y>p[0].y?1:-1;return;}
    for(const half of splitCubic(p))curve(half,depth+1);
  };
  for(const c of contours){for(const p of c)if(p.length===4)curve(p);else line(...p);if(c.length&&!equal(c.at(-1).at(-1),c[0][0]))line(c.at(-1).at(-1),c[0][0]);}
  return winding!==0;
}
function lineCrosses(a,b,r){
  const left=r.x,right=r.x+r.width,top=r.y,bottom=r.y+r.height;
  let x1=a.x,y1=a.y,x2=b.x,y2=b.y;
  const code=(x,y)=>(x<left?1:0)|(x>right?2:0)|(y<top?4:0)|(y>bottom?8:0);
  let p1=code(x1,y1),p2=code(x2,y2);if(p1&p2)return false;if(!(p1|p2))return false;
  const dx=x2-x1,dy=y2-y1;
  if(x1<left){y1+=dy/dx*(left-x1);x1=left;}else if(x1>right){y1-=dy/dx*(x1-right);x1=right;}
  if(x2<left){y2+=dy/dx*(left-x2);x2=left;}else if(x2>right){y2-=dy/dx*(x2-right);x2=right;}
  if((code(x1,y1)&code(x2,y2))&12)return false;
  if(y1<top){x1+=dx/dy*(top-y1);y1=top;}else if(y1>bottom){x1-=dx/dy*(y1-bottom);y1=bottom;}
  if(y2<top){x2+=dx/dy*(top-y2);y2=top;}else if(y2>bottom){x2-=dx/dy*(y2-bottom);y2=bottom;}
  return !(code(x1,y1)&code(x2,y2)&3);
}
function curveCrosses(p,edge,low,high,vertical,depth=0){
  const b=controlPointRect(p),a=vertical?b.x:b.y,z=vertical?b.y:b.x,w=vertical?b.width:b.height,h=vertical?b.height:b.width;
  if(edge<a||edge>=a+w||z+h<low||z>=high)return false;
  if(depth===32||b.width<.01&&b.height<.01)return true;
  return splitCubic(p).some(p=>curveCrosses(p,edge,low,high,vertical,depth+1));
}
export function pathIntersects(contours,rect){
  const all=contours.flat(2);if(!all.length)return false;
  const b=controlPointRect(all),right=rect.x+rect.width,bottom=rect.y+rect.height;
  if(Math.max(rect.x,b.x)>Math.min(right,b.x+b.width)||Math.max(rect.y,b.y)>Math.min(bottom,b.y+b.height))return false;
  for(const c of contours){
    for(const p of c){
      if(p.length===4){if(curveCrosses(p,rect.y,rect.x,right,false)||curveCrosses(p,bottom,rect.x,right,false)||curveCrosses(p,rect.x,rect.y,bottom,true)||curveCrosses(p,right,rect.y,bottom,true))return true;}
      else if(lineCrosses(...p,rect))return true;
    }
    if(c.length&&!equal(c.at(-1).at(-1),c[0][0])&&lineCrosses(c.at(-1).at(-1),c[0][0],rect))return true;
  }
  if(pathContains(contours,{x:rect.x+rect.width/2,y:rect.y+rect.height/2}))return true;
  return contours.some(c=>c.length&&contains(rect,c[0][0]));
}
