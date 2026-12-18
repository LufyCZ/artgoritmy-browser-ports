import {drawGdiEllipse,drawGdiEllipseOutline,drawWideEllipseFootprint} from './gdi-ellipse.mjs';
import {Bitmap,Round,div,clamp,line} from './primitives.mjs';
import {Extended,blendDouble} from './extended.mjs';
export function mergeSelection(dest,source,mode) {
  for(let i=0;i<dest.pixels.length;i++){const a=dest.pixels[i]&255,b=source.pixels[i]&255,v=mode===1?b:mode===2?clamp(a+b):clamp(a-b);dest.pixels[i]=v*0x10101;}
}
export function RGBtoHSV(c) {
  const r=(c&255)/255,g=(c>>>8&255)/255,b=(c>>>16&255)/255,max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,s=max===0?0:delta/max;
  // shortcut: hue of an achromatic pixel is an uninitialized local in the binary; use zero until its native stack state can be established.
  let h=0;if(s!==0){h=(max===r?(g-b)/delta:max===g?(b-r)/delta+2:(r-g)/delta+4)*60;while(h<0)h+=360;}
  return [Round(h),Round(s*100),Round(max*100)];
}
export function colorIntensity(values,reference,tolerances,smooth,hsv=false) {
  const differences=values.map((v,i)=>Math.abs(v-reference[i]));
  if(differences.some((v,i)=>v>tolerances[i]))return 0;
  const channels=differences.map((d,i)=>{const inner=div(tolerances[i]*smooth,100);return d<=inner?255:255-Round((d-inner)*255/(tolerances[i]-inner));});
  return Math.max(hsv?0:1,Math.min(255,hsv?Round(channels.reduce((a,b)=>a+b)/3):div(channels.reduce((a,b)=>a+b),3)));
}
export function colorRange(image,color,tolerances,smooth,hsv=false) {
  const out=new Bitmap(image.width,image.height,0),reference=hsv?RGBtoHSV(color):[color&255,color>>>8&255,color>>>16&255];
  for(let i=0;i<image.pixels.length;i++){const c=image.pixels[i],values=hsv?RGBtoHSV(c):[c&255,c>>>8&255,c>>>16&255];out.pixels[i]=colorIntensity(values,reference,tolerances,smooth,hsv)*0x10101;}return out;
}
export function FloodFill4(image,x,y,tolerance,smooth) {
  const steps=floodFillSteps(image,x,y,tolerance,smooth);
  let step=steps.next();
  while(!step.done)step=steps.next();
  return step.value;
}
export function* floodFillSteps(image,x,y,tolerance,smooth) {
  const {width,height,pixels}=image;
  const mask=new Bitmap(width,height,0);
  if(x<0||y<0||x>=width||y>=height)return mask;

  const color=image.get(x,y);
  const reference=[color&255,color>>>8&255,color>>>16&255];
  const tolerances=[tolerance,tolerance,tolerance];
  const visited=new Uint8Array(pixels.length);
  const queue=[];
  function enqueue(offset) {
    if(visited[offset])return;
    visited[offset]=1;
    queue.push(offset);
  }
  // The starting pixel determines which directions the original queues.
  const right=x<width-1,left=x>0,down=y<height-1,up=y>0;
  enqueue(y*width+x);
  let first=0;
  while(first<queue.length){
    const end=first+4096;
    for(;first<end&&first<queue.length;first++){
      const offset=queue[first],column=offset%width,color=pixels[offset];
      const value=colorIntensity([color&255,color>>>8&255,color>>>16&255],reference,tolerances,smooth);
      if(!value)continue;
      mask.pixels[offset]=value*0x10101;
      if(right&&column<width-1)enqueue(offset+1);
      if(left&&column>0)enqueue(offset-1);
      if(down&&offset<pixels.length-width)enqueue(offset+width);
      if(up&&offset>=width)enqueue(offset-width);
    }
    if(first<queue.length){
      if(first>=queue.length-first){queue.splice(0,first);first=0;}
      yield;
    }
  }
  return mask;
}
export function polygon(bitmap,points,color) {
  if(points.length<3)return;
  const minY=Math.max(0,Math.min(...points.map(p=>p.y))),maxY=Math.min(bitmap.height,Math.max(...points.map(p=>p.y)));
  for(let y=minY;y<maxY;y++){
    const crossings=[];for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[j],b=points[i];if(a.y<=y&&b.y>y||b.y<=y&&a.y>y)crossings.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y));}
    crossings.sort((a,b)=>a-b);for(let i=0;i+1<crossings.length;i+=2)bitmap.rectangle(Math.ceil(crossings[i]),y,Math.ceil(crossings[i+1]),y+1,color);
  }
  const paint=(x,y)=>bitmap.set(x,y,color);
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    cosmeticLine(a.x,a.y,b.x,b.y,paint);
  }
}
export function shapeSelection(width,height,kind,start,end,smooth,zoom=1) {
  const out=new Bitmap(width,height,0),halfX=div(Math.abs(end.x-start.x),2),halfY=div(Math.abs(end.y-start.y),2);
  let dx=(halfX-Round(halfX*smooth/100))/127,dy=(halfY-Round(halfY*smooth/100))/127;
  const pen=Round(Math.max(dx,dy)+.5),offset=pen>1?div(pen,2):0;
  const ox=end.x<start.x?-offset:offset,oy=end.y<start.y?-offset:offset;
  if(end.x<start.x)dx=-dx;if(end.y<start.y)dy=-dy;
  const gdiEllipse=kind==='ellipse'&&pen<=1;
  const hardEllipse=gdiEllipse&&dx===0&&dy===0;
  const scale=Extended.double(zoom);
  const axis=(first,last,delta,bias)=>{
    const from=Extended.integer(first),to=Extended.integer(last);
    const innerTo=Extended.integer(last+1),step=Extended.double(delta),offset=Extended.integer(bias);
    return (i,fill)=>{
      // Delphi stores the feather step as a Double, then keeps the
      // multiply, additions and zoom division in x87 registers.
      const drift=step.mul(i);
      let a=from.add(drift),b=(fill?to:innerTo).sub(drift);
      if(!fill){a=a.add(offset);b=b.sub(offset);}
      return [a.div(scale).round(),b.div(scale).round()];
    };
  };
  const horizontal=axis(start.x,end.x,dx,ox),vertical=axis(start.y,end.y,dy,oy);
  const draw=(i,fill)=>{
    const step=Extended.integer(i),[l,r]=horizontal(step,fill),[t,b]=vertical(step,fill);
    const color=(1+i*2)*0x10101;
    if(kind==='ellipse'){
      const bounds=[Math.min(l,r),Math.min(t,b),Math.max(l,r),Math.max(t,b)];
      // The brush is painted along with the cosmetic pen in the
      // original. A stroke-only loop leaves holes between feather steps.
      if(fill||gdiEllipse)drawGdiEllipse(out,...bounds,fill?0xffffff:color);
      else drawWideEllipseFootprint(out,...bounds,color,pen);
    }
    else if(fill)out.rectangle(Math.min(l,r),Math.min(t,b),Math.max(l,r),Math.max(t,b),0xffffff);
    else shapeOutline(out,kind,l,t,r,b,color,Math.max(1,pen),true);
  };
  for(let i=hardEllipse?126:0;i<127;i++)draw(i,false);draw(127,true);return out;
}
export function shapeOutline(bitmap,kind,l,t,r,b,color,width=1,paintInterior=false) {
  [l,r]=[Math.min(l,r),Math.max(l,r)];[t,b]=[Math.min(t,b),Math.max(t,b)];
  if(kind==='ellipse'){
    const outer=new Bitmap(bitmap.width,bitmap.height,0),inner=new Bitmap(bitmap.width,bitmap.height,0),lo=div(width,2),hi=width-lo-1;
    outer.ellipse(l-lo,t-lo,r+hi,b+hi,1);inner.ellipse(l+hi+1,t+hi+1,r-lo-1,b-lo-1,1);
    for(let i=0;i<bitmap.pixels.length;i++)if(outer.pixels[i]&&!inner.pixels[i])bitmap.pixels[i]=color;
  }else if(kind==='rectangle'){
    if(r<=l||b<=t)return;
    // A solid GDI pen follows the inset right and bottom edges and
    // joins at square corners. Even widths bias toward smaller coordinates.
    const lo=div(width,2),hi=width-lo;
    const outerL=l-lo,outerT=t-lo,outerR=r+hi-1,outerB=b+hi-1;
    const innerL=l+hi,innerT=t+hi,innerR=r-lo-1,innerB=b-lo-1;
    if(paintInterior||innerL>=innerR||innerT>=innerB)bitmap.rectangle(outerL,outerT,outerR,outerB,color);
    else {
      bitmap.rectangle(outerL,outerT,outerR,innerT,color);
      bitmap.rectangle(outerL,innerB,outerR,outerB,color);
      bitmap.rectangle(outerL,innerT,innerL,innerB,color);
      bitmap.rectangle(innerR,innerT,outerR,innerB,color);
    }
  }else if(width===1){line(bitmap,l,t,l,b,color);line(bitmap,l,b,r,b,color);line(bitmap,r,b,r,t,color);line(bitmap,r,t,l,t,color);}
  else {
    // shortcut: wide GDI round joins use integer disk coverage here; native boundary parity needs a reference capture.
    const lo=div(width,2),hi=width-lo;
    for(let y=Math.max(0,t-lo);y<Math.min(bitmap.height,b+hi);y++)for(let x=Math.max(0,l-lo);x<Math.min(bitmap.width,r+hi);x++){
      const dx=Math.max(l-x,0,x-r+1),dy=Math.max(t-y,0,y-b+1);
      if(dx*dx+dy*dy<=width*width/4&&(x<l+hi||x>=r-lo||y<t+hi||y>=b-lo))bitmap.set(x,y,color);
    }
  }
}
// GDI's cosmetic LineTo excludes the destination and chooses the lower
// minor coordinate at a half-pixel tie in either direction.
function cosmeticLine(x0,y0,x1,y1,paint) {
  const steep=Math.abs(y1-y0)>Math.abs(x1-x0);
  if(steep){[x0,y0]=[y0,x0];[x1,y1]=[y1,x1];}
  const distance=Math.abs(x1-x0),direction=Math.sign(x1-x0);
  for(let i=0;i<distance;i++){
    const major=x0+direction*i,minor=y0+Math.ceil((y1-y0)*i/distance-.5);
    paint(steep?minor:major,steep?major:minor);
  }
}
function xorDraftLine(bitmap,x0,y0,x1,y1) {
  cosmeticLine(x0,y0,x1,y1,(x,y)=>bitmap.set(x,y,bitmap.get(x,y)^0xffffff));
}
export function drawSelectionDraft(display,tool,start,end,vertices) {
  if(vertices.length){
    const points=[...vertices,end];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      xorDraftLine(display,a.x,a.y,b.x,b.y);
    }
    return;
  }
  if(!start)return;
  const l=Math.min(start.x,end.x),r=Math.max(start.x,end.x);
  const t=Math.min(start.y,end.y),b=Math.max(start.y,end.y);
  if(tool==='ellipse'){
    drawGdiEllipseOutline({
      width:display.width,height:display.height,
      set:(x,y)=>display.set(x,y,display.get(x,y)^0xffffff),
    },l,t,r,b,1);
  }else{
    xorDraftLine(display,l,t,l,b);xorDraftLine(display,l,b,r,b);
    xorDraftLine(display,r,b,r,t);xorDraftLine(display,r,t,l,t);
  }
}
const normalizeAngle=a=>{while(a<=0)a+=360;while(a>360)a-=360;return a;};
const perimeter=points=>points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length],dx=p.x-q.x,dy=p.y-q.y;return sum+Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);},0);
export function polygonSelection(width,height,points,smooth,zoom=1,freehand=false) {
  const out=new Bitmap(width,height,0);if(points.length<3)return out;
  const direction=(dx,dy)=>{const length=Math.sqrt(dx*dx+dy*dy);if(!length)throw Error('Invalid floating point operation');const angle=Math.asin(dy/length)*180/Math.PI;return dx<0?180-angle:angle;};
  let angles=points.map((p,i)=>{const prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length];const a=direction(prev.x-p.x,p.y-prev.y),b=direction(p.x-next.x,next.y-p.y);return normalizeAngle(normalizeAngle(a+180)+normalizeAngle(b-a-180)/2);});
  const shift=(vertices,distance)=>vertices.map((p,i)=>({x:Round(p.x+Math.cos(angles[i]*Math.PI/180)*distance),y:Round(p.y-Math.sin(angles[i]*Math.PI/180)*distance)}));
  if(perimeter(points)<perimeter(shift(points,2)))angles=angles.map(a=>normalizeAngle(a+180));
  let current=points,count=-5;
  do {const next=shift(current,5);count+=5;if(perimeter(next)>perimeter(current))break;current=next;}while(count<=1000);
  // The click-polygon handler divides the measured feather range by
  // three before applying Smoothness. The freehand handler uses it whole.
  count*=2;
  if(!freehand)count=div(count,3);
  count-=Round(count*smooth/100);
  const vertices=points.map(p=>({x:Round(p.x/zoom),y:Round(p.y/zoom)}));
  if(!count){polygon(out,vertices,0xffffff);return out;}
  let step=1,colorStep=254/count;if(count>127){step=count/127;count=Round(count/step);colorStep=2;}
  const increment=Extended.double(colorStep),first=Extended.integer(1);
  for(let i=0;i<=count;i++){
    const gray=Extended.integer(i).mul(increment).add(first).round();
    polygon(out,shift(vertices,i*step),gray*0x10101);
  }
  return out;
}
export function freehandPoint(points,p,zoom) {
  const last=points.at(-1),distance=zoom>1?Round(3*zoom):3;
  if(Math.abs(last.x-p.x)<=distance&&Math.abs(last.y-p.y)<=distance)return;
  let angle=90;
  if(points.length>3){const before=points.at(-2),ax=before.x-last.x,ay=before.y-last.y,bx=last.x-p.x,by=last.y-p.y;
    const lengths=Math.sqrt(ax*ax+ay*ay)*Math.sqrt(bx*bx+by*by),cos=(ax*bx+ay*by)/lengths;
    if(cos>=-1&&cos<=1)angle=Math.acos(cos)*180/Math.PI;
  }
  if(angle>5&&angle<175)points.push({...p});else points[points.length-1]={...p};
}
export function areaZoom(width,height,availableWidth,availableHeight) {
  let z=width&&height?Math.min(availableWidth/width,availableHeight/height):1;
  if(z>8)z=8;if(z>4&&z<8)z=4;if(z>2&&z<4)z=2;if(z>.5&&z<2)z=1;if(z>.25&&z<.5)z=.5;if(z<.25)z=.25;return z;
}
export function areaZoomScroll(start,span,zoom,sourceSize,available) {
  const max=Math.max(0,Round(sourceSize*zoom)-available);
  const edge=Math.max(0,Math.min(max,Round(start*zoom)));
  // Delphi sets the leading edge first. Near the end of the image that
  // position is already clamped when it subtracts half the unused space.
  return Math.max(0,edge-Math.max(0,Round((available-span*zoom)/2)));
}
export function previewSize(width,height,availableWidth,availableHeight) {
  let w,h;
  if(width<height){h=availableHeight;w=Round(h*width/height);if(w>availableWidth){w=availableWidth;h=Round(w*height/width);}}
  else {w=availableWidth;h=Round(w*height/width);if(h>availableHeight){h=availableHeight;w=Round(h*width/height);}}
  return {width:w,height:h};
}
const selectionDim=Array.from({length:256},(_,n)=>Extended.integer(n).div(Extended.rational(13n,10n)).round());
// The main window and its reduced selection copy stretch to the rounded
// destination rectangle, so the actual source/destination sizes set the phase.
function previewAxis(source, destination, origin=0, length=destination) {
  return Int32Array.from({length}, (_,i) =>
    Math.floor((2*(origin+i)+1)*source/(2*destination)));
}
// StretchBlt(BLACKONWHITE) combines each block with AND until its
// center sample (inclusive). Any trailing source pixels are discarded.
function reducedSelection(mask,width,height,xSamples,ySamples) {
  const result=new Bitmap(width,height,0);
  let y0=0;
  for(let y=0;y<height;y++){
    const y1=ySamples[y]+1;
    let x0=0;
    for(let x=0;x<width;x++){
      const x1=xSamples[x]+1;
      let value=255;
      for(let sy=y0;sy<y1&&value;sy++)
        for(let sx=x0;sx<x1&&value;sx++)value&=mask.get(sx,sy);
      result.set(x,y,value);
      x0=x1;
    }
    y0=y1;
  }
  return result;
}
export function DrawSelected(image,mask,style,zoom=1,clip) {
  const width=Round(image.width*zoom),height=Round(image.height*zoom);
  const {x:originX,y:originY,width:visibleWidth,height:visibleHeight}=zoom>1&&clip
    ?clip:{x:0,y:0,width,height};
  const view=new Bitmap(visibleWidth,visibleHeight);
  if(!view.width||!view.height)return view;
  const xSamples=previewAxis(image.width,width,originX,visibleWidth);
  const ySamples=previewAxis(image.height,height,originY,visibleHeight);
  const scaledMask=zoom<1?reducedSelection(mask,view.width,view.height,xSamples,ySamples):zoom===1?mask:null;
  for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++){
    const sx=xSamples[x],sy=ySamples[y],c=image.get(sx,sy),selected=mask.get(sx,sy)&255;
    view.set(x,y,style===2&&!selected?selectionDim[c&255]|selectionDim[c>>>8&255]<<8|selectionDim[c>>>16&255]<<16:c);
  }
  const xor=(x,y)=>view.set(x,y,view.get(x,y)^0xffffff);
  if(scaledMask){
    for(let y=0;y<view.height;y++)for(let x=0;x<view.width;x++)if(scaledMask.get(x,y)){
      const middle=x>0&&x<view.width-1,left=scaledMask.get(x-1,y),right=scaledMask.get(x+1,y);
      if(middle&&(!left||!right))xor(x,y);
      // The reduced path still checks the full-size width at the right edge.
      if((x===0||x===image.width-1)&&y%2===0)xor(x,y);
      if(middle&&left&&right){
        if(y>0&&!scaledMask.get(x,y-1))xor(x,y);
        if(y<view.height-1&&!scaledMask.get(x,y+1))xor(x,y);
      }
      if(y===0&&x%2===0)xor(x,y);
      if(y===view.height-1&&x%2===0)xor(x,y);
    }
  }else{
    const endX=originX+visibleWidth,endY=originY+visibleHeight;
    // Include the source cells that can touch either clip edge after rounding.
    const startX=Math.max(0,Math.floor(originX/zoom)-1),startY=Math.max(0,Math.floor(originY/zoom)-1);
    const stopX=Math.min(mask.width,Math.ceil(endX/zoom)+1),stopY=Math.min(mask.height,Math.ceil(endY/zoom)+1);
    for(let y=startY;y<stopY;y++)for(let x=startX;x<stopX;x++)if(mask.get(x,y)&255){
      const l=Round(x*zoom),t=Round(y*zoom),r=Round((x+1)*zoom),b=Round((y+1)*zoom);
      const vertical=col=>{
        if(col<originX||col>=endX)return;
        for(let row=Math.max(t,originY);row<Math.min(b,endY);row++)xor(col-originX,row-originY);
      };
      const horizontal=row=>{
        if(row<originY||row>=endY)return;
        for(let col=Math.max(l,originX);col<Math.min(r,endX);col++)xor(col-originX,row-originY);
      };
      const innerX=x>0&&x<mask.width-1,left=mask.get(x-1,y)&255,right=mask.get(x+1,y)&255;
      if(x===0||innerX&&!left)vertical(l);
      if(x===mask.width-1||innerX&&!right)vertical(r-1);
      // Interior horizontal edges are sent once by each exposed side, or
      // once when both sides are selected. Two identical XOR strokes cancel.
      const innerHorizontal=innerX&&Boolean(left||right);
      if(y===0||innerHorizontal&&!(mask.get(x,y-1)&255))horizontal(t);
      if(y===mask.height-1||innerHorizontal&&!(mask.get(x,y+1)&255))horizontal(b-1);
    }
  }
  return view;
}
export function NewTransp(original,image,percent,mask=false,color=0xff00ff,backing={}) {
  const out=image.clone(),cache=new Map();
  // Native ScanLine access materializes the original DIB. On the first
  // mix the destination keeps the density and padding of its copy.
  const importedLayout=b=>b.bmpTopDownRows||b.bmpPaletteDoubleCount||b.bmpDensity||b.bmpPadding;
  const reverseCurrent=image.bmpTopDownRows&&!original.bmpTopDownRows;
  if(importedLayout(original)){
    if(importedLayout(image)){
      backing.image=image;
      backing.density=out.bmpDensity?.slice();
      backing.padding=out.bmpPadding?.slice();
      image.discardDibStorage();
    }
    original.discardDibStorage();
  }
  delete out.bmpTopDownRows;delete out.bmpPaletteDoubleCount;
  if(reverseCurrent){
    delete out.bmpDensity;delete out.bmpPadding;
  }else if(backing.image===image){
    if(backing.density)out.bmpDensity=backing.density.slice();
    if(backing.padding)out.bmpPadding=backing.padding.slice();
  }
  const mix=(a,b)=>{const key=a*256+b;if(!cache.has(key))cache.set(key,blendDouble(a,b,percent/100));return cache.get(key);};
  for(let i=0;i<out.pixels.length;i++){
    const j=reverseCurrent?(image.height-1-div(i,image.width))*image.width+i%image.width:i;
    const a=original.pixels[i],b=image.pixels[j];if(mask&&b===color){out.pixels[i]=a;continue;}
    const r=mix(b&255,a&255),g=mix(b>>>8&255,a>>>8&255),bl=mix(b>>>16&255,a>>>16&255);out.pixels[i]=r|g<<8|bl<<16;
  }return out;
}
export class UndoHistory {
  constructor(capacity,blank){this.entries=Array.from({length:capacity},()=>blank());this.undoCount=0;this.redoCount=0;}
  remember(snapshot){const n=this.entries.length;if(this.redoCount&&this.redoCount+this.undoCount===n)this.redoCount--;this.entries.pop();this.entries.unshift(snapshot);this.undoCount=Math.min(n,this.undoCount+1);}
  undo(current){if(!this.undoCount)return null;const snapshot=this.entries.shift();this.entries.push(current(snapshot));this.undoCount--;this.redoCount=Math.min(this.entries.length,this.redoCount+1);return snapshot;}
  redo(current){if(!this.redoCount)return null;const snapshot=this.entries.pop();this.entries.unshift(current(snapshot));this.redoCount--;this.undoCount=Math.min(this.entries.length,this.undoCount+1);return snapshot;}
  deleteSelection(index) {
    // 00480BF0 adjusts before testing equality, and scans the entire fixed array, including unused entries.
    for(let i=0;i<this.entries.length;i++){
      const entry=this.entries[i];if(entry.index>index)entry.index--;
      if(entry.index===index){
        if(i<this.entries.length-1){for(let j=i;j<this.entries.length-1;j++){const next=this.entries[j+1];this.entries[j]={bitmap:next.bitmap.clone(),index:next.index};}
          if(i<this.undoCount)this.undoCount=(this.undoCount-1)&255;else this.redoCount=(this.redoCount-1)&255;
        }else if(this.redoCount===0)this.undoCount=(this.undoCount-1)&255;else this.redoCount=(this.redoCount-1)&255;
      }
    }
  }
  resize(capacity,blank){if(capacity>this.entries.length)while(this.entries.length<capacity)this.entries.push(blank());else this.entries.length=capacity;
    while(this.redoCount&&this.redoCount+this.undoCount>capacity)this.redoCount--;this.undoCount=Math.min(this.undoCount,capacity);
  }
}
