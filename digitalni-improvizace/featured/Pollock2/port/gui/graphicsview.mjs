import {el} from './widgets.mjs';
import {paintRubberBand,renderScene,sourceOver} from '../qt/raster.mjs';
import {qRound} from '../core/utils.mjs';
import {pathIntersects} from '../qt/qpainterpath.mjs';
import {controlPointRect} from '../qt/qstroker.mjs';
import {wheelAngle} from '../qt/wheel.mjs';
export function displayPixels(pixels){const result=new Uint8ClampedArray(pixels.length);for(let i=0;i<pixels.length;i+=4){const a=pixels[i+3];for(let k=0;k<3;k++)result[i+k]=a?Math.min(255,Math.trunc((pixels[i+k]*255+a/2)/a)):0;result[i+3]=a;}return result;}
export class GraphicsView {
  constructor(c){this.c=c;this.m_zoomFactor=0;this.scale=1;this.mode=0;this.lastPos={x:0,y:0};this.element=el('div',{class:'graphics-view',tabIndex:0});this.canvas=el('canvas',{'aria-label':'Pollock image'});this.element.append(this.canvas);this.bind();this.observer=new ResizeObserver(()=>this.schedule());this.observer.observe(this.element);for(const signal of ['action','changed','curvesAdded','layerZLevelChanged','curvePosChanged','curvePenChanged','curvePointsChanged'])c.on(signal,()=>this.schedule());c.d.undoStack.on('changed',()=>this.schedule());c.d.scene.on('selectionChanged',()=>this.schedule());c.d.scene.on('sceneRectChanged',()=>{this.zoomCenter=null;this.centerAfterRender=true;this.schedule();});}
  preserveZoomCenter(){
    if(this.zoomCenter||!this.transform||this.centerAfterRender)return;
    const el=this.element,t=this.transform;
    this.zoomCenter={
      x:(el.scrollLeft+el.clientWidth/2-t.x)/t.scale,
      y:(el.scrollTop+el.clientHeight/2-t.y)/t.scale
    };
  }
  zoom(factor){factor=Math.trunc(factor);this.preserveZoomCenter();this.scale*=Math.pow(1.125,factor);this.m_zoomFactor+=factor;this.schedule();}
  zoomIn(){this.zoom(1);}zoomOut(){this.zoom(-1);}
  zoomReset(){this.preserveZoomCenter();this.scale=1;this.schedule();}
  setMode(mode){this.mode=this.c.mode=mode;for(const curve of this.c.d.scene.curves){curve.selectable=mode===1;if(!curve.selectable)curve.selected=false;}this.element.classList.toggle('panning',mode===0);this.c.d.scene.emit('selectionChanged');}
  mapToScene(e){const r=this.canvas.getBoundingClientRect();return {x:(e.clientX-r.left-this.transform.x)/this.scale,y:(e.clientY-r.top-this.transform.y)/this.scale};}
  schedule(){if(this.pending)return;this.pending=true;requestAnimationFrame(()=>{this.pending=false;try{this.paint();}catch(e){this.onError?.(e);}});}
  paint(){
    const r=this.c.d.scene.rect;
    const horizontal=this.canvasAxis(this.element.clientWidth,r.x,r.width);
    const vertical=this.canvasAxis(this.element.clientHeight,r.y,r.height);
    const w=horizontal.size,h=vertical.size;
    if(!w||!h)return;this.canvas.width=w;this.canvas.height=h;
    // QGraphicsView centers within integer viewport halves and converts the
    // result to an integral scroll offset for both painting and hit testing.
    this.transform={scale:this.scale,x:horizontal.offset,y:vertical.offset};
    // Draw the Qt selection pen with each item at its own stack level,
    // using the same raster path as Print and Export.
    const pixels=renderScene(this.c.d.scene,w,h,this.transform,true);if(this.c.d.sceneBorder){const x0=qRound(this.transform.x+r.x*this.scale),y0=qRound(this.transform.y+r.y*this.scale),x1=qRound(x0+r.width*this.scale),y1=qRound(y0+r.height*this.scale),half=2*this.scale;for(let y=Math.max(0,Math.ceil(y0-half));y<Math.min(h,Math.ceil(y1+half));y++)for(let x=Math.max(0,Math.ceil(x0-half));x<Math.min(w,Math.ceil(x1+half));x++)if(x<x0+half||x>=x1-half||y<y0+half||y>=y1-half)sourceOver(pixels,(y*w+x)*4,[0,0,0,255]);}
    if(this.rubber)paintRubberBand(pixels,w,h,this.rubber);
    const ctx=this.canvas.getContext('2d');ctx.putImageData(new ImageData(displayPixels(pixels),w,h),0,0);if(this.centerAfterRender){this.element.scrollLeft=(w-this.element.clientWidth)/2;this.element.scrollTop=(h-this.element.clientHeight)/2;this.centerAfterRender=false;}else if(this.zoomCenter){
      const el=this.element,t=this.transform;
      el.scrollLeft=this.zoomCenter.x*t.scale+t.x-el.clientWidth/2;
      el.scrollTop=this.zoomCenter.y*t.scale+t.y-el.clientHeight/2;
      this.zoomCenter=null;
    }
  }
  canvasAxis(clientSize,start,size){
    const near=qRound(start*this.scale),far=qRound((start+size)*this.scale);
    // When the scene overflows, Qt scrolls between its rounded transformed
    // edges. The painted border does not extend the scrollbar range.
    if(far-near>clientSize)return {size:far-near,offset:-near};
    return {size:clientSize,offset:Math.trunc(Math.floor(clientSize/2)-(start+size/2)*this.scale)};
  }
  hit(point){
    // Qt starts at the pointer's viewport pixel, not at a point at its centre.
    // Use scene units for the pixel size so zoom doesn't enlarge the hit area.
    const size=1/this.scale;
    return this.c.d.scene.items().find(curve=>{
      const x=point.x-curve.pos.x,y=point.y-curve.pos.y,shape=curve.shape();
      const bounds=controlPointRect(shape.flat(2));
      if(x+size<=bounds.x||x>=bounds.x+bounds.width||y+size<=bounds.y||y>=bounds.y+bounds.height)return false;
      return pathIntersects(shape,{x,y,width:size,height:size});
    })||null;
  }

  updateRubberBand(event,point){
    const press=this.start;
    const dx=Math.abs(event.clientX-press.x),dy=Math.abs(event.clientY-press.y);
    // Qt 4.8 rechecks the viewport-space drag distance on every move.
    // Moving back inside the dead zone leaves the last band and selection intact.
    if(dx+dy<4)return false;
    const frame=this.canvas.getBoundingClientRect();
    const width=dx+1,height=dy+1;
    this.rubber={
      x:Math.min(event.clientX,press.x)-frame.left,
      y:Math.min(event.clientY,press.y)-frame.top,width,height
    };
    // Both endpoints are viewport pixels mapped through the current scroll
    // transform. The inclusive end pixel makes even a rail one pixel wide.
    const anchor=this.mapToScene({clientX:press.x,clientY:press.y});
    const left=Math.min(point.x,anchor.x),top=Math.min(point.y,anchor.y);
    for(const curve of this.c.d.scene.curves){
      curve.selected=curve.selectable&&pathIntersects(curve.shape(),{
        x:left-curve.pos.x,y:top-curve.pos.y,width:width/this.scale,height:height/this.scale
      });
    }
    return true;
  }

  bind(){
    const viewport=this.element,cv=this.canvas;
    viewport.classList.add('panning');
    cv.oncontextmenu=e=>e.preventDefault();
    cv.onpointerdown=e=>{
      const p=this.mapToScene(e);
      this.lastPos={x:qRound(p.x),y:qRound(p.y)};
      if(e.button<0||e.button>2)return;
      if(e.button!==0)e.preventDefault();
      if(this.mode===0&&e.button!==0)return;
      viewport.focus();
      const hit=this.mode===1?this.hit(p):null;
      // A movable item accepts a non-left press but doesn't move or
      // change selection. On blank space Qt starts the selection band.
      if(hit&&e.button!==0)return;
      this.start={x:e.clientX,y:e.clientY,p,panX:Math.trunc(e.clientX),panY:Math.trunc(e.clientY),hit};
      if(this.mode===1){
        if(hit){
          if(!e.ctrlKey&&!hit.selected){this.c.d.scene.clearSelection();hit.selected=true;}
          this.moves=this.c.d.scene.selectedItems().map(c=>({c,pos:{...c.pos}}));
        }else{
          this.c.d.scene.clearSelection();
          this.moves=null;
        }
        this.c.d.scene.emit('selectionChanged');
      }
      cv.setPointerCapture(e.pointerId);
    };
    cv.onpointermove=e=>{
      if(!this.start||!(this.mode===1&&!this.start.hit?e.buttons:e.buttons&1))return;
      if(this.mode===0){
      // Qt applies each event delta to the current (possibly clamped)
      // scrollbar values. Reversing at an end immediately moves the scene.
      // QMouseEvent positions are integral. Feed integer deltas to the
      // browser setters too, so fractional events cannot accumulate drift.
      const x=Math.trunc(e.clientX),y=Math.trunc(e.clientY);
      viewport.scrollLeft+=this.start.panX-x;
      viewport.scrollTop+=this.start.panY-y;
      this.start.panX=x;
      this.start.panY=y;
    }else{const p=this.mapToScene(e),dx=p.x-this.start.p.x,dy=p.y-this.start.p.y;if(this.moves){
      // A Ctrl-drag adds an unselected hit to the moving group without toggling any selected hit.
      const hit=this.start.hit;
      if(hit&&!hit.selected&&(dx||dy)){hit.selected=true;this.moves.push({c:hit,pos:{...hit.pos}});}
      for(const {c,pos}of this.moves)c.pos={x:pos.x+dx,y:pos.y+dy};}else if(!this.updateRubberBand(e,p))return;this.c.d.scene.emit('selectionChanged');this.schedule();}};
    cv.onpointerup=e=>{
      if(this.moves?.length){const moved=this.moves.filter(({c,pos})=>c.pos.x!==pos.x||c.pos.y!==pos.y);this.c.beginUndoMacro(this.c.tr(this.moves.length>1?'Curves pos change':'Curve po change','GlobalController'));for(const {c,pos}of moved)this.c.setCurvePos(c,{x:qRound(c.pos.x),y:qRound(c.pos.y)},{x:qRound(pos.x),y:qRound(pos.y)});this.c.endUndoMacro();}
      // Keep the group intact on press so that a drag still moves all of it.
      // For a stationary click Qt decides whether to toggle at release.
      const start=this.start;
      if(start?.hit&&e.button===0&&e.clientX===start.x&&e.clientY===start.y){
        const scene=this.c.d.scene;
        if(e.ctrlKey){
          start.hit.selected=!start.hit.selected;
          scene.emit('selectionChanged');
        }else if(scene.selectedItems().some(curve=>curve!==start.hit)){
          for(const curve of scene.curves)curve.selected=curve===start.hit;
          scene.emit('selectionChanged');
        }
      }
      this.start=null;this.moves=null;this.rubber=null;this.schedule();
    };
    const wheelRemainder={scrollLeft:0,scrollTop:0};
    viewport.onwheel=e=>{
      e.preventDefault();
      const {deltaMode,deltaX,deltaY}=e;
      const horizontal=Math.abs(deltaX)>Math.abs(deltaY);
      const delta=horizontal?deltaX:deltaY;
      if(!delta)return;
      const legacyAngle=horizontal?e.wheelDeltaX:e.wheelDeltaY;
      const angle=wheelAngle(deltaMode,delta,legacyAngle);
      if(e.ctrlKey){
        const steps=Math.trunc(-angle/60);
        if(steps)this.zoom(steps);
        return;
      }
      const axis=horizontal?'scrollLeft':'scrollTop';
      const pageStep=horizontal?viewport.clientWidth:viewport.clientHeight;
      const singleStep=Math.floor(pageStep/20);
      const offset=angle/120;
      if(e.shiftKey||Math.sign(wheelRemainder[axis])!==Math.sign(offset))wheelRemainder[axis]=0;
      const exact=offset*(e.shiftKey?pageStep:3*singleStep)+wheelRemainder[axis];
      const whole=Math.trunc(exact);
      const scroll=Math.max(-pageStep,Math.min(pageStep,whole));
      wheelRemainder[axis]=e.shiftKey?0:exact-whole;
      if(scroll){
        const prev=viewport[axis];
        viewport[axis]+=scroll;
        if(viewport[axis]===prev)wheelRemainder[axis]=0;
      }
    };
    viewport.onkeydown=e=>{
      const x=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      const y=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
      const page=e.key==='PageUp'?-1:e.key==='PageDown'?1:0;
      if(!x&&!y&&!page)return;
      e.preventDefault();
      if(page){
        if(!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey)viewport.scrollTop+=page*viewport.clientHeight;
        return;
      }
      const coeff=e.ctrlKey?1:5;
      for(const c of this.c.d.scene.selectedItems()){
        this.c.setCurvePos(c,{x:Math.trunc(c.pos.x+x*coeff),y:Math.trunc(c.pos.y+y*coeff)},
          {x:qRound(c.pos.x),y:qRound(c.pos.y)});
      }
      // GraphicsView's own keyboard nudge is followed by QAbstractScrollArea.
      viewport.scrollLeft+=x*Math.floor(viewport.clientWidth/20);
      viewport.scrollTop+=y*Math.floor(viewport.clientHeight/20);
      this.schedule();
    };
  }
}
