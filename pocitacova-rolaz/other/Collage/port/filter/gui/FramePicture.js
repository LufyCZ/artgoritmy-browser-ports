import {element,button} from './Dialogs.js';
import {PanelPicture} from './PanelPicture.js';
import {swingWheelDistance} from '../../../../../../_runtime/swing-wheel.mjs';

// Metal's internal frame keeps the grabbed title point inside the desktop.
const clamp=(value,min,max)=>Math.min(Math.max(value,min),max);
const MIN_WIDTH=127,MIN_HEIGHT=34;
const KEY_STEP=10,KEY_VISIBLE=3;

export class FramePicture{
 constructor(pic,frameMain,title){this.frameMain=frameMain;this.picture=null;this.undo=true;this.minimized=false;
 this.el=element('section',{class:'pictureWindow',ariaLabel:title,style:{width:Math.min(frameMain.desktop.clientWidth,pic.width+40)+'px',height:Math.min(frameMain.desktop.clientHeight,pic.height+40)+'px'}});
 this.el.tabIndex=-1;
 this.iconButton=button('_',()=>this.toggleIcon(),{ariaLabel:'Minimize'});
 this.maxButton=button('□',()=>this.maximize(),{ariaLabel:'Maximize'});
 const name=element('span',{text:title}),bar=element('div',{class:'windowTitle'},[name,this.iconButton,this.maxButton,button('×',()=>this.dispose(),{ariaLabel:'Close image'})]);
 const panel=element('div',{class:'picturePanel',style:{width:pic.width+'px',height:pic.height+'px'}});this.panelPicture=new PanelPicture(panel);this.panelPicture.updateView(pic);
 const scroll=element('div',{class:'pictureScroll'},[panel]);
 scroll.addEventListener('wheel',e=>{
   if(e.defaultPrevented||e.ctrlKey)return;
   const mode=e.deltaMode;
   const horizontal=e.shiftKey||!e.deltaY||scroll.scrollHeight<=scroll.clientHeight;
   const delta=horizontal?(e.deltaX||e.deltaY):e.deltaY;
   if(!delta||horizontal&&scroll.scrollWidth<=scroll.clientWidth)return;
   e.preventDefault();
   const step=swingWheelDistance(mode,delta,horizontal?scroll.clientWidth:scroll.clientHeight);
   if(horizontal)scroll.scrollLeft+=step;
   else scroll.scrollTop+=step;
 },{passive:false});
 this.el.append(bar,scroll);frameMain.windows.append(this.el);
 bar.addEventListener('dblclick',e=>{if(!e.target.closest('button')&&!this.resizeEdge(e))this.maximize();});
 this.el.addEventListener('pointerdown',e=>{
   frameMain.select(this);
   if(!e.isPrimary||e.button!==0||this.drag||this.minimized||this.saved||e.target.closest('button'))return;
   const edge=this.resizeEdge(e);
   if(!edge&&!bar.contains(e.target))return;
   const handle=edge?this.el:bar;
   const {offsetLeft:x,offsetTop:y,offsetWidth:w,offsetHeight:h}=this.el;
   this.drag={id:e.pointerId,x,y,w,h,px:e.clientX,py:e.clientY,edge};
   handle.setPointerCapture(e.pointerId);
   e.preventDefault();
 });
 this.el.addEventListener('pointermove',e=>{
   if(this.drag?.id===e.pointerId)this.dragTo(e);
   else this.el.style.cursor=this.cursor(this.resizeEdge(e));
 });
 this.el.addEventListener('lostpointercapture',e=>{
   if(this.drag?.id!==e.pointerId)return;
   this.drag=null;
   this.el.style.cursor=this.cursor(this.resizeEdge(e));
 });
 frameMain.frames.push(this);frameMain.select(this);
 }
 resizeEdge(e){
   if(this.minimized||this.saved||e.target.closest('button'))return '';
   const bounds=this.el.getBoundingClientRect();
   const x=e.clientX-bounds.left,y=e.clientY-bounds.top;
   if(x<0||y<0||x>=bounds.width||y>=bounds.height)return '';
   const edge=5,corner=16;
   if(y<edge||y>=bounds.height-edge)
     return (y<edge?'n':'s')+(x<corner?'w':x>=bounds.width-corner?'e':'');
   if(x<edge||x>=bounds.width-edge)
     return (y<corner?'n':y>=bounds.height-corner?'s':'')+(x<edge?'w':'e');
   return '';
 }
 cursor(edge){return edge?edge+'-resize':'';}
 dragTo(e){
   const {x,y,w,h,px,py,edge}=this.drag;
   const dx=e.clientX-px,dy=e.clientY-py;
   const {clientWidth:width,clientHeight:height}=this.frameMain.windows;
   if(!edge){
     const desktop=this.frameMain.windows.getBoundingClientRect();
     const left=x+clamp(e.clientX,desktop.left+1,desktop.right-1)-px;
     const top=y+clamp(e.clientY,desktop.top+1,desktop.bottom-1)-py;
     Object.assign(this.el.style,{left:left+'px',top:top+'px'});
     return;
   }
   let left=x,top=y,right=x+w,bottom=y+h;
   if(edge.includes('w'))left=clamp(x+dx,0,right-MIN_WIDTH);
   if(edge.includes('n'))top=clamp(y+dy,0,bottom-MIN_HEIGHT);
   if(edge.includes('e'))right=clamp(right+dx,left+MIN_WIDTH,Math.max(left+MIN_WIDTH,width));
   if(edge.includes('s'))bottom=clamp(bottom+dy,top+MIN_HEIGHT,Math.max(top+MIN_HEIGHT,height));
   Object.assign(this.el.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
 }
 keyboardBounds(direction,resize,shrink){
   const horizontal=direction==='ArrowLeft'||direction==='ArrowRight';
   const leading=direction==='ArrowLeft'||direction==='ArrowUp';
   const position=horizontal?'left':'top',extent=horizontal?'width':'height';
   const el=this.el,desktop=this.frameMain.windows;
   let start=horizontal?el.offsetLeft:el.offsetTop;
   let size=horizontal?el.offsetWidth:el.offsetHeight;
   const limit=horizontal?desktop.clientWidth:desktop.clientHeight;
   const minimum=horizontal?MIN_WIDTH:MIN_HEIGHT;
   if(!resize){
     if(shrink)return;
     start=leading?Math.max(KEY_VISIBLE-size,start-KEY_STEP):Math.min(limit-KEY_VISIBLE,start+KEY_STEP);
     el.style[position]=start+'px';
     return;
   }
   if(!shrink){
     if(leading)start-=KEY_STEP;
     size+=KEY_STEP;
   }else{
     // Keep the opposite edge fixed and at least three pixels on the desktop.
     let delta=Math.min(KEY_STEP,size-minimum);
     if(leading)delta=Math.min(delta,start+size-KEY_VISIBLE);
     else{
       delta=Math.min(delta,limit-KEY_VISIBLE-start);
       start+=delta;
     }
     size-=delta;
   }
   Object.assign(el.style,{[position]:start+'px',[extent]:size+'px'});
 }
 toggleIcon(fromKeyboard=false){
   const main=this.frameMain;
   this.minimized=!this.minimized;
   this.el.classList.toggle('minimized',this.minimized);
   this.iconButton.setAttribute('aria-label',this.minimized?'Restore':'Minimize');
   this.iconButton.textContent=this.minimized?'↗':'_';
   if(this.minimized){
     main.icons.append(this.el);
     if(fromKeyboard){
       main.sendToBack(this);
       // Metal removes the frame from an already-cached order before appending its icon.
       if(main.windowCycle)main.windowCycle=main.documentStack().filter(f=>f!==this);
       main.cycleWindow(true);
       if(main.selected===this)this.el.focus({preventScroll:true});
       return;
     }
     main.windowCycle=null;
     // Java 8 keeps the current picture selected when no other picture
     // is visible, so Save and history must not depend on visibility.
     if(main.selected===this)main.select(main.nextDocument(this,false)||this);
   }else{
     main.windows.append(this.el);
     main.select(this,{raise:true});
   }
 }
 maximize(){
   if(this.minimized){this.toggleIcon();return;}
   if(this.saved){Object.assign(this.el.style,this.saved);this.saved=null;}
   else{
     const {left,top,width,height}=this.el.style;
     this.saved={left,top,width,height};
     Object.assign(this.el.style,{left:'0px',top:'0px',width:'100%',height:'100%'});
   }
   this.el.classList.toggle('maximized',!!this.saved);
   this.el.style.cursor='';
   this.maxButton.setAttribute('aria-label',this.saved?'Restore window size':'Maximize');
   this.maxButton.textContent=this.saved?'❐':'□';
 }
 setPicture(pic){this.undo=true;this.picture=this.panelPicture.getPicture();this.panelPicture.updateView(pic);this.frameMain.internalFrameChanged();}
 getPicture(){return this.panelPicture.getPicture();}
 showOriginalPicture(){const old=this.undo;this.setPicture(this.picture);this.undo=!old;this.frameMain.internalFrameChanged();}
 dispose(){
   const main=this.frameMain;
   this.el.remove();
   main.frames=main.frames.filter(f=>f!==this);
   main.windowCycle=null;
   if(main.selected===this)main.select(main.nextDocument(this));
 }
}
