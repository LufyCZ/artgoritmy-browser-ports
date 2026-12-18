import {render,figureBoxes,lineLimits,cartesianLimits,cartesianViewLimits,scaleCartesianFigure,scaleImageFigure,positiveSliceRange,NonpositiveLogDataError,imageCoordinates,subplotParameters,tightenSubplot,advancePolarSubplot,initialPolarPrintLayout,initialCartesianLayout,tightenCartesianLayout} from './matplotlib.js';
import {initialView,withinAxes,panView,panImageLogView,zoomView,zoomImageLogView,cartesianGestureLimits} from './navigation.js';
import {isImageStyle,vectorNumber} from './vector-geometry.js';
import {formats,encode,download} from './export.js';
// gui imports this class; event callbacks run after both modules initialize.
import {guard,message} from './gui.js';
const openFigureNumbers=new Set();
// The Windows picker also recognizes a text suffix outside the format list.
const knownSaveSuffixes=new Set([...formats.flatMap(([,extensions])=>extensions),'txt']);
const isSliceStyle=style=>style===5||style===6;
function figureSuffix(name){
  const dot=name.lastIndexOf('.');
  return dot>0?name.slice(dot+1):'';
}
let subplotSerial=0,subplotLayer=11;
const figureDock=()=>document.getElementById('figure-dock');
const foremostFigure=()=>Array.from(document.querySelectorAll('body > .figure-window')).at(-1);
function focusForemostFigure(){
  const canvas=foremostFigure()?.querySelector('canvas');
  canvas?.focus({preventScroll:true});
  return !!canvas;
}
function updateDock(){const dock=figureDock();dock.hidden=!dock.childElementCount;}

function dialog(title) {
  const dlg=document.createElement('dialog'),bar=document.createElement('header'),body=document.createElement('div');bar.className='titlebar';bar.textContent=title;body.className='content';dlg.append(bar,body);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove());return {dlg,body};
}
function field(body,label,input) {const row=document.createElement('div'),l=document.createElement('label');row.className='field';l.textContent=label;l.htmlFor=input.id;row.append(l,input);body.append(row);}
function placeSubplotTool(dlg,offset){
  const header=dlg.querySelector('header');
  const place=(x,y)=>{
    dlg.style.left=Math.max(0,Math.min(x,innerWidth-dlg.offsetWidth))+'px';
    dlg.style.top=Math.max(0,Math.min(y,innerHeight-dlg.offsetHeight))+'px';
  };
  const raise=()=>{dlg.style.zIndex=++subplotLayer;};
  dlg.addEventListener('pointerdown',raise);
  dlg.addEventListener('focusin',raise);
  let drag;
  header.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const rect=dlg.getBoundingClientRect();
    drag={id:event.pointerId,x:event.clientX-rect.x,y:event.clientY-rect.y};
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener('pointermove',event=>{
    if(event.pointerId===drag?.id)place(event.clientX-drag.x,event.clientY-drag.y);
  });
  header.addEventListener('lostpointercapture',()=>{drag=null;});
  place(12+offset,30+offset);
  raise();
}
export class FigureWindow {
  constructor(figure) {
    this.figure=figure;this.plot=figure;this.logAxes={x:false,y:false};this.number=Math.max(0,...openFigureNumbers)+1;this.view=initialView();this.history=[{view:initialView(),subplot:null}];this.position=0;this.mode=null;this.subplot=null;this.motionKey=null;this.navigationUsed=false;this.axesNavigate=true;
    this.polarSettled=false;this.polarPrintLayout=null;this.imageHistoryLayout=null;this.cartesianLayout=null;
    this.imageAutoscale={x:true,y:true};this.rasterImageMetrics=false;
    this.sliceAutoscale={x:true,y:true};
    const win=document.createElement('section');win.className='figure-window';win.dataset.number=this.number;win.setAttribute('aria-label','Figure '+this.number);
    const bar=document.createElement('header');bar.className='titlebar';const title=document.createElement('span');title.textContent='Figure '+this.number;
    const actions=document.createElement('span'),minimize=document.createElement('button'),close=document.createElement('button');minimize.textContent='—';minimize.title='Minimize';close.textContent='×';close.title='Close';actions.append(minimize,close);bar.append(title,actions);
    this.canvas=document.createElement('canvas');this.canvas.setAttribute('aria-label','Figure '+this.number+' plot');this.canvas.tabIndex=0;
    this.toolbar=document.createElement('nav');this.toolbar.className='toolbar';this.toolbar.setAttribute('aria-label','Figure toolbar');this.buttons={};
    for(const [label,help,icon,action] of [['Home','Reset original view','home','home'],['Back','Back to  previous view','back','back'],['Forward','Forward to next view','forward','forward'],[],['Pan','Pan axes with left mouse, zoom with right','move','pan'],['Zoom','Zoom to rectangle','zoom_to_rect','zoom'],[],['Subplots','Configure subplots','subplots','configure_subplots'],['Save','Save the figure','filesave','save_figure']]) {
      if(!label){const sep=document.createElement('span');sep.className='separator';this.toolbar.append(sep);continue;}
      const button=document.createElement('button'),img=document.createElement('img');button.title=help;button.setAttribute('aria-label',label);img.alt='';img.src=`app/mpl-data/images/${icon}.png`;button.append(img);
      button.addEventListener('click',event=>guard(()=>{
        // WX toolbar clicks leave the plot's key handler active. Keep a
        // keyboard-activated button focused for tab navigation instead.
        if(event.detail>0)this.canvas.focus({preventScroll:true});
        this[action]();
      }));
      this.toolbar.append(button);this.buttons[label]=button;
    }
    this.status=document.createElement('span');this.status.className='status';this.toolbar.append(this.status);win.append(bar,this.canvas,this.toolbar);document.body.append(win);this.win=win;openFigureNumbers.add(this.number);
    close.addEventListener('click',()=>this.close());minimize.addEventListener('click',()=>{
      const minimized=win.classList.toggle('minimized');
      minimize.title=minimized?'Restore':'Minimize';
      minimize.textContent=minimized?'□':'—';
      if(minimized){
        const dock=figureDock();
        const next=Array.from(dock.children).find(tile=>+tile.dataset.number>this.number);
        dock.insertBefore(win,next??null);
      }else{
        // Moving out of the dock puts the restored figure above any others.
        document.body.append(win);
        this.resize();
      }
      updateDock();
      if(!focusForemostFigure())minimize.focus({preventScroll:true});
    });
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
    this.canvas.addEventListener('pointerdown',e=>this.start(e));this.canvas.addEventListener('pointermove',e=>this.move(e));this.canvas.addEventListener('pointerup',e=>guard(()=>this.end(e)));this.canvas.addEventListener('pointercancel',()=>this.cancelDrag());
    this.canvas.addEventListener('mousedown',e=>{
      // The second mouse button in a chord generates mousedown while the
      // original pointer is already down.
      if(this.mode==='zoom'&&(e.buttons&(e.buttons-1)))this.cancelDrag();
    });
    this.canvas.addEventListener('pointerleave',()=>{this.pointer=null;if(!this.drag)this.status.textContent=this.modeLabel();});
    this.canvas.addEventListener('keydown',e=>guard(()=>this.key(e)));
    this.canvas.addEventListener('keyup',()=>{this.motionKey=null;});
    this.canvas.addEventListener('blur',()=>{this.motionKey=null;});
    this.observer=new ResizeObserver(()=>guard(()=>this.resize()));this.observer.observe(win);this.resize();this.canvas.focus();
  }
  close(){
    if(!this.win.isConnected)return;
    const reactivate=this.win===foremostFigure()||this.win.contains(document.activeElement);
    this.observer.disconnect();this.win.remove();openFigureNumbers.delete(this.number);
    updateDock();
    if(reactivate)focusForemostFigure();
  }
  resize(){
    if(this.win.classList.contains('minimized'))return;
    const width=this.win.clientWidth,height=Math.max(1,this.win.clientHeight-28-38);
    if(this.usesAutomaticCartesianLayout()){
      if(!this.cartesianLayout)this.cartesianLayout=initialCartesianLayout(width,height,this.plot);
      else if(width!==this.canvas.width||height!==this.canvas.height)
        this.cartesianLayout=tightenCartesianLayout(width,height,this.plot,this.cartesianLayout,false,this.view);
    }
    this.canvas.width=width;this.canvas.height=height;this.draw();
  }
  usesAutomaticCartesianLayout(){
    const {style,logAxes}=this.plot;
    return (style===2||style===3||style===5||style===6)&&!this.subplot&&!logAxes;
  }
  plotOptions(){
    return {figure:this.plot,view:this.view,subplot:this.subplot??this.imageHistoryLayout??this.polarPrintLayout,
      rasterImageMetrics:this.rasterImageMetrics,
      polarSettled:this.polarSettled,cartesianLayout:this.usesAutomaticCartesianLayout()?this.cartesianLayout:null};
  }
  currentSubplot(){
    const options=this.plotOptions();
    if(options.cartesianLayout)return {wspace:.2,hspace:.2,...options.cartesianLayout};
    return options.subplot??subplotParameters(this.canvas.width,this.canvas.height,this.plot,options);
  }
  historyImageLayout(){return isImageStyle(this.figure.style)&&!this.subplot?this.currentSubplot():null;}
  polarLayoutPass(layout,postscript=false){
    return advancePolarSubplot(this.canvas.width,this.canvas.height,this.figure.dpi,layout,postscript);
  }
  draw(){
    this.retainSlicePrintLayout=false;
    if(this.polarPrintLayout&&!this.subplot)this.polarPrintLayout=this.polarLayoutPass(this.polarPrintLayout);
    render(this.canvas,this.plot,this.plotOptions());this.buttons.Back.disabled=this.position===0;this.buttons.Forward.disabled=this.position===this.history.length-1;
  }
  tightenCurrentSubplot(reference=this.subplot??this.cartesianLayout){
    if(this.subplot)this.subplot=tightenSubplot(this.canvas.width,this.canvas.height,this.plot,this.view,this.subplot,false,reference);
    else if(this.imageHistoryLayout)this.imageHistoryLayout=tightenSubplot(this.canvas.width,this.canvas.height,this.plot,this.view,this.imageHistoryLayout);
    else if(this.usesAutomaticCartesianLayout()&&this.cartesianLayout)
      this.cartesianLayout=tightenCartesianLayout(this.canvas.width,this.canvas.height,this.plot,this.cartesianLayout,false,this.view,reference);
  }
  restoreImageLayout(entry,reference){
    // The toolbar restores the saved axes first. Tight layout then
    // measures those axes against the current GridSpec, not the saved one.
    const seed=entry.imageLayout;
    this.imageHistoryLayout=seed&&reference?
      tightenSubplot(this.canvas.width,this.canvas.height,this.plot,this.view,seed,false,reference):null;
  }
  settleImageLayout(){
    if(!this.imageHistoryLayout)return;
    const {width,height}=this.canvas;
    const automatic=subplotParameters(width,height,this.plot,this.plotOptions());
    // Drop the transient history rectangle once the tight layout settles
    // to the automatic rectangle within AGG's subpixel edge precision.
    if(['left','right','top','bottom'].every(key=>
      Math.abs(this.imageHistoryLayout[key]-automatic[key])*(key==='left'||key==='right'?width:height)<1/256))
      this.imageHistoryLayout=null;
  }
  sliceBookmark(){
    if(!isSliceStyle(this.figure.style))return null;
    // Keep the frame of reference alongside the saved limits so a later
    // scale change cannot reinterpret the numbers as new autoscale limits.
    const limits=cartesianViewLimits(cartesianLimits(this.plot),this.view);
    if(!limits)return null;
    const logAxes=this.sliceLimitScales();
    return {limits,logAxes};
  }
  sliceLimitScales(){
    const {logAxes,invalidLogAxes}=this.plot;
    return {x:!!logAxes?.x&&!invalidLogAxes?.x,y:!!logAxes?.y&&!invalidLogAxes?.y};
  }
  bookmarkedView(entry){
    const saved=entry.sliceBookmark;
    const view={...entry.view};
    if(!saved)return view;
    const active=this.sliceLimitScales();
    if(saved.logAxes.x===active.x&&saved.logAxes.y===active.y)return view;
    const limits=saved.limits.slice();
    for(const [axis,i] of [['x',0],['y',2]]){
      if(saved.logAxes[axis]===active[axis])continue;
      const endpoints=limits.slice(i,i+2);
      if(active[axis]){
        const [min]=positiveSliceRange(this.figure.lines,axis);
        limits.splice(i,2,...endpoints.map(n=>Math.log10(n>0?n:min)));
      }else{
        limits.splice(i,2,...endpoints.map(n=>10**n));
      }
    }
    return {...view,limits};
  }
  remember(relayout=false,reference=this.subplot??this.cartesianLayout,imageReference=null,imageLayout=this.historyImageLayout()){
    // The toolbar bookmarks both the data limits and the axes position.
    // Pan and Home bookmark before the redraw. Rectangle Zoom can supply
    // the position it captured before applying its new limits.
    this.history.splice(this.position+1,Infinity,{view:{...this.view},subplot:this.subplot,imageLayout,cartesianLayout:this.cartesianLayout,sliceBookmark:this.sliceBookmark()});
    this.position++;this.polarSettled=true;
    if(imageReference&&this.imageHistoryLayout)this.restoreImageLayout(this.history[this.position],imageReference);
    else if(relayout)this.tightenCurrentSubplot(reference);
    this.draw();
  }
  restoreView(position){
    const entry=this.history[position],{subplot}=entry;
    const reference=subplot?this.currentSubplot():this.cartesianLayout;
    const imageReference=this.historyImageLayout();
    this.position=position;this.view=this.bookmarkedView(entry);this.subplot=subplot;
    this.imageAutoscale={x:false,y:false};
    this.sliceAutoscale={x:false,y:false};
    this.restoreImageLayout(entry,imageReference);
    if(this.usesAutomaticCartesianLayout())this.cartesianLayout=entry.cartesianLayout??this.cartesianLayout;
    if(subplot||this.usesAutomaticCartesianLayout())this.tightenCurrentSubplot(reference);
    this.draw();
  }
  home(){
    if(!this.navigationUsed)return;
    const entry=this.history[0],subplot=entry.subplot,reference=subplot?this.currentSubplot():this.cartesianLayout;
    const imageReference=this.historyImageLayout();
    this.view=this.bookmarkedView(entry);this.subplot=subplot;
    this.imageAutoscale={x:false,y:false};
    this.sliceAutoscale={x:false,y:false};
    this.imageHistoryLayout=imageReference?entry.imageLayout??null:null;
    if(this.usesAutomaticCartesianLayout())this.cartesianLayout=entry.cartesianLayout??this.cartesianLayout;
    this.remember(true,reference,imageReference);
  }
  back(){if(this.position)this.restoreView(this.position-1);}
  forward(){if(this.position<this.history.length-1)this.restoreView(this.position+1);}
  modeLabel(){return this.mode==='pan'?'pan/zoom':this.mode==='zoom'?'zoom rect':'';}
  setMode(mode){
    this.cancelDrag();
    this.mode=this.mode===mode?null:mode;
    this.buttons.Pan.setAttribute('aria-pressed',this.mode==='pan');
    this.buttons.Zoom.setAttribute('aria-pressed',this.mode==='zoom');
    this.status.textContent=this.modeLabel();this.canvas.focus();
  }
  pan(){this.setMode('pan');}
  zoom(){this.setMode('zoom');}
  point(e){const r=this.canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*this.canvas.width/r.width,y:(e.clientY-r.top)*this.canvas.height/r.height};}
  box(){return figureBoxes(this.canvas.width,this.canvas.height,this.plot,this.plotOptions()).box;}
  start(e){
    if(this.mode==='zoom'&&this.drag){this.cancelDrag();return;}
    if(!this.mode||this.drag||![0,2].includes(e.button)||(this.mode==='zoom'&&this.figure.style===7))return;
    if(!this.navigationUsed){
      this.history[0].view={...this.view};
      this.history[0].subplot=this.subplot;
      this.history[0].imageLayout=this.historyImageLayout();
      this.history[0].cartesianLayout=this.cartesianLayout;
      this.history[0].sliceBookmark=this.sliceBookmark();
    }
    this.navigationUsed=true;
    const start=this.point(e),box=this.box();
    if(!this.axesNavigate||!withinAxes(start,box,this.figure.style))return;
    const style=this.figure.style;
    if(isImageStyle(style)&&(this.logAxes.x&&this.imageAutoscale.x||this.logAxes.y&&this.imageAutoscale.y))return;
    const contour=style===2||style===3;
    // Contour Pan uses the frozen data transform and stores its inverse
    // results as the new axis limits, including on an unscaled figure.
    const numeric=style===5||style===6||
      (contour&&(this.usesAutomaticCartesianLayout()||this.mode==='pan'||this.plot.contourAxisLimits||this.view.limits));
    const limits=numeric?cartesianViewLimits(cartesianLimits(this.plot),this.view):null;
    if(limits&&(limits[0]===limits[1]||limits[2]===limits[3]))return;
    this.canvas.setPointerCapture(e.pointerId);
    this.drag={start,view:{...this.view},subplot:this.subplot,imageLayout:this.imageHistoryLayout,
      imageAutoscale:{...this.imageAutoscale},sliceAutoscale:{...this.sliceAutoscale},
      box,button:e.button,limits,canvasHeight:this.canvas.height,
      cartesianLayout:this.cartesianLayout};
  }
  cancelDrag(){
    if(!this.drag)return;
    this.view=this.drag.view;this.subplot=this.drag.subplot;this.imageHistoryLayout=this.drag.imageLayout;
    this.cartesianLayout=this.drag.cartesianLayout;
    this.sliceAutoscale=this.drag.sliceAutoscale;
    this.imageAutoscale=this.drag.imageAutoscale;this.drag=null;this.draw();
  }
  zoomAxis(){return this.motionKey==='x'||this.motionKey==='y'?this.motionKey:null;}
  drawBand(p){
    if(!this.drag)return;
    this.draw();
    const {box,start}=this.drag;
    const axis=this.zoomAxis(),right=box.left+box.width,bottom=box.top+box.height;
    const left=axis==='y'?box.left:Math.max(box.left,Math.min(start.x,p.x));
    const top=axis==='x'?box.top:Math.max(box.top,Math.min(start.y,p.y));
    const width=Math.trunc((axis==='y'?right:Math.min(right,Math.max(start.x,p.x)))-left);
    const height=Math.trunc((axis==='x'?bottom:Math.min(bottom,Math.max(start.y,p.y)))-top);
    if(width<=0||height<=0)return;
    const x=Math.trunc(left),y=Math.trunc(top),ctx=this.canvas.getContext('2d');
    // WX draws a one-pixel XOR pen, including over colored parts of the plot.
    const edge=(x0,y0,w,h)=>{
      if(w<=0||h<=0)return;
      const pixels=ctx.getImageData(x0,y0,w,h);
      for(let i=0;i<pixels.data.length;i+=4){
        pixels.data[i]^=200;pixels.data[i+1]^=200;pixels.data[i+2]^=200;
      }
      ctx.putImageData(pixels,x0,y0);
    };
    edge(x,y,width,1);
    if(height>1)edge(x,y+height-1,width,1);
    edge(x,y+1,1,height-2);
    if(width>1)edge(x+width-1,y+1,1,height-2);
  }
  coord(p,box){
    const {width,height}=this.figure.grid,style=this.figure.style;
    if(style===7){
      const x=p.x-box.left-box.width/2,y=box.top+box.height/2-p.y;
      const radius=Math.min(box.width,box.height)/2;
      if(Math.hypot(x,y)>radius)return '';
      let theta=Math.atan2(y,x)/Math.PI;
      if(theta<0)theta+=2;
      const rmax=lineLimits(this.figure.lines)?.[3]??1;
      return `θ=${theta.toFixed(3)}π (${(theta*180).toFixed(3)}°), r=${(Math.hypot(x,y)*rmax/radius/this.view.scaleX).toFixed(3)}`;
    }
    const limits=this.view.limits;
    const u=(p.x-box.left)/box.width,v=(p.y-box.top)/box.height;
    const format=value=>Number.isNaN(value)?'nan':vectorNumber(value);
    const label=(x,y)=>`x=${format(x).padEnd(12)} y=${format(y).padEnd(12)}`;
    if(isImageStyle(style))return label(...imageCoordinates(this.plot,this.view,u,v,this.imageAutoscale));
    const nx=limits?u:(u-this.view.x)/this.view.scaleX;
    const ny=limits?v:(v-this.view.y)/this.view.scaleY;
    const [xmin,xmax,ymin,ymax]=limits??(cartesianLimits(this.plot)??[0,width-1,0,height-1]);
    let x=xmin+nx*(xmax-xmin),y=ymin+(1-ny)*(ymax-ymin);
    if(this.plot.logAxes?.x)x=this.plot.invalidLogAxes?.x?NaN:10**x;
    if(this.plot.logAxes?.y)y=this.plot.invalidLogAxes?.y?NaN:10**y;
    return label(x,y);
  }
  move(e){
    const p=this.pointer=this.point(e);
    if(this.drag){
      if(this.mode==='pan'){
        const key=this.motionKey;
        // A move back onto the press coordinate leaves the last view
        // in place, but the native toolbar still redraws it.
        if(p.x!==this.drag.start.x||p.y!==this.drag.start.y){
          const activeBox=this.box();
          const style=this.figure.style,image=isImageStyle(style);
          const view=image&&(this.logAxes.x||this.logAxes.y)?
            panImageLogView(this.drag,p,key,style,this.plot.grid,this.logAxes,activeBox):
            panView(this.drag,p,key,style,activeBox);
          const limits=this.drag.limits&&cartesianGestureLimits(this.drag,p,key,'pan',activeBox);
          if(view&&image){
            this.imageAutoscale={x:false,y:false};
            if(this.drag.view.flipY)view.flipY=true;
          }
          if(view){
            if(isSliceStyle(style))this.sliceAutoscale={x:false,y:false};
            this.view=limits?{...view,limits}:view;
          }
        }
        this.tightenCurrentSubplot();
        this.draw();
        return;
      }
      this.drawBand(p);
    }
    const box=this.box(),inside=withinAxes(p,box,this.figure.style);
    const coords=inside&&this.axesNavigate?this.coord(p,box):'';
    const mode=this.modeLabel();
    this.status.textContent=mode&&coords?mode+', '+coords:mode||coords;
    this.canvas.style.cursor=inside&&this.mode==='zoom'?'crosshair':inside&&this.mode==='pan'?'move':'default';
  }
  end(e){
    if(!this.drag)return;
    const drag=this.drag;this.drag=null;
    let imageLayout;
    if(this.mode==='zoom'){
      const end=this.point(e),image=isImageStyle(this.figure.style),axis=this.zoomAxis();
      const view=image&&(this.logAxes.x||this.logAxes.y)?
        zoomImageLogView(drag,end,axis,this.plot.grid,this.logAxes):zoomView(drag,end,axis);
      if(!view){this.draw();return;}
      // WX queues its redraw before saving the history entry. The new
      // limits are recorded along with the axes position before that draw.
      if(image&&this.plot.logAxes)imageLayout=this.historyImageLayout();
      if(image){
        if(axis!=='y')this.imageAutoscale.x=false;
        if(axis!=='x')this.imageAutoscale.y=false;
        if(drag.view.flipY)view.flipY=true;
      }
      const contour=this.figure.style===2||this.figure.style===3;
      // Keep the contour bounds in data coordinates so layout and AGG
      // use the same limits after a rectangle zoom.
      const limits=cartesianGestureLimits(drag,end,axis,'zoom')??
        (contour?cartesianViewLimits(cartesianLimits(this.plot),view):null);
      this.view=limits?{...view,limits}:view;
      if(isSliceStyle(this.figure.style)){
        if(axis!=='y')this.sliceAutoscale.x=false;
        if(axis!=='x')this.sliceAutoscale.y=false;
      }
      if(!this.usesAutomaticCartesianLayout())this.tightenCurrentSubplot();
    }
    this.remember(this.mode==='pan'||this.usesAutomaticCartesianLayout(),this.subplot??this.cartesianLayout,null,imageLayout);
  }
  toggleScale(axis){
    if(this.figure.style===7||!this.pointer||
      !withinAxes(this.pointer,this.box(),this.figure.style))return;
    const enabled=!this.logAxes[axis],next={...this.logAxes,[axis]:enabled};
    if(isImageStyle(this.figure.style)){
      this.imageHistoryLayout=null;
      // Automatic image limits collapse to a single positive endpoint
      // under log scale. Once equal, the old downward Y axis is no longer
      // inverted, so autoscaling back to linear makes Y increase upward.
      if(axis==='y'&&!enabled&&this.imageAutoscale.y)this.view={...this.view,flipY:true};
      this.logAxes=next;
      this.plot=scaleImageFigure(this.figure,next);
      this.draw();
      return;
    }
    const active=this.plot.logAxes??{x:false,y:false};
    // WX assigns the scale before autoscaling, then updates the transform
    // once the limits are valid. A failed scale key leaves the old transform
    // and bitmap available, and the next press switches the scale back.
    if(active[axis]===enabled){
      this.logAxes=next;
      this.draw();
      // The first PNG after recovery still uses the previous subplot.
      this.retainSlicePrintLayout=true;
      return;
    }
    let plot;
    try {plot=scaleCartesianFigure(this.figure,next,axis);}
    catch(error){
      if(!(error instanceof NonpositiveLogDataError))throw error;
      this.logAxes=next;
      console.error(error.name+': '+error.message);
      return;
    }
    const previous=cartesianLimits(this.plot);
    const {width,height}=this.canvas;
    if(isSliceStyle(plot.style)&&enabled&&this.view.limits&&this.usesAutomaticCartesianLayout()){
      this.sliceLinearLayout={width,height,limits:this.view.limits,layout:this.cartesianLayout};
    }
    // Measure restored linear ticks against the preceding logarithmic layout.
    const linearSlice=isSliceStyle(plot.style)&&!plot.logAxes;
    const previousLayout=linearSlice?this.currentSubplot():null;
    const index=axis==='x'?0:2;
    const convert=view=>{
      if(this.plot.invalidLogAxes?.[axis])return view;
      const navigated=view.limits||view.x!==0||view.y!==0||view.scaleX!==1||view.scaleY!==1;
      if(!navigated)return view;
      const limits=cartesianViewLimits(previous,view).slice(),fallback=cartesianLimits(plot);
      const [a,b]=limits.slice(index,index+2);
      // Rectangular zoom with an axis lock only turns autoscaling off for
      // the selected axis. A later scale change still autosizes the other.
      if(isSliceStyle(plot.style)&&this.sliceAutoscale[axis]){
        limits.splice(index,2,...fallback.slice(index,index+2));
      }else if(enabled&&(!(a>0)||!(b>0))){
        limits.splice(index,2,a>0?Math.log10(a):fallback[index],b>0?Math.log10(b):fallback[index+1]);
      }else{
        limits.splice(index,2,...[a,b].map(n=>enabled?Math.log10(n):10**n));
      }
      return {...view,limits};
    };
    this.view=convert(this.view);
    if(!isSliceStyle(plot.style))
      this.history=this.history.map(entry=>({...entry,view:convert(entry.view)}));
    this.logAxes=next;
    this.plot=plot;
    if(previousLayout&&this.usesAutomaticCartesianLayout()){
      const saved=this.sliceLinearLayout,limits=cartesianViewLimits(cartesianLimits(plot),this.view);
      // Reuse the pre-toggle rectangle when the log round trip returns
      // to the same data ranges, allowing for the inverse log rounding.
      if(saved&&saved.width===width&&saved.height===height&&
        saved.limits.every((value,i)=>Math.abs(limits[i]-value)<=8*Number.EPSILON*Math.max(1,Math.abs(value)))){
        this.cartesianLayout=saved.layout;
      }else{
        const layoutView=this.sliceAutoscale[axis]?this.view:undefined;
        this.cartesianLayout=tightenCartesianLayout(width,height,plot,previousLayout,false,layoutView);
      }
    }
    if(linearSlice)this.sliceLinearLayout=null;
    this.draw();
    const mode=this.modeLabel(),coords=this.axesNavigate?this.coord(this.pointer,this.box()):'';
    this.status.textContent=mode&&coords?mode+', '+coords:mode||coords;
  }
  key(e){
    // WX attaches the most recent key press to mouse events and clears it
    // on every release. Control and Alt prefix the native key name.
    this.motionKey=null;
    if(!e.altKey&&!e.ctrlKey&&!e.metaKey){
      if(e.key==='Shift')this.motionKey='shift';
      else if(!e.shiftKey&&/^[xy]$/i.test(e.key))this.motionKey=e.key.toLowerCase();
    }
    if((e.ctrlKey||e.metaKey)&&e.key==='w'){e.preventDefault();this.close();return;}
    // The original WX manager inherits the no-op fullscreen handler.
    // Keep Ctrl+F on a focused figure from launching the browser's Find UI.
    if(e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key==='f'){e.preventDefault();return;}
    if(e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key==='s'){e.preventDefault();this.save_figure();return;}
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    // The Windows WX canvas does not dispatch the physical arrow keys
    // to toolbar history, despite the generic matplotlib keymap.
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();return;}
    if(e.key==='s'){e.preventDefault();this.save_figure();}
    else if(['h','r','Home'].includes(e.key)){e.preventDefault();this.home();}
    else if(['c','Backspace'].includes(e.key)){e.preventDefault();this.back();}
    else if(e.key==='v')this.forward();
    else if(e.key==='p')this.pan();else if(e.key==='o')this.zoom();
    else if(e.key==='l')this.toggleScale('y');else if(e.key==='k'||e.key==='L')this.toggleScale('x');
    else if(/^[1-9a]$/.test(e.key)&&this.pointer&&withinAxes(this.pointer,this.box(),this.figure.style)){
      // RVIN creates one axes per figure, so only 1 and "all axes"
      // select an existing axes. 0 is not an axes selector.
      this.axesNavigate=e.key==='1'||e.key==='a';
    }
  }
  configure_subplots(){
    const offset=(document.querySelectorAll('.subplot-tool[open]').length%8)*28;
    const serial=++subplotSerial;
    const {dlg,body}=dialog('Configure subplots');
    dlg.classList.add('subplot-tool');dlg.setAttribute('aria-label','Configure subplots');
    const current=()=>this.currentSubplot();
    const initial={...current()},settings={...initial},controls={};
    const redraw=changes=>{
      this.subplot=tightenSubplot(this.canvas.width,this.canvas.height,this.plot,this.view,{...current(),...changes});
      this.imageHistoryLayout=null;
      this.draw();
    };
    const update=(name,value)=>{
      settings[name]=value;controls[name].input.value=value;controls[name].output.value=value.toFixed(2);
    };
    for(const name of ['left','bottom','right','top','wspace','hspace']) {
      const input=document.createElement('input'),output=document.createElement('output');
      input.type='range';input.min=0;input.max=1;input.step='any';
      input.id='subplot_'+name;if(document.getElementById(input.id))input.id+='_'+serial;
      output.htmlFor.add(input.id);controls[name]={input,output};field(body,name,input);input.after(output);
      update(name,initial[name]);
      input.addEventListener('input',()=>guard(()=>{
        // The independent tool remains visible after its target closes
        // but no longer accepts changes to the draft.
        if(!this.win.isConnected){input.value=settings[name];return;}
        let value=+input.value;
        if((['left','bottom','wspace','hspace'].includes(name)&&value===1)||(['right','top'].includes(name)&&value===0))value=settings[name];
        if((name==='left'&&value>=settings.right)||(name==='right'&&value<=settings.left)||
           (name==='bottom'&&value>=settings.top)||(name==='top'&&value<=settings.bottom))value=settings[name];
        if(value===settings[name]){input.value=value;return;}
        update(name,value);redraw({[name]:value});
      }));
    }
    const actions=document.createElement('div'),reset=document.createElement('button'),close=document.createElement('button');
    actions.className='actions';reset.textContent='Reset';close.textContent='Close';
    reset.addEventListener('click',()=>guard(()=>{
      if(!this.win.isConnected)return;
      const changes={};
      for(const [name,value] of Object.entries(initial))if(value!==settings[name]){changes[name]=value;update(name,value);}
      if(Object.keys(changes).length)redraw(changes);
    }));
    close.addEventListener('click',()=>dlg.close());actions.append(reset,close);body.append(actions);
    dlg.show();
    placeSubplotTool(dlg,offset);
  }
  save_figure(){
    const {dlg,body}=dialog('Save to file');
    const form=document.createElement('form'),filename=document.createElement('input'),format=document.createElement('select');
    filename.id='save_name';filename.value=`figure_${this.number}`;format.id='save_type';
    dlg.setAttribute('aria-label','Save to file');
    for(const [label,extensions]of formats){const option=document.createElement('option');option.value=extensions[0];option.textContent=`${label} (${extensions.map(ext=>'*.'+ext).join(';')})`;format.append(option);}format.value='png';
    field(form,'File name:',filename);field(form,'Save as type:',format);
    format.addEventListener('change',()=>{
      const suffix=figureSuffix(filename.value);
      if(knownSaveSuffixes.has(suffix.toLowerCase()))filename.value=filename.value.slice(0,-suffix.length-1);
    });
    const actions=document.createElement('div'),save=document.createElement('button'),cancel=document.createElement('button');
    actions.className='actions';save.type='submit';save.textContent='Save';cancel.type='button';cancel.textContent='Cancel';
    cancel.addEventListener('click',()=>dlg.close());
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      let name=filename.value;
      if(save.disabled||!name)return;
      save.disabled=true;
      try {
        if(!knownSaveSuffixes.has(figureSuffix(name).toLowerCase()))name+='.'+format.value;
        const extension=figureSuffix(name),type=['svg','pdf','ps','eps','png'].includes(extension)?extension:format.value;
        const canvas=document.createElement('canvas');canvas.width=this.canvas.width;canvas.height=this.canvas.height;
        const figure=this.plotOptions(),postscript=type==='ps'||type==='eps',pgf=type==='pgf';
        const raster=!['svg','svgz','pdf','eps','ps','pgf'].includes(type);
        let adjustedVector=null;
        if(this.subplot){
          if(raster){
            this.subplot=tightenSubplot(canvas.width,canvas.height,this.plot,this.view,this.subplot);
            figure.subplot=this.subplot;
          }else{
            const backend=postscript?'ps':pgf?'pgf':type==='pdf'?'pdf':true;
            const width=canvas.width*72/this.plot.dpi,height=canvas.height*72/this.plot.dpi;
            adjustedVector=tightenSubplot(width,height,this.plot,this.view,this.subplot,backend);
            const options={view:this.view,vector:backend};
            const actual=figureBoxes(width,height,this.plot,{...options,subplot:adjustedVector}).box;
            const automatic=figureBoxes(width,height,this.plot,options).box;
            // Avoid an extra fractional-coordinate round trip when the
            // tight pass returned the same rectangle as the automatic one.
            const same=Object.keys(actual).every(k=>
              Math.abs(actual[k]-automatic[k])<=8*Number.EPSILON*Math.max(width,height));
            figure.subplot=same?null:adjustedVector;
          }
        }
        const automaticImagePrint=raster&&!this.subplot&&this.imageHistoryLayout;
        if(automaticImagePrint){
          this.tightenCurrentSubplot();
          figure.subplot=this.imageHistoryLayout;
        }
        let printLayout=null;
        if(this.figure.style===7&&!this.subplot&&(postscript||pgf||raster&&this.polarPrintLayout)){
          const previous=this.polarPrintLayout??initialPolarPrintLayout(canvas.width,canvas.height,this.figure.dpi,this.polarSettled,pgf?'pgf':'ps');
          printLayout=this.polarLayoutPass(previous,pgf?'pgf':postscript);
          figure.subplot=printLayout;
        }else if(!raster&&!this.subplot)figure.subplot=null;
        const pendingScale=this.logAxes.x!==!!this.plot.logAxes?.x||this.logAxes.y!==!!this.plot.logAxes?.y;
        const retainPrintLayout=raster&&(pendingScale||this.retainSlicePrintLayout);
        const cartesianPrint=!retainPrintLayout&&figure.cartesianLayout&&(raster||!this.navigationUsed&&
          (pgf||postscript&&(this.plot.style===2||this.plot.style===3)));
        if(cartesianPrint)
          figure.cartesianLayout=tightenCartesianLayout(canvas.width,canvas.height,this.plot,figure.cartesianLayout,pgf?'pgf':postscript?'ps':false,this.view);
        else if(!retainPrintLayout)figure.cartesianLayout=null;
        if(raster)render(canvas,this.plot,{...figure,rasterImageMetrics:true});
        const blob=await encode(canvas,type,name,figure);
        // The layout left by the first raster print seeds the next
        // pointer transform, even if the axes labels are hidden.
        const firstImagePrint=raster&&isImageStyle(this.figure.style)&&!this.rasterImageMetrics;
        if(firstImagePrint)this.rasterImageMetrics=true;
        // After the first print pass, later draws use the converged polar
        // text margins rather than the calibrated startup layout.
        this.polarSettled=true;
        this.polarPrintLayout=printLayout?this.polarLayoutPass(printLayout):null;
        if(adjustedVector){
          // WX redraws on screen from the layout left by the print pass.
          // That redraw also seeds the next edit or export.
          this.subplot=tightenSubplot(canvas.width,canvas.height,this.plot,this.view,adjustedVector);
          this.draw();
        }else if(automaticImagePrint){
          this.tightenCurrentSubplot();
          this.settleImageLayout();
          this.draw();
        }else if(cartesianPrint){
          this.cartesianLayout=tightenCartesianLayout(canvas.width,canvas.height,this.plot,figure.cartesianLayout,false,this.view);
          this.draw();
        }else if(firstImagePrint)this.draw();
        else if(this.polarPrintLayout)render(this.canvas,this.plot,this.plotOptions());
        this.retainSlicePrintLayout=false;
        download(blob,name);dlg.close();
      }catch(e){message(e.message);}
      finally{save.disabled=false;}
    });actions.append(save,cancel);form.append(actions);body.append(form);dlg.showModal();filename.focus();filename.select();
  }
}
