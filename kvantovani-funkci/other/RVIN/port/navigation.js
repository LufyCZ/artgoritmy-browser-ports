// Display-space gestures of the archived Matplotlib 1.3.1 WXAgg toolbar.
// Coordinates here are in canvas pixels (y points downward).
export const initialView=()=>({x:0,y:0,scaleX:1,scaleY:1});
const clamp=n=>Math.min(1,Math.max(0,n));
export const within=(p,b)=>p.x>=b.left&&p.x<=b.left+b.width&&p.y>=b.top&&p.y<=b.top+b.height;
export function withinAxes(p,box,style){
  if(!within(p,box))return false;
  if(style!==7)return true;
  const x=2*(p.x-box.left)/box.width-1,y=2*(p.y-box.top)/box.height-1;
  return x*x+y*y<=1;
}
const normalized=(p,b)=>({x:(p.x-b.left)/b.width,y:(p.y-b.top)/b.height});

function constrain(key,dx,dy) {
  if(key==='control')return Math.abs(dx)>Math.abs(dy)?[dx,dx]:[dy,dy];
  if(key==='x')return [dx,0];
  if(key==='y')return [0,dy];
  if(key==='shift'){
    if(2*Math.abs(dx)<Math.abs(dy))return [0,dy];
    if(2*Math.abs(dy)<Math.abs(dx))return [dx,0];
    const distance=Math.max(Math.abs(dx),Math.abs(dy));
    return [Math.sign(dx)*distance,Math.sign(dy)*distance];
  }
  return [dx,dy];
}

const anchored=(view,x,y,sx,sy)=>({x:x+(view.x-x)*sx,y:y+(view.y-y)*sy,scaleX:view.scaleX*sx,scaleY:view.scaleY*sy});
export function panView({start,view,box,button},end,key,style,activeBox=box) {
  const dx=end.x-start.x,dy=start.y-end.y;
  if(dx===0&&dy===0)return view;
  if(style===7){
    // Left dragging only moves the radial labels, which RVIN hides.
    if(button!==2)return view;
    const radial=p=>Math.hypot(p.x-box.left-box.width/2,p.y-box.top-box.height/2);
    const scale=radial(end)/radial(start);
    return scale>0&&Number.isFinite(scale)?anchored(view,.5,.5,scale,scale):view;
  }
  if(button===0){
    const [x,y]=constrain(key,dx,dy);
    return {...view,x:view.x+x/box.width,y:view.y-y/box.height};
  }
  // Right drag uses the live axes dimensions to determine the zoom
  // factor, but its anchor still uses the frozen press-time transform.
  let [x,y]=constrain(key,dx/activeBox.width,dy/activeBox.height);
  if(style===1||style===4)x=y=(x+y)/2;
  const startFraction=normalized(start,box),sx=10**x,sy=10**y;
  return sx>0&&sy>0&&Number.isFinite(sx)&&Number.isFinite(sy)?
    anchored(view,startFraction.x,startFraction.y,sx,sy):view;
}

export function zoomRectangle(start,end,box,key){
  const a=normalized(start,box),b=normalized(end,box);
  return {
    left:key==='y'?0:clamp(Math.min(a.x,b.x)),right:key==='y'?1:clamp(Math.max(a.x,b.x)),
    top:key==='x'?0:clamp(Math.min(a.y,b.y)),bottom:key==='x'?1:clamp(Math.max(a.y,b.y)),
  };
}

export function zoomView({start,view,box,button},end,key) {
  // WXAgg checks both raw displacements, even for an axis-constrained zoom.
  if(Math.abs(end.x-start.x)<5||Math.abs(end.y-start.y)<5)return null;
  const {left,right,top,bottom}=zoomRectangle(start,end,box,key);
  const w=right-left,h=bottom-top;
  if(!(w>0&&h>0))return null;
  if(button===2)return {x:left+w*view.x,y:top+h*view.y,scaleX:w*view.scaleX,scaleY:h*view.scaleY};
  return {x:(view.x-left)/w,y:(view.y-top)/h,scaleX:view.scaleX/w,scaleY:view.scaleY/h};
}

// Physical left/top and right/bottom endpoints, in image data units.
export function imageViewInterval(view,axis,size){
  const scale=axis==='x'?view.scaleX:view.scaleY;
  const span=size/scale,first=-.5-view[axis]*span;
  return axis==='y'&&view.flipY?[size-1-first,size-1-first-span]:[first,first+span];
}

function setLogImageInterval(next,previous,axis,size,a,b){
  if(a===0&&b===1)return true;
  const [first,last]=imageViewInterval(previous,axis,size);
  if(!(first>0&&last>0))return false;
  const start=Math.log10(first),span=Math.log10(last)-start;
  const newFirst=10**(start+a*span),newLast=10**(start+b*span),extent=Math.abs(newLast-newFirst);
  if(!(newFirst>0&&newLast>0&&extent>0&&Number.isFinite(extent)))return false;
  const from=axis==='y'&&previous.flipY?size-1-newFirst:newFirst;
  next[axis]=-(from+.5)/extent;
  next[axis==='x'?'scaleX':'scaleY']=size/extent;
  return true;
}

export function panImageLogView(drag,end,key,style,grid,logAxes,activeBox=drag.box){
  const {view}=drag;
  const next=panView(drag,end,key,style,activeBox);
  if(next===view)return next;
  if(view.flipY)next.flipY=true;
  // Apply the toolbar gesture to a unit viewport to get the new limits
  // in the frozen display transform. Invert that transform per axis.
  const relative=panView({...drag,view:initialView()},end,key,style,activeBox);
  for(const [axis,size,scale] of [['x',grid.width,relative.scaleX],['y',grid.height,relative.scaleY]]){
    if(logAxes[axis]&&!setLogImageInterval(next,view,axis,size,-relative[axis]/scale,(1-relative[axis])/scale))
      return null;
  }
  return next;
}

export function zoomImageLogView(drag,end,key,grid,logAxes){
  const next=zoomView(drag,end,key);
  if(!next)return null;
  if(drag.view.flipY)next.flipY=true;
  const rect=zoomRectangle(drag.start,end,drag.box,key);
  for(const [axis,size,a,b] of [['x',grid.width,rect.left,rect.right],['y',grid.height,rect.top,rect.bottom]]){
    if(!logAxes[axis]||key&&key!==axis)continue;
    const [lo,hi]=drag.button===2?[-a/(b-a),(1-a)/(b-a)]:[a,b];
    if(!setLogImageInterval(next,drag.view,axis,size,lo,hi))return null;
  }
  return next;
}

// For numeric axes, keep the limits obtained from the native data-space
// gesture rather than recovering them from a normalized screen rectangle.
// Those operations need not round alike when ticks have a large offset.
export function cartesianGestureLimits({start,box,button,limits,canvasHeight},end,key,mode,activeBox=box){
  if(!limits)return null;
  const [xmin,xmax,ymin,ymax]=limits;
  const displayY=box.yOrigin??canvasHeight-(box.top+box.height);
  const axes=[[xmin,xmax,box.left,box.width],[ymin,ymax,displayY,box.height]];
  const starts=[start.x,canvasHeight-start.y],ends=[end.x,canvasHeight-end.y];
  const dx=ends[0]-starts[0],dy=ends[1]-starts[1];
  if(dx===0&&dy===0)return limits;
  const change=button===0?constrain(key,dx,dy):
    constrain(key,-dx/activeBox.width,-dy/activeBox.height);
  return axes.flatMap(([low,high,at,size],i)=>{
    const span=high-low,unit=1/span,scale=size*unit,offset=size*(-low*unit)+at;
    // Keep the inverse axes and view-box operations in their native
    // order when the original bottom-origin rectangle is available.
    const inverseSize=1/size;
    const inverse=box.yOrigin==null?1/scale:inverseSize*span;
    const translation=box.yOrigin==null?-offset/scale:(-at*inverseSize)*span+low;
    const fromScreen=v=>v*inverse+translation;
    if(mode==='pan'){
      const d=change[i];
      if(button===0)return [fromScreen(at-d),fromScreen(at+size-d)];
      const alpha=10**d,p=starts[i];
      return [low,high].map(value=>fromScreen(p+alpha*(value*scale+offset-p)));
    }
    if(key===(i===0?'y':'x'))return [low,high];
    const lo=Math.max(low,fromScreen(Math.min(starts[i],ends[i])));
    const hi=Math.min(high,fromScreen(Math.max(starts[i],ends[i])));
    if(button===0)return [lo,hi];
    const alpha=span/(hi-lo);
    return [alpha*(low-lo)+low,alpha*(high-lo)+low];
  });
}
