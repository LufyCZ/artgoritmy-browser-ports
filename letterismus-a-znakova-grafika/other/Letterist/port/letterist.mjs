import {Bitmap,BorlandRandom,Round,div,clamp,cp1250,ansiBytes,blendByte} from './primitives.mjs';
import {Extended,ratioRound} from './extended.mjs';
export const blurKernels=[['111111111',9,9],['121242121',9,16],['1111111111111111111111111',25,25]];
export const edgeKernels=['0-10-14-10-10','022-202-2-20','-101-202-101','121000-1-2-1','012-101-2-10','-101-101-101','111000-1-1-1'].map(k=>[k,9,1]);
const gray=c=>c*0x10101;
const endOfProject=()=>Error('Read beyond end of file.');
export class ProjectWriteError extends Error {
  constructor(bytes) {
    super('Access violation');
    this.partialProject=Uint8Array.from(bytes);
  }
}
function layerBitmap(layer) {
  if(!layer?.bitmap)throw Error('Access violation');
  return layer.bitmap;
}
// FILTER_DRAW uses GDI Ellipse with a one-pixel solid pen and a brush
// of the same color. These are the Win32 scanline widths for the four
// fixed radial tools, measured by _work/test/Letterist/probe-brush.ps1.
const radialBrushRows = {
  1: [1],
  2: [2,4],
  5: [2,6,8,8,10],
  12: [4,10,14,16,18,20,20,22,22,24,24,24],
};
function drawRadialBrush(bitmap,x,y,radius,color) {
  const diameter=radius*2,rows=radialBrushRows[radius];
  for(let row=0;row<diameter;row++){
    const width=rows[Math.min(row,diameter-1-row)];
    const left=x-radius+div(diameter-width,2),top=y-radius+row;
    bitmap.rectangle(left,top,left+width,top+1,color);
  }
}
export class TForm1 {
  constructor(image) { this.INITIALIZE_FORMS(image); }
  runSteps(steps) {let result;do {result=steps.next();}while(!result.done);return result.value;}
  INITIALIZE_FORMS(image) {
    const source=image.clone();this.ADD_IMAGE_TO_GREY(source);
    this.layers=[this.layer('Source layer',0,source,true),this.layer('Result image',1,new Bitmap(image.width,image.height),true)];
    this.actual=0;this.zoom=0;this.threshold=0;this.lowest=50;this.automatic=50;this.grid=20;this.light=10;
    this.mode=0;this.random=false;this.histogramEnabled=false;this.selected=new Uint8Array(256);this.rng=new BorlandRandom();this.matrix=null;
  }
  layer(name,type,bitmap,exclude=false) { return {name,type,bitmap,exclude,histogram:new Int32Array(256),array:null}; }
  ADD_IMAGE_TO_GREY(bitmap) { for(let i=0;i<bitmap.pixels.length;i++){const c=bitmap.pixels[i];bitmap.pixels[i]=gray(div((c&255)+(c>>>8&255)+(c>>>16&255),3));}return bitmap; }
  ADD_CreateARRAY_fromBITMAP(index) {return this.runSteps(this.arraySteps(index));}
  *arraySteps(index) {
    const layer=this.layers[index],b=layerBitmap(layer);layer.array=new Uint8Array((b.width+1)*(b.height+1));
    yield [0,b.width];for(let x=0;x<=b.width;x++){yield [Math.min(x+1,b.width),b.width];for(let y=0;y<=b.height;y++)layer.array[x*(b.height+1)+y]=b.get(x,y)===0?1:0;}yield [0,b.width];
  }
  LETTERIST_CREATE_MATRIX(glyphs) {return this.runSteps(this.matrixSteps(glyphs));}
  *matrixSteps(glyphs) {
    yield [0,768];for(let c=0;c<256;c++)yield [c+1,768];
    let maxX=0,maxY=0;const counts=new Int32Array(256);
    for(let c=0;c<255;c++){yield [257+c,768];const b=glyphs[c];for(let x=0;x<b.width;x++)for(let y=0;y<b.height;y++)if(b.get(x,y)===0){counts[c]++;maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}}
    this.matrix={width:maxX+1,height:maxY+1,counts,glyphs:[]};
    for(let c=0;c<256;c++){yield [512+c,768];const bits=new Uint8Array((maxX+1)*(maxY+1));if(c<255)for(let x=0;x<=maxX;x++)for(let y=0;y<=maxY;y++)bits[x*(maxY+1)+y]=glyphs[c].get(x,y)===0?1:0;this.matrix.glyphs.push(bits);}
    yield [0,768];
  }
  ADD_LAYER_SELECTION(newLayer) {
    if(!newLayer)return this.actual;
    const now=new Date(),time=now.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    return this.LAYER_NEW(`Layer ${this.layers.length-1} [${time}]`,2);
  }
  LAYER_NEW(name,type=2) { this.layers.push(this.layer(name,type,new Bitmap(0,0)));return this.layers.length-1; }
  LAYER_DELETE(index=this.actual) {
    if(this.layers[index].type<2)throw Error('Original and Result layer cannot be deleted');
    this.layers.splice(index,1);return this.PANELS_ChangeActualLayer(index-1);
  }
  LAYER_CLONE(index=this.actual) { const old=this.layers[index],n=this.LAYER_NEW(old.name+' - clone');this.layers[n].bitmap=old.bitmap.clone();return n; }
  LAYER_TO_ALL_SET(exclude) { for(const l of this.layers)l.exclude=exclude;return this.PANELS_ChangeActualLayer(this.actual); }
  PANELS_ChangeActualLayer(index) {return this.runSteps(this.changeLayerSteps(index));}
  *changeLayerSteps(index) {
    const layer=this.layers[index],bitmap=layerBitmap(layer);
    this.actual=index;if(layer.type===1)yield* this.resultSteps();yield* this.histogramSteps(index);return bitmap;
  }
  PANELS_ComputeResultImage() {return this.runSteps(this.resultSteps());}
  *resultSteps() {
    const result=layerBitmap(this.layers[1]);result.pixels.fill(0xffffff);yield [0,this.layers.length-1];
    for(let i=2;i<this.layers.length;i++){yield [i-1,this.layers.length-1];if(!this.layers[i].exclude){const src=layerBitmap(this.layers[i]);
      for(let x=0;x<=result.width;x++)for(let y=0;y<=result.height;y++){const c=src.get(x,y);if((c|0)<(result.get(x,y)|0))result.set(x,y,c);}}}
    yield [0,this.layers.length-1];yield* this.histogramSteps(1);return result;
  }
  PANELS_HistogramCOMPUTE_fromBITMAP(index) {return this.runSteps(this.histogramSteps(index));}
  *histogramSteps(index) {
    if(!this.histogramEnabled)return;
    const l=this.layers[index],b=l.bitmap,h=l.histogram;let max=0,progress=0;yield [0,b.width+256];
    for(let x=0;x<=b.width;x++){yield [++progress,b.width+256];for(let y=0;y<=b.height;y++){const n=b.get(x,y)>>>16&255;h[n]=(h[n]+1)|0;max=Math.max(max,h[n]);}}
    for(let i=0;i<256;i++){yield [Math.min(++progress,b.width+256),b.width+256];h[i]=div(Math.imul(h[i],100),max);}yield [0,b.width+256];
  }
  finish(index) {return this.runSteps(this.finishSteps(index));}
  *finishSteps(index) {yield* this.histogramSteps(index);yield* this.arraySteps(index);yield* this.changeLayerSteps(index);}
  FILTER_TRESHOLDING(source,dest,threshold=this.threshold) { return this.pixelFilter(source,dest,c=>gray((c&255)>threshold?255:0)); }
  FILTER_INVERT(source,dest) {return this.pixelFilter(source,dest,c=>gray(255-(c&255)));}
  FILTER_LIGHTEN(source,dest,amount=this.light) {return this.pixelFilter(source,dest,c=>gray(clamp(((c&255)+amount)|0)));}
  FILTER_DARKEN(source,dest,amount=this.light) {return this.FILTER_LIGHTEN(source,dest,-amount);}
  pixelFilter(source,dest,fn) {return this.runSteps(this.pixelSteps(source,dest,fn));}
  *pixelSteps(source,dest,fn) {
    const b=this.layers[source].bitmap,out=dest===source?b:new Bitmap(b.width,b.height);this.layers[dest].bitmap=out;
    yield [0,b.width];for(let x=0;x<=b.width;x++){yield [Math.min(x+1,b.width),b.width];for(let y=0;y<=b.height;y++)out.set(x,y,fn(b.get(x,y)));}yield [0,b.width];
  }
  FILTER_LINEAR(...args) {return this.runSteps(this.linearSteps(...args));}
  *linearSteps(source,dest,kernel,size,divisor) {
    const weights=kernel.match(/-?\d/g).map(Number),b=this.layers[source].bitmap,out=new Bitmap(b.width,b.height);
    // The DLL rounds sqrt(N)/2 with Trunc (0x4029f4 is Trunc, verified in assembly).
    const half=Math.trunc(Math.sqrt(size)/2);
    yield [0,b.width];let progress=0;for(let x=half;x<=b.width-half;x++){yield [++progress,b.width];for(let y=half;y<=b.height-half;y++){
      let sum=0,i=0;for(let dx=-half;dx<=half;dx++)for(let dy=-half;dy<=half;dy++)sum=(sum+Math.imul(b.get(x+dx,y+dy)&255,weights[i++]))|0;
      out.set(x,y,gray(clamp(div(sum,divisor))));
    }
    }
    yield [0,b.width];this.layers[dest].bitmap=out;yield* this.finishSteps(dest);
  }
  LETTERIST_BPO_FILTER(source,dest) {return this.letterist(source,dest,false);}
  LETTERIST_BnW_FILTER(source,dest) {return this.letterist(source,dest,true);}
  letterist(...args) {return this.runSteps(this.letteristSteps(...args));}
  *letteristSteps(source,dest,bnw) {
    if(!this.matrix)throw Error('Access violation');
    const input=this.layers[source],b=input.bitmap,m=this.matrix,out=new Bitmap(b.width,b.height),candidates=[];
    this.rng.Randomize();
    yield [0,b.width];let progress=0;for(let x=0;x+m.width-1<=b.width;x+=this.grid){progress=Math.min(b.width,progress+x+m.width-1);yield [progress,b.width];for(let y=0;y+m.height-1<=b.height;y+=this.grid){
      if(!input.array)throw Error('Access violation');
      let black=0;const overlap=new Int32Array(256);
      for(let dx=0;dx<m.width;dx++)for(let dy=0;dy<m.height;dy++)if(input.array[(x+dx)*(b.height+1)+y+dy]){
        black++;if(!bnw)for(let c=0;c<256;c++)if(this.selected[c]&&m.glyphs[c][dx*m.height+dy])overlap[c]++;
      }
      let chosen=-1,best=bnw?100000:0;candidates.length=0;
      const lower=ratioRound(black,this.lowest),upper=this.lowest===0?m.width*m.height:black*2-lower;
      const autoLower=ratioRound(black,this.automatic),autoUpper=this.automatic===0?m.width*m.height:black*2-autoLower;
      for(let c=0;c<256;c++)if(this.selected[c]){
        const count=m.counts[c];
        const eligible=bnw?lower<=count&&count<=upper:(count===0?this.lowest===0:Extended.integer(overlap[c]).div(Extended.integer(count)).compare(Extended.integer(this.lowest).div(Extended.integer(100)))>=0);
        if(!eligible)continue;
        if(this.random){candidates.push(c);continue;}
        const automatic=bnw?autoLower<=count&&count<=autoUpper:(count===0?this.automatic===0:Extended.integer(overlap[c]).div(Extended.integer(count)).compare(Extended.integer(this.automatic).div(Extended.integer(100)))>=0);
        if(automatic){chosen=c;break;}
        const value=bnw?Math.abs(count-black):overlap[c];
        if(bnw?value<best:value>best){best=value;chosen=c;}
      }
      if(this.random&&candidates.length){chosen=candidates[this.rng.Random(candidates.length)];
      }
      if(chosen>=0&&chosen!==undefined)for(let dx=0;dx<m.width;dx++)for(let dy=0;dy<m.height;dy++)if(m.glyphs[chosen][dx*m.height+dy])out.set(x+dx,y+dy,0);
    }
    }
    yield [0,b.width];this.layers[dest].bitmap=out;yield* this.arraySteps(dest);yield* this.histogramSteps(dest);yield* this.changeLayerSteps(dest);return out;
  }
  FILTER_DRAW(x,y,brush,color) {
    const radius=[1,1,2,2,5,5,12,12][brush],b=this.layers[this.actual].bitmap;
    if(this.zoom<0){x*=Math.abs(this.zoom*2);y*=Math.abs(this.zoom*2);}else if(this.zoom>0){x=div(x,2)*this.zoom;y=div(y,2)*this.zoom;}
    if(brush%2===0)b.rectangle(x-radius,y-radius,x+radius,y+radius,color?0xffffff:0);
    else drawRadialBrush(b,x,y,radius,color?0xffffff:0);
  }
  PANELS_SAVE_PROJECT() {return this.runSteps(this.saveProjectSteps());}
  *saveProjectSteps() {
    const bytes=[this.layers.length&255];const u32=n=>{for(let i=0;i<4;i++)bytes.push(n>>>(i*8)&255);};
    yield [0,this.layers.length];
    // Delphi writes the count and each layer's metadata before accessing the bitmap.
    if(!this.layers.length)throw new ProjectWriteError(bytes);
    let progress=0;
    for(const l of this.layers){
      yield [progress++,this.layers.length];
      const name=ansiBytes(l.name),n=name.length&255;
      bytes.push(n,...name.slice(0,n),l.type,l.exclude?1:0);
      if(!l.bitmap)throw new ProjectWriteError(bytes);
      const b=l.bitmap;u32(b.height);u32(b.width);
      for(let x=0;x<=b.width;x++)for(let y=0;y<=b.height;y++)bytes.push(b.get(x,y)&255);
    }yield [0,this.layers.length];return Uint8Array.from(bytes);
  }
  PANELS_LOAD_PROJECT(bytes) {return this.runSteps(this.loadProjectSteps(bytes));}
  *loadProjectSteps(bytes) {
    let p=0;
    const read=()=>{if(p>=bytes.length)throw endOfProject();return bytes[p++];};
    const int32=()=>read()+(read()<<8)+(read()<<16)+(read()<<24);
    const count=read();
    // The DLL replaces the layer array once the count is read, before any
    // layer metadata or pixels. The controls refresh only after a full read.
    this.layers=Array.from({length:count},()=>this.layer('',0,null));
    yield [0,count];
    if(!count){
      // The Delphi Byte loop enters the first iteration even at a count of zero.
      read();
      throw Error('Access violation');
    }
    for(let i=0;i<count;i++){
      yield [i,count];
      const layer=this.layers[i],name=new Uint8Array(read());
      let n=0;
      try {while(n<name.length){name[n]=read();n++;}}
      finally {layer.name=cp1250.decode(name.subarray(0,n));}
      const type=read();
      if(type<=2)layer.type=type;
      layer.exclude=read()===1;
      layer.bitmap=new Bitmap(0,0);
      const height=int32();
      layer.bitmap=new Bitmap(0,height);
      const width=int32(),b=layer.bitmap=new Bitmap(width,height);
      // The DLL fills a temporary bitmap, then copies it into the layer.
      // EOF anywhere in this raster, including the guard row or column,
      // leaves the allocated destination blank instead of revealing a prefix.
      if((width+1)*(height+1)>bytes.length-p)throw endOfProject();
      for(let x=0;x<=width;x++)for(let y=0;y<=height;y++)b.set(x,y,gray(read()));
    }
    for(let i=0;i<count;i++){yield* this.arraySteps(i);yield* this.histogramSteps(i);}
    yield* this.changeLayerSteps(0);yield [0,count];
  }
}
export function ExecFilter(image,selection,settings) {
  if(!settings)throw Error('You must use settings before applying filter.');
  return settings.runSteps(ExecFilterSteps(image,selection,settings));
}
function* ExecFilterSteps(image,selection,settings) {
  if(!settings)throw Error('You must use settings before applying filter.');
  if(settings.layers.length<3)throw Error('Not enough layers in filter to perform composition');
  const result=yield* settings.resultSteps();
  // The native pixel-write path discards imported DIB density and rows.
  image.discardDibStorage();
  for(let x=0;x<=result.width;x++)for(let y=0;y<=result.height;y++){
    const mask=selection.get(x,y),weight=div((mask&255)+(mask>>>8&255)+(mask>>>16&255),3),old=image.get(x,y),c=result.get(x,y);
    const r=blendByte(c&255,old&255,weight)&255,g=blendByte(c>>>8&255,old&255,weight)&255,b=blendByte(c>>>16&255,old&255,weight)&255;
    image.set(x,y,r|g<<8|b<<16);
  }return image;
}
