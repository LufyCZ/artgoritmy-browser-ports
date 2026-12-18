// Based on the bundled Qt gradient editor, Copyright (C) 2012 Nokia Corporation.
// Original LGPL 2.1 / GPL 3.0 notices: app/src/3rdparty/qtgradienteditor/qtgradientstopswidget.cpp.
import {el,button} from '../../gui/widgets.mjs';
import {rgba} from '../../qt/color.mjs';
import {brushSampler,paintRubberBand,sourceOver,verticalGradientSampler} from '../../qt/raster.mjs';
import {QAntialiasedCosmeticStroker} from '../../qt/qcosmeticstroker.mjs';
import {outlineMask} from '../../qt/qgrayraster.mjs';
import {blendCoverage,ellipseCurves,ellipseStroke,solidCoveragePainter} from '../../qt/qantialias.mjs';
import {wheelAngle} from '../../qt/wheel.mjs';
import {clone,qRound,clamp} from '../../core/utils.mjs';
import {QtGradientScrollBar} from './qtgradientscrollbar.mjs';
import {stopColor} from './qtgradientstopsmodel.mjs';

const viewportHeight=90,scrollbarHeight=17,checkerSize=20;
const selectedBorder=[32*257,32*257,32*257,65535];
const selectedOutline=[128*257,128*257,128*257,128*257];
let nextViewportId=0;
export class QtGradientStopsWidget {
  constructor(model,tr=s=>s){
    this.model=model;this.tr=tr;this.zoom=1;this.handleSize=25;this.scaleFactor=1000;this.scroll=0;
    const id=`gradient-stops-viewport-${++nextViewportId}`;
    this.canvas=el('canvas',{id,width:300,height:viewportHeight,tabIndex:0,'aria-label':'Gradient Stops Editor'});
    this.scrollbar=new QtGradientScrollBar(id,this.scaleFactor,value=>this.setScroll(value));
    this.element=el('div',{class:'stops-widget'},this.canvas,this.scrollbar.element);
    this.canvas.style.width='300px';
    // Qt keeps visual stacking separate from the model's positional order.
    this.stopOrder=model.stops();
    this.lastCurrent=null;
    this.syncStopOrder();
    const update=()=>{this.syncStopOrder();this.draw();};
    model.on('changed',update);model.on('selection',update);
    this.bind();this.draw();
  }
  syncStopOrder(){
    const live=new Set(this.model.list);
    this.stopOrder=this.stopOrder.filter(stop=>live.delete(stop));
    this.stopOrder.push(...live);
    const current=this.model.currentStop();
    if(current&&current!==this.lastCurrent)this.raiseStop(current);
    this.lastCurrent=current;
  }
  raiseStop(stop){
    this.stopOrder=this.stopOrder.filter(other=>other!==stop);
    this.stopOrder.unshift(stop);
  }
  raiseDragGroup(stop){
    const selected=[],other=[];
    for(const item of this.stopOrder){
      if(item!==stop)(this.model.isSelected(item)?selected:other).push(item);
    }
    this.stopOrder=[stop,...selected,...other];
  }
  scrollMaximum(){return qRound(this.scaleFactor*(this.zoom-1));}
  fromViewport(x){const max=this.scrollMaximum();return (x*this.scaleFactor+this.canvas.width*this.scroll)/(this.canvas.width*(this.scaleFactor+max));}
  toViewport(x){const max=this.scrollMaximum();return this.canvas.width*(x*(this.scaleFactor+max)-this.scroll)/this.scaleFactor;}
  hitsHandle(stop,x,y){
    return (x-this.toViewport(stop.pos))**2+(y-this.handleSize/2)**2<this.handleSize**2/4;
  }
  stopAt(x,y){
    return this.stopOrder.find(stop=>this.hitsHandle(stop,x,y));
  }
  selectMarquee(start,end){
    const x1=Math.min(start.x,end.x),x2=Math.max(start.x,end.x);
    const y1=Math.min(start.y,end.y),y2=Math.max(start.y,end.y);
    const center=this.handleSize/2;
    const edgeY=y2<center?y2:y1>center?y1:qRound(center);
    // QRubberBand is positioned in the scroll area's one-pixel frame.
    // Qt adds one to the rectangle's x, leaving only the y offset visible.
    this.rubber={x:x1,y:y1-1,width:x2-x1+1,height:y2-y1+1};
    const min=this.fromViewport(x1),max=this.fromViewport(x2);
    for(const stop of this.model.list){
      // Qt tests the entire horizontal span, plus handle hits just outside
      // either end at the row nearest the middle of the handles.
      const within=stop.pos>=min&&stop.pos<=max;
      this.model.selectStop(stop,within||this.hitsHandle(stop,x1,edgeY)||this.hitsHandle(stop,x2,edgeY));
    }
    this.draw();
  }
  moveSelected(x){
    const model=this.model,moving=this.moving;
    const min=Math.min(...moving.map(({offset})=>offset));
    const max=Math.max(...moving.map(({offset})=>offset));
    const pointer=clamp(x-this.moveOffset,0,this.canvas.width);
    const position=pointer>this.toViewport(1-max)?1-max:
      pointer<this.toViewport(-min)?-min:this.fromViewport(pointer);
    const positions=new Map(moving.map(({stop,offset})=>[position+offset,stop]));
    const targets=[...positions].sort(([a],[b])=>a-b);
    if(targets[0][1].pos<targets[0][0])targets.reverse();
    for(const [target,stop] of targets){
      const pos=clamp(target,0,1),existing=model.at(pos);
      if(existing&&!moving.some(move=>move.stop===existing))model.removeStop(existing);
      model.moveStop(stop,pos);
    }
    // A stationary stop hidden by a moving one is restored if the pointer
    // moves away before release. At release, the collision is permanent.
    for(const {pos,color} of this.original)if(!model.at(pos))model.addStop(pos,color);
  }
  finishPointerDrag(){
    this.start=this.moving=this.original=this.rubber=null;
    this.draw();
  }
  newStop(x,y){const copy=this.stopAt(x,y),pos=clamp(this.fromViewport(x),0,1);return this.model.at(pos)||this.model.addStop(pos,copy?copy.color:this.model.color(pos));}
  beginColorDrag(color){this.dragColor=clone(color);this.dropPreview=null;}
  endColorDrag(){this.clearDropPreview();this.dragColor=null;}
  clearDropPreview(){if(this.dropPreview){this.dropPreview=null;this.draw();}}
  colorDropTarget({x,y}){
    if(x<0||x>=this.canvas.width||y<0||y>=this.canvas.height)return null;
    const handle=this.stopAt(x,y);
    if(handle)return {stop:handle,pos:handle.pos};
    if(y<this.handleSize)return null;
    const pos=this.fromViewport(x);
    return {stop:this.model.at(pos),pos};
  }
  bindColorDrop(cv,coords){
    cv.ondragover=e=>{
      if(!this.dragColor)return;
      const target=this.colorDropTarget(coords(e));
      if(!target){this.clearDropPreview();return;}
      e.preventDefault();
      e.dataTransfer.dropEffect='copy';
      if(this.dropPreview?.pos===target.pos)return;
      this.dropPreview=target;
      this.draw();
    };
    cv.ondragleave=()=>this.clearDropPreview();
    cv.ondrop=e=>{
      if(!this.dragColor)return;
      e.preventDefault();
      const target=this.colorDropTarget(coords(e)),color=this.dragColor;
      this.endColorDrag();
      if(target?.stop)this.model.changeStop(target.stop,color);
      else if(target)this.model.addStop(target.pos,color);
    };
  }
  setScroll(value){
    this.scroll=clamp(qRound(value),0,this.scrollMaximum());
    const maximum=this.scrollMaximum();
    this.scrollbar.update(this.scroll,maximum);
    const height=viewportHeight-(maximum?scrollbarHeight:0);
    if(this.canvas.height!==height)this.canvas.height=height;
    this.draw();
  }
  setZoom(value){
    const oldExtent=this.scaleFactor+this.scrollMaximum();
    const center=this.scroll+this.scaleFactor/2;
    this.zoom=clamp(value,1,100);
    const max=this.scrollMaximum();
    // Qt preserves the gradient position at the viewport center on zoom.
    this.setScroll(center*(this.scaleFactor+max)/oldExtent-this.scaleFactor/2);
    this.onZoom?.(this.zoom);
  }
  ensureVisible(pos){
    const x=this.toViewport(pos);
    if(x<0||x>this.canvas.width)this.setScroll(pos*(this.scaleFactor+this.scrollMaximum())-this.scaleFactor/2);
  }
  draw(){
    const c=this.canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    const w=this.canvas.width,h=this.canvas.height,drop=this.dropPreview;
    const live=this.model.stops(),preview=drop?live.map(s=>s===drop.stop?{pos:s.pos,color:this.dragColor}:s):live;
    if(drop&&!drop.stop){preview.push({pos:drop.pos,color:this.dragColor});preview.sort((a,b)=>a.pos-b.pos);}
    const begin=this.fromViewport(0),end=this.fromViewport(w);
    // Qt creates a new gradient over the visible interval, including colors
    // interpolated at its two boundaries before the table is built.
    const stops=[{pos:0,color:stopColor(preview,begin)},
      ...preview.filter(stop=>stop.pos>begin&&stop.pos<end).map(stop=>({
        pos:(stop.pos-begin)/(end-begin),color:stop.color,
      })),
      {pos:1,color:stopColor(preview,end)}];
    const sample=brushSampler({gradient:{
      type:0,start:{x:0,y:0},end:{x:w,y:0},coordinateMode:0,spread:0,stops,
    }},w,1,undefined,null,true);
    const ramp=Array.from({length:w},(_,x)=>sample(x+.5,.5));
    const originX=Math.trunc((w%checkerSize+checkerSize)/2);
    const originY=Math.trunc((h%checkerSize+checkerSize)/2);
    const image=c.createImageData(w,h),pixels=image.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      const checker=(Math.floor((x-originX)/checkerSize)+Math.floor((y-originY)/checkerSize))&1;
      pixels[i]=pixels[i+1]=pixels[i+2]=255*(1-checker);
      pixels[i+3]=255;
      if(y>=this.handleSize)sourceOver(pixels,i,ramp[x]);
    }
    c.putImageData(image,0,0);
    for(const stop of this.stopOrder.slice().reverse())this.drawStop(c,stop,stop===drop?.stop?this.dragColor:stop.color);
    if(this.rubber){
      const painted=c.getImageData(0,0,w,h);
      paintRubberBand(painted.data,w,h,this.rubber);
      c.putImageData(painted,0,0);
    }
  }
  drawStop(c,stop,color){
    const viewportWidth=this.canvas.width,center=this.handleSize/2;
    // Qt's paintEvent applies the scroll offset after scaling the position.
    const x=stop.pos*viewportWidth*(this.scaleFactor+this.scrollMaximum())/this.scaleFactor-
      viewportWidth*this.scroll/this.scaleFactor;
    if(x<-center||x>viewportWidth+center)return;
    const [red,green,blue,alpha]=color.map(value=>value/65535);
    const dark=(.3*red+.59*green+.11*blue)*alpha+(160/255)*(1-alpha)<.5;
    const outline=(dark?[192,192,192,176]:[64,64,64,128]).map(value=>value*257);
    this.drawStem(c,x,outline);
    const left=Math.max(0,Math.floor(x-center-1));
    const right=Math.min(viewportWidth,Math.ceil(x+center+1));
    if(left>=right)return;
    const width=right-left,height=this.handleSize;
    const image=c.getImageData(left,0,width,height);
    const paint=color=>solidCoveragePainter(image.data,rgba(color));
    const fill=(contours,color)=>{
      const mask=outlineMask(contours,left,width,height),blend=paint(color);
      for(let index=0;index<mask.length;index++)if(mask[index])blend(index,mask[index]);
    };
    const ellipse=(radius,lineWidth,stroke,brush)=>{
      const curves=ellipseCurves(x,center,radius);
      if(brush)fill([curves],brush);
      if(lineWidth===1){
        const blend=paint(stroke);
        const stroker=new QAntialiasedCosmeticStroker(viewportWidth,height,(px,py,coverage)=>
          blend(py*width+px-left,coverage));
        for(const curve of curves)stroker.renderCubicSubdivision(curve,6,0);
      }else fill(ellipseStroke(curves,lineWidth),stroke);
    };
    const selected=this.model.isSelected(stop),radius=center-.5;
    if(selected){
      ellipse(radius-.5,2,selectedBorder);
      ellipse(radius-1.5,1,selectedOutline,color);
    }else ellipse(radius,1,outline,color);
    if(this.model.currentStop()===stop)ellipse(radius-(selected?4:3),selected?5:7,outline);
    c.putImageData(image,left,0);
  }
  drawStem(c,x,color){
    const fixedX=Math.trunc(x*64)-32,left=fixedX>>6;
    if(left<-1||left>=this.canvas.width)return;
    const start=this.handleSize,end=(start+this.canvas.height)/2;
    const sample=verticalGradientSampler([{pos:0,color},{pos:1,color:[...color.slice(0,3),0]}],start,end);
    // The antialiased cosmetic pen covers two columns, with a square cap
    // that extends each end of the line by half a pixel.
    const from=start*64-32,to=Math.trunc(end*64)+32;
    const top=from>>6,height=Math.ceil(to/64)-top,weight=(fixedX&63)<<2;
    const image=c.getImageData(left,top,2,height);
    for(let row=0;row<height;row++){
      const y=top+row,coverage=Math.min(to,(y+1)*64)-Math.max(from,y*64);
      const ink=sample(y);
      [255-weight,weight].forEach((side,i)=>{
        const opacity=side*coverage>>6;
        blendCoverage(image.data,row*2+i,ink,opacity);
      });
    }
    c.putImageData(image,left,top);
  }
  openStopMenu(clientX,clientY,p){
    const cv=this.canvas,m=this.model;
    this.dismissStopMenu?.();
    const dialog=cv.closest('dialog');
    const menu=el('div',{class:'stop-menu',role:'menu',tabIndex:-1,
      'aria-label':cv.getAttribute('aria-label')});
    const lifecycle=new AbortController();
    const {signal}=lifecycle;
    const dismiss=(restoreFocus=false)=>{
      lifecycle.abort();
      menu.remove();
      this.dismissStopMenu=null;
      if(restoreFocus)cv.focus({preventScroll:true});
    };
    const actions=[
      ['New Stop',()=>{const s=this.newStop(p.x,p.y);if(s){m.clearSelection();m.selectStop(s,true);m.setCurrentStop(s);}}],
      ['Delete',()=>m.deleteStops(),!m.current&&!m.selectedStops().length],
      ['Flip All',()=>m.flipAll()],
      ['Select All',()=>m.selectAll()],
      ['Zoom In',()=>this.setZoom(this.zoom*2),this.zoom>=100],
      ['Zoom Out',()=>this.setZoom(this.zoom/2),this.zoom<=1],
      ['Reset Zoom',()=>this.setZoom(1),this.zoom<=1],
    ];
    let active=-1;
    const highlight=index=>{
      items[active]?.classList.remove('current');
      active=index;
      items[active].classList.add('current');
      menu.setAttribute('aria-activedescendant',items[active].id);
    };
    const items=actions.map(([label,run,disabled],index)=>{
      const item=button(this.tr(label,'QtGradientStopsWidget'),()=>{dismiss(true);run();});
      item.id=`${cv.id}-menu-${index}`;
      item.setAttribute('role','menuitem');
      item.tabIndex=-1;
      item.disabled=!!disabled;
      item.addEventListener('pointermove',()=>highlight(index));
      if(index===4)menu.append(el('hr',{role:'separator'}));
      menu.append(item);
      return item;
    });
    menu.addEventListener('keydown',e=>{
      e.preventDefault();
      e.stopPropagation();
      switch(e.key){
        case 'Escape': dismiss(true); break;
        case 'ArrowDown':
        case 'ArrowUp':
        case 'Tab': {
          // Qt traverses disabled items as well, wrapping at either end.
          const direction=e.key==='ArrowUp'||(e.key==='Tab'&&e.shiftKey)?-1:1;
          highlight(active<0?(direction<0?items.length-1:0):(active+direction+items.length)%items.length);
          break;
        }
        case 'Enter':
          // Starting with Return selects the first item without triggering it.
          if(active<0)highlight(0);
          else if(!items[active].disabled)items[active].click();
          break;
      }
    });
    this.dismissStopMenu=dismiss;
    document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))dismiss();},{signal,capture:true});
    dialog?.addEventListener('close',()=>dismiss(),{signal});
    // Keep popups inside the active modal's top layer and the visible viewport.
    (dialog??document.body).append(menu);
    menu.style.left=clamp(clientX,0,Math.max(0,document.documentElement.clientWidth-menu.offsetWidth))+'px';
    menu.style.top=clamp(clientY,0,Math.max(0,document.documentElement.clientHeight-menu.offsetHeight))+'px';
    menu.focus({preventScroll:true});
  }
  bind(){
    const cv=this.canvas,m=this.model,coords=e=>{
      const r=cv.getBoundingClientRect();
      return {
        x:qRound((qRound(e.clientX)-qRound(r.left))*cv.width/r.width),
        y:qRound((qRound(e.clientY)-qRound(r.top))*cv.height/r.height),
      };
    };
    this.bindColorDrop(cv,coords);
    let lastPress=null;
    const beginPress=(e,doubleClick=false)=>{
      e.preventDefault();
      cv.focus();
      const p=coords(e);
      const create=doubleClick&&lastPress?.x===p.x&&lastPress?.y===p.y;
      lastPress=p;
      this.start=p;
      this.moving=null;
      const stop=create?this.newStop(p.x,p.y):this.stopAt(p.x,p.y);
      if(!stop){
        m.clearSelection();
        return;
      }
      if(create){
        m.clearSelection();
        m.selectStop(stop,true);
      }else if(e.ctrlKey)m.selectStop(stop,!m.isSelected(stop));
      else if(e.shiftKey){
        const current=m.current;
        if(current){
          const min=Math.min(stop.pos,current.pos),max=Math.max(stop.pos,current.pos);
          for(const other of m.list)if(other.pos>=min&&other.pos<=max)m.selectStop(other,true);
        }
        m.selectStop(stop,true);
      }else if(!m.isSelected(stop)){
        m.clearSelection();
        m.selectStop(stop,true);
      }
      m.setCurrentStop(stop);
      this.raiseDragGroup(stop);
      this.draw();
      this.moving=m.list.filter(s=>s===stop||m.isSelected(s)).map(s=>({stop:s,offset:s.pos-stop.pos}));
      this.original=m.stops().filter(s=>!this.moving.some(move=>move.stop===s))
        .map(({pos,color})=>({pos,color:clone(color)}));
      this.moveOffset=p.x-qRound(this.toViewport(stop.pos));
    };
    cv.onpointerdown=e=>{
      if(e.button)return;
      cv.setPointerCapture(e.pointerId);
      if(e.pointerType!=='mouse')beginPress(e);
    };
    // MouseEvent has the click count at press time. The later dblclick event
    // arrives after release, too late to drag a stop on the second press.
    cv.onmousedown=e=>{if(!e.button)beginPress(e,e.detail>0&&e.detail%2===0);};
    cv.onpointermove=e=>{
      if(!this.start||!(e.buttons&1))return;
      const p=coords(e);
      if(this.moving)this.moveSelected(p.x);
      else this.selectMarquee(this.start,p);
    };
    cv.onpointerup=e=>{if(e.button===0)this.finishPointerDrag();};
    cv.onpointercancel=()=>this.finishPointerDrag();
    cv.onlostpointercapture=()=>{if(this.start)this.finishPointerDrag();};
    cv.onkeydown=e=>{if(['Delete','Backspace'].includes(e.key)){m.deleteStops();e.preventDefault();}else if(e.ctrlKey&&e.key.toLowerCase()==='a'){m.selectAll();e.preventDefault();}else if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){const ss=m.stops();if(!ss.length)return;const i=ss.indexOf(m.current),j=e.key==='Home'?0:e.key==='End'?ss.length-1:i<0?(e.key==='ArrowLeft'?0:ss.length-1):clamp(i+(e.key==='ArrowLeft'?-1:1),0,ss.length-1),s=ss[j];m.clearSelection();m.selectStop(s,true);m.setCurrentStop(s);this.ensureVisible(s.pos);e.preventDefault();}};
    cv.onwheel=e=>{
      e.preventDefault();
      const {deltaMode,deltaY,wheelDeltaY}=e;
      const angle=wheelAngle(deltaMode,deltaY,wheelDeltaY);
      if(!angle)return;
      // Qt applies the zero-step factor to partial vertical notches.
      // Its gradient scroll area ignores purely horizontal wheels.
      const steps=Math.trunc(-angle/120),factor=(1<<Math.abs(steps))*.5946036;
      this.setZoom(steps<0?this.zoom/factor:this.zoom*factor);
    };
    cv.oncontextmenu=e=>{
      e.preventDefault();
      this.openStopMenu(e.clientX,e.clientY,coords(e));
    };
  }
}
