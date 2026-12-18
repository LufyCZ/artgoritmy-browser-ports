// Based on the bundled QtColorLine, Copyright (C) 2012 Nokia Corporation.
import {el} from '../../gui/widgets.mjs';
import {clamp,qRound} from '../../core/utils.mjs';
import {rgba} from '../../qt/color.mjs';
import {brushSampler,sourceOver} from '../../qt/raster.mjs';

const indicatorSize=22;
const inset=4;
const square=20;
const frame=[0,0,0,38];
const sunkenFrame=[[130,135,144,255],[255,255,255,255]];

export class QtColorLine {
  constructor(change){
    this.change=change;
    this.position=0;
    this.element=el('canvas',{class:'color-line',width:163,height:22,role:'slider',tabIndex:0,'aria-valuemin':'0'});
    const line=this.element;

    line.onpointerdown=e=>{
      if(e.button||this.disabled)return;
      const {x,left}=this.geometry(e);
      // A single click on the track does not change Qt's component value.
      if(x<left||x>=left+indicatorSize)return;
      e.preventDefault();
      this.drag={offset:left-x};
      line.focus();
      line.setPointerCapture(e.pointerId);
      this.draw();
    };
    line.onpointermove=e=>{
      if(!this.drag||!(e.buttons&1))return;
      const {x,field}=this.geometry(e);
      this.move((x+this.drag.offset)/field);
    };
    const release=()=>{this.drag=null;this.draw();};
    line.onpointerup=e=>{if(e.button===0)release();};
    line.onpointercancel=release;
    line.ondblclick=e=>{
      if(e.button||this.disabled)return;
      const {x,left,field}=this.geometry(e);
      if(x>=left&&x<left+indicatorSize)return;
      // Qt's double-click to the right skips 20 pixels, whereas a handle
      // drag uses its actual press offset in the 22-pixel indicator.
      this.move((x-(x>=left+indicatorSize?indicatorSize-2:0))/field);
    };
    line.onkeydown=e=>{
      if(this.disabled)return;
      const next={
        ArrowLeft:this.position-1/65535, ArrowDown:this.position-1/65535,
        ArrowRight:this.position+1/65535, ArrowUp:this.position+1/65535,
        Home:0, End:1,
      }[e.key];
      if(next===undefined)return;
      e.preventDefault();
      this.move(next);
    };
  }
  geometry(event){
    const bounds=this.element.getBoundingClientRect(),width=qRound(bounds.width);
    return {
      x:qRound(event.clientX)-qRound(bounds.left),
      left:qRound((width-indicatorSize)*this.position),
      field:Math.max(1,width-indicatorSize+1),
    };
  }
  draw(){
    const canvas=this.element;
    if(this.disabled||!this.paint)return;
    const {colors,handle,checkered}=this.paint;
    const {width,height}=canvas,field=width-indicatorSize+1;
    const left=qRound((width-indicatorSize)*this.position),right=left+indicatorSize;
    const originX=Math.trunc((width%square+square)/2),originY=Math.trunc((height%square+square)/2);
    const stops=colors.map((color,i)=>({pos:i/(colors.length-1),color}));
    const sampler=brushSampler({gradient:{
      type:0,spread:0,coordinateMode:0,start:{x:0,y:0},
      // The hue pixmap advances over an extra sample before reaching red.
      end:{x:field+Number(colors.length===7),y:0},stops,
    }},field,1,undefined,null,true);
    const ramp=Array.from({length:field},(_,x)=>{
      const color=sampler(x+.5,.5),alpha=color[3];
      if(!alpha||alpha===255)return color;
      // QPainter first writes the ramp to a straight ARGB32 image.
      // Converting that pixmap for painting premultiplies the stored bytes again.
      const inverse=Math.trunc(0xff0000/alpha);
      return [...color.slice(0,3).map(v=>(v*inverse)>>>16),alpha];
    });
    const ink=rgba(handle),context=canvas.getContext('2d',{alpha:false});
    const image=context.createImageData(width,height),pixels=image.data;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=(y*width+x)*4;
      const u=x-left,track=u<0||x>=right;
      const depth=Math.min(u,right-1-x,y,height-1-y);
      const edge=depth===0,center=depth>=inset;
      const checker=(Math.floor((x-originX)/square)+Math.floor((y-originY)/square))&1;
      const paper=checkered&&(track||edge||center)?255*(1-checker):240;
      pixels[i]=pixels[i+1]=pixels[i+2]=paper;
      pixels[i+3]=255;
      if(track)sourceOver(pixels,i,ramp[x<left?x:x-indicatorSize+1]);
      else if(this.drag&&depth<sunkenFrame.length)pixels.set(sunkenFrame[depth],i);
      else if(edge||center){
        sourceOver(pixels,i,ink);
        if(depth===inset)sourceOver(pixels,i,frame);
      }
    }
    context.putImageData(image,0,0);
  }
  move(value){
    this.position=clamp(value,0,1);
    this.applying=true;
    try{this.change(this.position);}finally{this.applying=false;}
    this.draw();
  }
  setState({position,name,value,max,colors,handle,checkered,disabled}){
    if(!this.drag&&!this.applying)this.position=clamp(position,0,1);
    this.disabled=disabled;
    const line=this.element;
    line.title=name;
    line.tabIndex=disabled?-1:0;
    line.setAttribute('aria-label',name);
    line.setAttribute('aria-valuemax',String(max));
    line.setAttribute('aria-valuenow',String(value));
    line.setAttribute('aria-disabled',String(disabled));
    this.paint={colors,handle,checkered};
    this.draw();
  }
}
