import {cols,lut,rgba,limits,colorIndex} from './colors.js';
import {paintAggImage} from './agg-image.js';
import {paintAggPolygons,polarClipMask} from './agg-stroke.js';
import {isImageStyle,maskedImageExtent} from './vector-geometry.js';
import {imageViewInterval} from './navigation.js';
import {traceContourGrid} from './cntr-wasm.js';
// CPython's floating divmod establishes the sign of the remainder before
// rounding the corresponding quotient to a whole number.
function floorRatio(a,b) {
  const remain=a%b;
  let quotient=(a-remain)/b;
  if(remain<0)quotient--;
  const whole=Math.floor(quotient);
  return quotient-whole>0.5?whole+1:whole;
}
// The bundled MaxNLocator adds a bin if even its last candidate step falls
// short. Doing the arithmetic without the large offset avoids losing the
// fractional tick increments before the locator has chosen the step.
export function locatorBounds(min,max,bins,steps) {
  if(min===max){const delta=min===0?1e-13:Math.abs(min)*1e-13;min-=delta;max+=delta;}
  const dv=max-min,mean=(max+min)/2;
  const offset=Math.abs(mean)/dv<100?0:Math.sign(mean)*10**Math.floor(Math.log10(Math.abs(mean)));
  const scale=10**Math.floor(Math.log10(dv/bins)),raw=((max-offset)-(min-offset))/bins/scale;
  let step,origin;
  for(const candidate of steps) {
    if(candidate<raw)continue;
    step=candidate*scale;
    origin=floorRatio(min-offset,step)*step;
    if(origin+bins*step>=max-offset)break;
  }
  const count=bins-floorRatio((origin+bins*step)-(max-offset),step);
  return {origin,offset,step,count};
}
const tickAt=({origin,offset,step},i)=>i*step+origin+offset;
export function contourLevels(min,max,filled=false) {
  const locator=locatorBounds(min,max,8,[1,1.5,2,2.5,3,4,5,6,8,10]);
  const levels=Array.from({length:locator.count+1},(_,i)=>tickAt(locator,i));
  return filled?levels:levels.filter(v=>v>min&&v<max);
}
export function autoLimits(min,max) {
  if(min===max){const delta=min===0?0.05:Math.abs(min)*0.05;min-=delta;max+=delta;}
  const locator=locatorBounds(min,max,9,[1,2,5,10]);
  return [tickAt(locator,0),tickAt(locator,locator.count)];
}
function locatedTicks(low,high){
  const locator=locatorBounds(low,high,9,[1,2,5,10]);
  return Array.from({length:locator.count+1},(_,i)=>tickAt(locator,i));
}
// FT_Glyph_Get_CBox and advances of bundled Vera.ttf at 12 pt/100 dpi,
// with Agg's horizontal 8× FreeType hinting transform. Values are 26.6.
const tickGlyphs={
  '0':[680,72,608], '1':[680,120,584], '2':[680,80,576],
  '3':[680,84,592], '4':[680,56,620], '5':[680,80,581],
  '6':[680,72,608], '7':[680,88,592], '8':[680,72,605],
  '9':[680,64,600], '-':[896,112,780], '.':[336,112,224],
  '+':[888,112,776], 'e':[656,56,600],
};
// Vera at SVG's unhinted 100 pt text scale. Positions are 26.6 font units.
const svgGlyphBounds={
  '0':[422,3647],'1':[703,3481],'2':[469,3431],'3':[488,3559],
  '4':[313,3713],'5':[494,3513],'6':[447,3669],'7':[525,3525],
  '8':[434,3634],'9':[403,3622],'-':[678,4684],'.':[684,1344],
  '+':[678,4684],'e':[353,3597],
};
function svgLabelWidth(text,dpi){
  let x=0,min=Infinity,max=-Infinity;
  for(const c of text){
    const [left,right]=svgGlyphBounds[c]??svgGlyphBounds['0'];
    min=Math.min(min,x+left);max=Math.max(max,x+right);
    x+=c==='-'||c==='+'?5362.5:c==='.'?2034.375:c==='e'?3937.5:4071.875;
  }
  return Math.round(max-min)*12*dpi/(100*64*72);
}
// Vera at 12 pt/72 dpi without hinting, as measured by RendererPdf.
const pdfGlyphBounds={
  '0':[489,51,438],'1':[489,84,418],'2':[489,56,412],'3':[489,59,427],
  '4':[489,38,446],'5':[489,59,422],'6':[489,54,440],'7':[489,63,423],
  '8':[489,52,436],'9':[489,48,435],'-':[644,81,562],'.':[244,82,161],
};
function usesUnhintedPointMetrics(backend){return backend==='pdf'||backend==='ps';}
// XeLaTeX measurements for the archived Windows backend's 12 pt Verdana
// labels. Matplotlib measures all lines against the full 'lp' text box.
const pgfTextHeight=9.11719+2.41405;
const pgfGlyphWidths={'-':9.8203125,'+':9.8203125,'.':4.365234375,e:7.1484375};
function labelHeight(dpi,vector){
  if(vector==='pgf')return pgfTextHeight*dpi/72;
  if(vector)return (usesUnhintedPointMetrics(vector)?11.625:11.61375)*dpi/72;
  return 15*dpi/100;
}
// The bundled Matplotlib 1.3 ScalarFormatter applies the additive offset
// before selecting an optional power of ten and formatting the tick labels.
export function scalarTickFormat(ticks,low,high) {
  if(!ticks.length)return {labels:[],annotation:'',offset:0,order:0};
  const range=Math.abs(high-low),rangeOrder=Math.floor(Math.log10(range));
  const sum=ticks.reduce((n,v)=>n+v,0);
  const averageMagnitude=ticks.reduce((n,v)=>n+Math.abs(v),0)/ticks.length;
  const magnitudeOrder=Math.floor(Math.log10(averageMagnitude));
  let offset=0;
  if(range>0&&sum!==0&&Math.abs(magnitudeOrder-rangeOrder)>=3) {
    const unit=10**rangeOrder;
    offset=(sum<0?Math.ceil(Math.max(...ticks)/unit):Math.floor(Math.min(...ticks)/unit))*unit;
  }
  const extreme=Math.max(Math.abs(ticks[0]),Math.abs(ticks.at(-1)));
  const oom=offset?rangeOrder:extreme?Math.floor(Math.log10(extreme)):0;
  const order=oom<=-7||oom>=7?oom:0;
  const unit=10**order;
  const shifted=ticks.map(v=>(v-offset)/unit);
  const spread=ticks.length<2?range/unit:shifted.at(-1)-shifted[0];
  const power=spread>0?Math.floor(Math.log10(spread)):0;
  let digits=Math.min(100,Math.max(0,3-power));
  while(digits>0&&shifted.every(v=>Math.abs(v-Number(v.toFixed(digits-1)))<1e-3*10**power))digits--;
  const labels=shifted.map(v=>(Math.abs(v)<1e-8?0:v).toFixed(digits));
  let annotation=order?'1e'+order:'';
  if(offset) {
    const [significand,exponent]=offset.toExponential(10).split('e');
    annotation+=(offset>0?'+':'')+significand.replace(/\.?0+$/,'')+'e'+Number(exponent);
  }
  return {labels,annotation,offset,order};
}
function measuredLabelWidth(label,dpi,vector){
  if(vector==='pgf'){
    let width=0;
    for(const c of label)width+=pgfGlyphWidths[c]??7.62890625;
    return Number(width.toFixed(5))*dpi/72;
  }
  if(vector&&!usesUnhintedPointMetrics(vector))return svgLabelWidth(label,dpi);
  let x=0,min=Infinity,max=-Infinity;
  const glyphs=usesUnhintedPointMetrics(vector)?pdfGlyphBounds:tickGlyphs;
  for(const c of label){
    const [advance,left,right]=glyphs[c]??glyphs['0'];
    min=Math.min(min,x+left);max=Math.max(max,x+right);x+=advance;
  }
  return usesUnhintedPointMetrics(vector)?(max-min)*dpi/(64*72):(max-min)*dpi/6400;
}
function tickLabels(low,high,pixels,dpi,vector){
  const ticks=locatedTicks(low,high);
  const {labels,annotation}=scalarTickFormat(ticks,low,high);
  // Axis._update_ticks preserves endpoints within half a display pixel.
  const pad=(high-low)/(2*pixels);
  return {ticks:ticks.flatMap((v,i)=>v>=low-pad&&v<=high+pad?[{v,width:measuredLabelWidth(labels[i],dpi,vector)}]:[]),
    annotationWidth:annotation?measuredLabelWidth(annotation,dpi,vector):0};
}
function logarithmicLabels(low,high,dpi){
  // Mathtext accents are measured even though RVIN hides the axes. These
  // widths approximate the native 100-DPI mathtext label extents for 10ⁿ.
  const widths=[29.5,29.1875,29.46875,29.8125];
  const scale=dpi/100;
  const ticks=[];
  const stride=Math.max(1,Math.ceil((high-low)/14));
  for(let n=Math.ceil(low);n<=high;n+=stride){
    const digits=String(Math.abs(n)).length;
    const width=(widths[Math.abs(n)%10]??29.75)+(digits-1)*7.4+(n<0?4.328125:0);
    ticks.push({v:n,width:width*scale});
  }
  return {ticks,annotationWidth:0};
}
function numericTickMargins(width,heightPx,dpi,[xmin,xmax,ymin,ymax],vector,logAxes={},yDown=false){
  const xs=logAxes.x?logarithmicLabels(xmin,xmax,dpi):tickLabels(xmin,xmax,width,dpi,vector);
  const ys=logAxes.y?logarithmicLabels(ymin,ymax,dpi):tickLabels(ymin,ymax,heightPx,dpi,vector);
  const tickPad=4*dpi/72,height=labelHeight(dpi,vector);
  const xHeight=logAxes.x?22.35*dpi/100:height,yHeight=logAxes.y?22.35*dpi/100:height;
  const dx=width/(xmax-xmin),dy=heightPx/(ymax-ymin);
  const offsetPad=3*dpi/72;
  const ascent=(vector==='pgf'?9.11719:usesUnhintedPointMetrics(vector)?9.125:vector?9.118125:8.64)*dpi/72;
  const left=Math.max(0,xs.annotationWidth-width,...ys.ticks.map(t=>t.width+tickPad),...xs.ticks.map(t=>t.width/2-(t.v-xmin)*dx));
  const right=Math.max(0,ys.annotationWidth-width,...xs.ticks.map(t=>t.width/2-(xmax-t.v)*dx));
  const top=Math.max(0,ys.annotationWidth?offsetPad+ascent:0,...ys.ticks.map(t=>yHeight/2-(yDown?t.v-ymin:ymax-t.v)*dy));
  const bottom=Math.max((xs.ticks.length?xHeight+tickPad:0)+(xs.annotationWidth?offsetPad+xHeight:0),...ys.ticks.map(t=>yHeight/2-(yDown?ymax-t.v:t.v-ymin)*dy));
  return {left,right,top,bottom};
}
export function lineLimits(lines) {
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(const line of lines)for(let i=0;i<line.x.length;i++)if(Number.isFinite(line.y[i])){
    xmin=Math.min(xmin,line.x[i]);xmax=Math.max(xmax,line.x[i]);
    ymin=Math.min(ymin,line.y[i]);ymax=Math.max(ymax,line.y[i]);
  }
  return xmin===Infinity?null:[...autoLimits(xmin,xmax),...autoLimits(ymin,ymax)];
}
export function sliceLimits(figure){return figure.sliceAxisLimits??lineLimits(figure.lines);}
export class NonpositiveLogDataError extends Error {
  constructor(){
    super('Data has no positive values, and therefore can not be log-scaled.');
    this.name='ValueError';
  }
}
export function positiveSliceRange(lines,axis){
  let min=Infinity,max=0;
  for(const line of lines)for(let k=0;k<line.x.length;k++){
    const n=line[axis][k];
    if(n>0&&Number.isFinite(n)&&Number.isFinite(line.y[k])){min=Math.min(min,n);max=Math.max(max,n);}
  }
  return [min,max];
}
export function scaleSliceFigure(figure,logAxes,changedAxis=null){
  if(!logAxes.x&&!logAxes.y)return figure;
  const bounds=lineLimits(figure.lines)??[0,1,0,1];
  let invalidLogAxes;
  for(const [axis,i] of [['x',0],['y',2]]){
    if(!logAxes[axis])continue;
    const [min,max]=positiveSliceRange(figure.lines,axis);
    if(!Number.isFinite(min)){
      if(!changedAxis||axis===changedAxis)throw new NonpositiveLogDataError();
      // Another scale change can update the transform after autoscaling
      // failed. The nonpositive samples get masked when the plot redraws.
      (invalidLogAxes??={})[axis]=true;
      continue;
    }
    let low=Math.floor(Math.log10(min)),high=Math.ceil(Math.log10(max));
    if(low===high){low--;high++;}
    bounds[i]=low; bounds[i+1]=high;
  }
  const logarithm=a=>Float64Array.from(a,n=>n>0?Math.log10(n):NaN);
  const lines=figure.lines.map(line=>({...line,x:logAxes.x?logarithm(line.x):line.x,y:logAxes.y?logarithm(line.y):line.y}));
  return {...figure,lines,logAxes,invalidLogAxes,sliceAxisLimits:bounds};
}
const contourStyle=style=>style===2||style===3;
function contourBounds(grid){return [0,grid.width-1,0,grid.height-1];}
export function cartesianLimits(figure){
  return contourStyle(figure.style)?figure.contourAxisLimits??contourBounds(figure.grid):sliceLimits(figure);
}
export function scaleImageFigure(figure,logAxes){
  return logAxes.x||logAxes.y?{...figure,logAxes}:figure;
}
function imageLogLimits(view,axis,size){
  const positiveExtent=size-.5;
  return imageViewInterval(view,axis,size).map(n=>Math.log10(n>0?n:positiveExtent));
}
export function imageCoordinates(figure,view,u,v,autoscale={}){
  const {grid,logAxes}=figure;
  if(logAxes?.x&&autoscale.x||logAxes?.y&&autoscale.y)return [NaN,NaN];
  const map=(n,axis,size)=>{
    if(!logAxes?.[axis]){
      const scale=axis==='x'?view.scaleX:view.scaleY;
      const at=-.5+(n-view[axis])/scale*size;
      return axis==='y'&&view.flipY?size-1-at:at;
    }
    const [min,max]=imageLogLimits(view,axis,size);
    return 10**(min+n*(max-min));
  };
  return [map(u,'x',grid.width),map(v,'y',grid.height)];
}
export function scaleCartesianFigure(figure,logAxes,changedAxis){
  if(!contourStyle(figure.style))return scaleSliceFigure(figure,logAxes,changedAxis);
  if(!logAxes.x&&!logAxes.y)return figure;
  const contourAxisLimits=contourBounds(figure.grid);
  // QuadContourSet updates dataLim with only the opposite corners and
  // enables tight autoscaling. With a zero lower corner, its min-positive
  // value is the upper corner, producing a collapsed native log axis.
  if(logAxes.x)contourAxisLimits[0]=contourAxisLimits[1]=Math.log10(figure.grid.width-1);
  if(logAxes.y)contourAxisLimits[2]=contourAxisLimits[3]=Math.log10(figure.grid.height-1);
  return {...figure,logAxes,contourAxisLimits};
}
export function cartesianViewLimits(bounds,view){
  if(view.limits)return view.limits;
  if(!bounds||view.x===0&&view.y===0&&view.scaleX===1&&view.scaleY===1)return bounds;
  const [xmin,xmax,ymin,ymax]=bounds,dx=(xmax-xmin)/view.scaleX,dy=(ymax-ymin)/view.scaleY;
  return [xmin-view.x*dx,xmin+(1-view.x)*dx,ymax-(1-view.y)*dy,ymax+view.y*dy];
}
const imageTopAllowance=vector=>vector==='ps'?5.2335961385:vector==='pdf'?5.2334882412:vector?5.2278632428:4.931;
const imageBottomAllowance=vector=>usesUnhintedPointMetrics(vector)?15.625:vector?15.61375:14.76;
// Retain the calibrated WXAgg and SVG startup measurements at subpixel
// precision. Rounding them changes the dense scanlines or SVG vertices.
const polarAllowance=vector=>vector==='ps'?29.4318:vector==='pdf'?29.4457561805:vector?29.4261805:29.01930336;
const unscaledView={x:0,y:0,scaleX:1,scaleY:1};
function imageTickMargins(grid,view,width,height,dpi,vector=false,yHalf=labelHeight(dpi,vector)/2){
  const xmin=-.5-view.x*grid.width/view.scaleX,xmax=xmin+grid.width/view.scaleX;
  const ymin=-.5-view.y*grid.height/view.scaleY,ymax=ymin+grid.height/view.scaleY;
  const xs=tickLabels(xmin,xmax,width,dpi,vector);
  const reflect=y=>grid.height-1-y;
  const ys=view.flipY?tickLabels(reflect(ymax),reflect(ymin),height,dpi,vector):tickLabels(ymin,ymax,height,dpi,vector);
  const yticks=view.flipY?ys.ticks.map(t=>({...t,v:reflect(t.v)})):ys.ticks;
  const dx=width/(xmax-xmin),dy=height/(ymax-ymin);
  const half=labelHeight(dpi,vector)/2;
  const pad=4*dpi/72,offsetPad=3*dpi/72;
  // imshow inverts the y axis. Matplotlib still measures its tick labels
  // for tight layout even when the figure hides them.
  return {
    left:Math.max(0,...yticks.map(t=>t.width+pad),...xs.ticks.map(t=>t.width/2-(t.v-xmin)*dx)),
    right:Math.max(0,...xs.ticks.map(t=>t.width/2-(xmax-t.v)*dx)),
    top:Math.max(0,...yticks.map(t=>yHalf-(t.v-ymin)*dy)),
    bottom:Math.max((xs.ticks.length?2*half+pad:0)+(xs.annotationWidth?offsetPad+2*half:0),
      ...yticks.map(t=>yHalf-(ymax-t.v)*dy)),
  };
}
function fitTightMargins(w,h,pad,raw,box,ticks){
  const left=pad+Math.max(0,ticks.left-(box.left-raw.left));
  const right=pad+Math.max(0,ticks.right-(raw.left+raw.width-box.left-box.width));
  const top=pad+Math.max(0,ticks.top-(box.top-raw.top));
  const bottom=pad+Math.max(0,ticks.bottom-(raw.top+raw.height-box.top-box.height));
  return left+right>=w||top+bottom>=h?raw:{left,top,width:w-left-right,height:h-top-bottom};
}
function autoImageSubplot(w,h,grid,dpi,view,rasterImageMetrics) {
  const pad=1.08*12*dpi/72,ratio=grid.width*view.scaleY/(grid.height*view.scaleX);
  const defaultBox=(width,height)=>({left:width*.125,top:height*.1,width:width*.775,height:height*.8});
  const firstView=rasterImageMetrics===false&&view.x===0&&view.y===0&&
    view.scaleX===1&&view.scaleY===1&&!view.flipY;
  const yHalf=(firstView||rasterImageMetrics?7.5:7.4375)*dpi/100;
  function measure(width,height,raw){
    const box=fitAspect(raw,ratio);
    return fitTightMargins(width,height,pad,raw,box,imageTickMargins(grid,view,box.width,box.height,dpi,false,yHalf));
  }
  if(firstView){
    // WX draws once at its client size before maximizing. The next
    // draw measures the saved subplot fractions at the full size.
    const width=Math.max(1,w-16),height=Math.max(1,h-16);
    const startup=measure(width,height,defaultBox(width,height));
    return measure(w,h,fromSubplot(w,h,toSubplot(width,height,startup)));
  }
  let raw=defaultBox(w,h);
  for(let i=0;i<8;i++)raw=measure(w,h,raw);
  return raw;
}
function logImageSubplot(w,h,grid,dpi,view,logAxes,ratio){
  const pad=1.08*12*dpi/72;
  const bounds=imageAxisIntervals(grid,view,logAxes);
  const [x0,x1,y0,y1]=bounds;
  if(x0===x1||y0===y1)return autoImageSubplot(w,h,grid,dpi,view);
  let raw={left:w*.125,top:h*.1,width:w*.775,height:h*.8};
  for(let i=0;i<8;i++){
    const box=fitAspect(raw,ratio);
    const ticks=logImageTickMargins(box,dpi,bounds,logAxes);
    raw=fitTightMargins(w,h,pad,raw,box,ticks);
  }
  return raw;
}
function imageAxisIntervals(grid,view,logAxes){
  const interval=(axis,size)=>logAxes[axis]?imageLogLimits(view,axis,size):imageViewInterval(view,axis,size);
  return [...interval('x',grid.width),...interval('y',grid.height)];
}
function logImageTickMargins(box,dpi,[x0,x1,y0,y1],logAxes,vector=false){
  // Image Y increases down the canvas except after loss of inversion.
  return numericTickMargins(box.width,box.height,dpi,
    [x0,x1,Math.min(y0,y1),Math.max(y0,y1)],vector,logAxes,y0<y1);
}
function imageAspectRatio(grid,view,logAxes){
  if(!logAxes)return grid.width/grid.height*(view.scaleY/view.scaleX);
  // Mixed scales disable equal aspect. With two log axes the aspect
  // ratio is measured in log units, even if the image itself is blank.
  if(!logAxes.x||!logAxes.y)return null;
  const [x0,x1,y0,y1]=imageAxisIntervals(grid,view,logAxes);
  return Math.max(Math.abs(x1-x0),1e-30)/Math.max(Math.abs(y1-y0),1e-30);
}
function polarLayoutPass(w,h,dpi,raw,backend=false){
  const pad=1.08*12*dpi/72;
  const labelHalfHeight=labelHeight(dpi,backend)/2;
  const leftWidth=(backend==='pgf'?22.37488:backend?26.46875:measuredLabelWidth('180°',dpi,false))/2;
  const rightWidth=(backend==='pgf'?10.625:backend?11.703125:measuredLabelWidth('0°',dpi,false))/2;
  // The hidden theta text is centred at 110% of the radius in display
  // coordinates. Its extents are unchanged by a change in radial limits.
  const box=fitAspect(raw,1),extra=.05*box.width;
  return fitTightMargins(w,h,pad,raw,box,{
    left:extra+leftWidth,right:extra+rightWidth,
    top:extra+labelHalfHeight,bottom:extra+labelHalfHeight,
  });
}
const defaultPolarBox=(w,h)=>({left:w*.125,top:h*.1,width:w*.775,height:h*.8});
function autoPolarSubplot(w,h,dpi){
  let raw=defaultPolarBox(w,h);
  for(let i=0;i<12;i++)raw=polarLayoutPass(w,h,dpi,raw);
  return raw;
}
function automaticSubplot(w,h,grid,equal,dpi,style,lines,vector,view=unscaledView,polarSettled=false,axisLimits=null,logAxes) {
  const px=dpi/72,pad=1.08*12*px;
  // Old tight_layout includes the major tick-label bounds even after axis('off').
  // Use approximate 12 pt glyph bounds where the original uses FreeType.
  let left=pad,top=pad,right=pad,bottom=pad;
  if(equal) {
    // The y=0 tick label is half a sample below the upper edge of
    // imshow's original subplot. It can still expand tight_layout at
    // axis('off'). Match the old glyph allowance approximately.
    const originalH=Math.min(h*0.8,w*0.775*grid.height/grid.width);
    if(!logAxes?.y&&!view.flipY)top+=Math.max(0,imageTopAllowance(vector)*px-originalH/(2*grid.height));
    bottom+=imageBottomAllowance(vector)*px;
  } else if(style===7) {
    if(!vector&&(polarSettled||view.scaleX!==1))return autoPolarSubplot(w,h,dpi);
    // Each vector backend measures the hidden polar tick label bounds
    // separately. These allowances reproduce the paired WXAgg exports.
    top+=polarAllowance(vector)*px;bottom+=polarAllowance(vector)*px;
  } else {
    const data=axisLimits??(style===5||style===6?lineLimits(lines):contourBounds(grid));
    const bounds=cartesianViewLimits(data,view);
    if(bounds&&bounds[0]<bounds[1]&&bounds[2]<bounds[3]){
      let axesWidth=w*.775,axesHeight=h*.8;
      const navigating=view.x!==0||view.y!==0||view.scaleX!==1||view.scaleY!==1;
      // Tick labels may just overhang a zoomed endpoint. Their screen
      // positions depend on the very margins that the labels determine.
      for(let i=0;i<(navigating?8:1);i++){
        const ticks=numericTickMargins(axesWidth,axesHeight,dpi,bounds,vector,logAxes);
        left=pad+ticks.left;right=pad+ticks.right;top=pad+ticks.top;bottom=pad+ticks.bottom;
        if(left+right>=w||top+bottom>=h)break;
        axesWidth=w-left-right;axesHeight=h-top-bottom;
      }
    }
  }
  if(left+right>=w||top+bottom>=h) {
    // Tight layout cannot reserve its padding on a very small canvas.
    left=right=Math.min(pad,w/4);top=bottom=Math.min(pad,h/4);
  }
  return {left,top,width:w-left-right,height:h-top-bottom};
}
function fitAspect({left,top,width,height},ratio){
  if(ratio) {
    if(width/height>ratio){const next=height*ratio;left+=(width-next)/2;width=next;}
    else {const next=width/ratio;top+=(height-next)/2;height=next;}
  }
  return {left,top,width,height};
}
const plotRatio=(grid,equal,style,viewAspect)=>style===7?1:equal?grid.width/grid.height*viewAspect:null;
function toSubplot(w,h,box,wspace=.2,hspace=.2){
  return {left:box.left/w,bottom:1-(box.top+box.height)/h,right:(box.left+box.width)/w,top:1-box.top/h,wspace,hspace};
}
function fromSubplot(w,h,{left,bottom,right,top}){
  return {left:left*w,top:(1-top)*h,width:(right-left)*w,height:(top-bottom)*h};
}
function subplotGridEdges({left,bottom,right,top}){
  // GridSpec builds the right and bottom edges from the single cell's size.
  return [left,top-(top-bottom),left+(right-left),top];
}
export function tightenCartesianLayout(w,h,figure,seed,vector=false,view=unscaledView,reference=seed){
  const dpi=vector?72:figure.dpi,bounds=cartesianViewLimits(cartesianLimits(figure),view);
  if(!bounds)return seed;
  const inchesX=w/figure.dpi,inchesY=h/figure.dpi;
  const width=inchesX*dpi,height=inchesY*dpi;
  const [activeLeft,activeBottom,activeRight,activeTop]=subplotGridEdges(seed);
  const left=activeLeft*width,bottom=activeBottom*height,right=activeRight*width,top=activeTop*height;
  const [xmin,xmax,ymin,ymax]=bounds;
  if(!(xmax>xmin&&ymax>ymin&&right>left&&top>bottom))return seed;
  const xs=tickLabels(xmin,xmax,right-left,dpi,vector);
  const ys=tickLabels(ymin,ymax,top-bottom,dpi,vector);
  const invDataX=1/(xmax-xmin),invDataY=1/(ymax-ymin);
  const dx=(right-left)*invDataX,dy=(top-bottom)*invDataY;
  const tx=(right-left)*(-xmin*invDataX)+left,ty=(top-bottom)*(-ymin*invDataY)+bottom;
  const tickPad=4*dpi/72,heightOfLabel=labelHeight(dpi,vector);
  const ascent=vector==='pgf'?9.11719:vector?9.125:8.64*dpi/72;
  const xCenters=xs.ticks.map(t=>t.v*dx+tx);
  const yCenters=ys.ticks.map(t=>t.v*dy+ty);
  const tickLeft=Math.min(left,...ys.ticks.map(t=>left-(t.width+tickPad)),
    ...xs.ticks.map((t,i)=>xCenters[i]-t.width/2),right-xs.annotationWidth);
  const tickRight=Math.max(right,...xs.ticks.map((t,i)=>xCenters[i]+t.width/2),left+ys.annotationWidth);
  const tickTop=Math.max(top,...yCenters.map(y=>y+heightOfLabel/2),
    top+(ys.annotationWidth?3*dpi/72+ascent:0));
  const tickBottom=Math.min(bottom,...yCenters.map(y=>y-heightOfLabel/2),
    bottom-(xs.ticks.length?heightOfLabel+tickPad:0)-(xs.annotationWidth?3*dpi/72+heightOfLabel:0));

  // Matplotlib inverts transFigure before measuring each overhang, then
  // adds padding in figure units. Keep this order across draw and print.
  const invX=1/width,invY=1/height;
  const pad=1.08*12/72;
  // Toolbar history restores the axes rectangle while the subplot grid
  // retains the layout from the previous view.
  const [gridLeft,gridBottom,gridRight,gridTop]=subplotGridEdges(reference);
  const next={
    left:Math.max(0,gridLeft-tickLeft*invX)+pad/inchesX,
    right:1-(Math.max(0,tickRight*invX-gridRight)+pad/inchesX),
    bottom:Math.max(0,gridBottom-tickBottom*invY)+pad/inchesY,
    top:1-(Math.max(0,tickTop*invY-gridTop)+pad/inchesY)
  };
  return next.left<next.right&&next.bottom<next.top?next:seed;
}
export function initialCartesianLayout(w,h,figure){
  const seed={left:.125,bottom:.1,right:.9,top:.9};
  // WX first lays out the unmaximized client, then the maximized canvas.
  const startup=tightenCartesianLayout(Math.max(w-16,1),Math.max(h-16,1),figure,seed);
  return tightenCartesianLayout(w,h,figure,startup);
}
export function advancePolarSubplot(w,h,dpi,seed,backend=false){
  if(backend===true)backend='ps';
  const scale=backend?72/dpi:1;
  w*=scale;h*=scale;dpi*=scale;
  return toSubplot(w,h,polarLayoutPass(w,h,dpi,fromSubplot(w,h,seed),backend));
}
export function initialPolarPrintLayout(w,h,dpi,settled,backend='ps'){
  if(settled)return toSubplot(w,h,autoPolarSubplot(w,h,dpi));
  let raw=defaultPolarBox(w,h);
  for(let i=0;i<2;i++)raw=polarLayoutPass(w,h,dpi,raw);
  // Calibrate the initial WX screen state against the first PostScript
  // and PGF clips. Later prints measure the preceding layout instead.
  const startupCorrection=(backend==='pgf'?.0539055:.0538333333333)*dpi/100;
  if(raw.height>raw.width)raw={...raw,left:raw.left-startupCorrection,width:raw.width+2*startupCorrection};
  else raw={...raw,top:raw.top-startupCorrection,height:raw.height+2*startupCorrection};
  return toSubplot(w,h,raw);
}
export function subplotParameters(w,h,{grid,style,lines,dpi,sliceAxisLimits,contourAxisLimits,logAxes},
    {view=unscaledView,polarSettled=false,rasterImageMetrics}={}){
  const equal=style===1||style===4;
  const raw=equal?(logAxes?logImageSubplot(w,h,grid,dpi,view,logAxes,imageAspectRatio(grid,view,logAxes)):
    autoImageSubplot(w,h,grid,dpi,view,rasterImageMetrics)):
    automaticSubplot(w,h,grid,equal,dpi,style,lines,false,view,polarSettled,sliceAxisLimits??contourAxisLimits,logAxes);
  return toSubplot(w,h,raw);
}
export function tightenSubplot(w,h,{grid,style,lines,dpi,sliceAxisLimits,contourAxisLimits,logAxes},view,seed,vector=false,reference=seed){
  const equal=style===1||style===4;
  if(vector)dpi=72;
  const px=dpi/72,pad=1.08*12*px,raw=fromSubplot(w,h,seed);
  const ratio=equal?imageAspectRatio(grid,view,logAxes):plotRatio(grid,equal,style,view.scaleY/view.scaleX);
  const box=fitAspect(raw,ratio);
  if(equal&&logAxes){
    const bounds=imageAxisIntervals(grid,view,logAxes);
    const [x0,x1,y0,y1]=bounds;
    if(x0===x1||y0===y1)return seed;
    const ticks=logImageTickMargins(box,dpi,bounds,logAxes,vector);
    const gridBox=fromSubplot(w,h,reference);
    return toSubplot(w,h,fitTightMargins(w,h,pad,gridBox,box,ticks),reference.wspace,reference.hspace);
  }
  const bounds=equal?[-.5,grid.width-.5,-.5,grid.height-.5]:cartesianViewLimits(
    sliceAxisLimits??contourAxisLimits??(style===5||style===6?lineLimits(lines):contourBounds(grid)),view);
  const ticks=equal?imageTickMargins(grid,view,box.width,box.height,dpi,vector):
    style===7?{left:0,right:0,top:polarAllowance(vector)*px,bottom:polarAllowance(vector)*px}:
    bounds&&bounds[0]<bounds[1]&&bounds[2]<bounds[3]&&box.width>0&&box.height>0?
      numericTickMargins(box.width,box.height,dpi,bounds,vector,logAxes):{left:0,right:0,top:0,bottom:0};
  // Measure the active axes against the figure's GridSpec rectangle.
  // History can restore an axes position without restoring that grid.
  const gridBox=reference===seed?raw:fromSubplot(w,h,reference);
  return toSubplot(w,h,fitTightMargins(w,h,pad,gridBox,box,ticks),reference.wspace,reference.hspace);
}
function putImage(canvas,figure,box,clip,flipY) {
  const ctx=canvas.getContext('2d'),{grid,color}=figure;
  if(!grid.width||!grid.height)throw new Error('zero-size array to reduction operation minimum which has no identity');
  const out=ctx.getImageData(0,0,canvas.width,canvas.height);
  paintAggImage(out,rgba(grid.data,cols[color]),grid.width,grid.height,box,clip,false,flipY);
  ctx.putImageData(out,0,0);
}
function contourProjection(figure,box,axisLimits,canvasHeight,relative,yUp){
  const {grid,logAxes}=figure;
  // Compose the axes affine and vertical flip before applying the matrix.
  // SVG path definitions omit the page-height translation until their use.
  const [xmin,xmax,ymin,ymax]=axisLimits??[0,grid.width-1,0,grid.height-1];
  if(!(xmax>xmin&&ymax>ymin))return null;
  const xInv=1/(xmax-xmin),yInv=1/(ymax-ymin);
  const xScale=box.width*xInv,yScale=box.height*yInv;
  const xTranslate=box.width*(-xmin*xInv)+box.left;
  const bottom=box.yOrigin??canvasHeight-(box.top+box.height);
  const yOrigin=box.height*(-ymin*yInv)+bottom;
  const yTranslate=yUp?yOrigin:(relative?0:canvasHeight)-yOrigin;
  const ySlope=yUp?yScale:-yScale;
  return ([x,y])=>{
    if(logAxes?.x){if(!(x>0))return null;x=Math.log10(x);}
    if(logAxes?.y){if(!(y>0))return null;y=Math.log10(y);}
    return [x*xScale+xTranslate,y*ySlope+yTranslate];
  };
}
function projectContourPath(path,project,closed=false){
  const points=path.map(project),gaps=points.indexOf(null);
  if(gaps<0)return [points];
  // A contour may straddle a nonpositive coordinate. Discard invalid
  // vertices but never connect strokes across a masked path segment.
  const paths=[];
  let run=[];
  const append=()=>{if(run.length>=(closed?3:2))paths.push(run);run=[];};
  for(let i=0;i<points.length;i++){
    const point=points[(i+(closed?gaps+1:0))%points.length];
    if(point)run.push(point);
    else append();
  }
  append();
  return paths;
}
const contourTraceCache=new WeakMap();
function tracedContours(grid,filled){
  let cached=contourTraceCache.get(grid);
  if(!cached)contourTraceCache.set(grid,cached={});
  const key=filled?'fills':'lines';
  if(!cached[key]){
    const [min,max]=limits(grid.data),levels=contourLevels(min,max,filled);
    const intervals=filled?levels.slice(1).map((hi,i)=>[i===0&&levels[i]===min?min-1:levels[i],hi]):
      levels.map(level=>[level,level]);
    cached[key]={levels,paths:traceContourGrid(grid,intervals)};
  }
  return cached[key];
}
// Group each original contour collection into the compound paths returned
// by Matplotlib. SVG stores path definitions in flipped display coordinates
// and translates their uses by the page height.
export function* contourCollections(figure,box,{canvasHeight,filled=false,axisLimits=null,relative=false,colorMode=true,yUp=false}){
  const {grid,style,color}=figure;
  if(!grid.width||!grid.height)throw new Error('zero-size array to reduction operation minimum which has no identity');
  const project=contourProjection(figure,box,axisLimits,canvasHeight,relative,yUp);
  if(!project)return;
  const {levels,paths}=tracedContours(grid,filled),table=lut(cols[color],colorMode);
  for(const [i,collection] of paths.entries()){
    const level=filled?(levels[i]+levels[i+1])/2:levels[i];
    const k=colorIndex(level,levels[0],levels.at(-1))*4;
    const rgb=!filled&&style===3?[0,0,0]:table.subarray(k,k+3);
    const compounds=collection.map(compound=>
      compound.flatMap(path=>projectContourPath(path,project,filled))).filter(compound=>compound.length);
    yield {compounds,color:rgb};
  }
}
function strokeClip(clip,canvasHeight){
  // RendererAgg::set_clipbox rounds both endpoints independently.
  const left=Math.round(clip.left),top=Math.round(clip.top);
  const bottom=clip.yOrigin==null?clip.top+clip.height:canvasHeight-clip.yOrigin;
  return {left,top,width:Math.round(clip.left+clip.width)-left,height:Math.round(bottom)-top};
}
function drawContours(canvas,figure,box,clip,axisLimits,filled=false) {
  const ctx=canvas.getContext('2d');
  let out;
  clip=strokeClip(clip,canvas.height);
  for(const {compounds,color} of contourCollections(figure,box,{filled,axisLimits,canvasHeight:canvas.height})){
    if(!compounds.length)continue;
    out??=ctx.getImageData(0,0,canvas.width,canvas.height);
    for(const compound of compounds){
      if(filled)paintAggPolygons(out,compound,color,1,clip,{binary:true,collection:true});
      else for(const points of compound)paintAggPolygons(out,[points],color,1,clip,{stroke:figure.dpi/72,collection:true});
    }
  }
  if(out)ctx.putImageData(out,0,0);
}
export function* sliceGeometry(figure,box,vector=false,canvasHeight=null,bounds=sliceLimits(figure)) {
  if(!bounds)return;
  const [xmin,xmax,ymin,ymax]=bounds,polar=figure.style===7;
  const rmax=polar?ymax:0,radius=Math.min(box.width,box.height)/2;
  const invX=1/(xmax-xmin),invY=1/(ymax-ymin);
  const xScale=box.width*invX,yScale=box.height*invY;
  // RendererAgg pre-composes the data, axes and Y-flip matrices. For a
  // large value offset the translation must be rounded before applying
  // the affine to each point, as in the original compiled path.
  const agg=canvasHeight!==null;
  const xTranslate=box.width*(-xmin*invX)+box.left;
  const bottom=agg?(box.yOrigin??canvasHeight-(box.top+box.height)):0;
  const yTranslate=agg?canvasHeight-(box.height*(-ymin*invY)+bottom):0;
  const cartesianX=x=>agg?x*xScale+xTranslate:box.left+(vector?(x-xmin)*xScale:(x-xmin)/(xmax-xmin)*box.width);
  const cartesianY=y=>agg?-y*yScale+yTranslate:box.top+(1-(y-ymin)/(ymax-ymin))*box.height;

  for(const line of figure.lines) {
    const paths=[];let path=[];
    const end=()=>{if(path.length>1)paths.push(path);path=[];};
    for(let i=0;i<line.x.length;i++) {
      const v=line.y[i];
      if(!Number.isFinite(v)){end();continue;}
      const px=polar?box.left+box.width/2+Math.cos(line.x[i])*(v/rmax)*radius:cartesianX(line.x[i]);
      const py=polar?box.top+box.height/2-Math.sin(line.x[i])*(v/rmax)*radius:cartesianY(v);
      if(!Number.isFinite(px)||!Number.isFinite(py)){end();continue;}
      path.push([px,py]);
    }
    end();
    yield {paths,alpha:line.alpha,originalVertices:line.x.length};
  }
}
function drawLines(canvas,figure,box,clip,bounds) {
  const ctx=canvas.getContext('2d'),out=ctx.getImageData(0,0,canvas.width,canvas.height);
  const polar=figure.style===7;
  const viewport={left:0,top:0,width:canvas.width,height:canvas.height};
  // The clip patch stays at the axes, even when the data radii grow.
  const mask=polar?polarClipMask(canvas.width,canvas.height,clip,viewport):null;
  clip=polar?viewport:strokeClip(clip,canvas.height);
  for(const line of sliceGeometry(figure,box,false,canvas.height,bounds))
    paintAggPolygons(out,line.paths,[0,0,0],line.alpha,clip,
      {mask,stroke:figure.dpi/72,square:true,originalVertices:line.originalVertices});
  ctx.putImageData(out,0,0);
}
export function figureBoxes(width,height,figure,
    {view=unscaledView,subplot=null,vector=false,polarSettled=false,cartesianLayout=null,rasterImageMetrics}={}){
  const contourAxes=contourStyle(figure.style)&&(figure.contourAxisLimits||view.limits)
    ?cartesianViewLimits(cartesianLimits(figure),view):null;
  if(cartesianLayout&&!subplot&&(!vector||vector==='ps'||vector==='pgf')){
    const dpi=figure.dpi,w=vector?width:width/dpi*dpi,h=vector?height:height/dpi*dpi;
    const [left,bottom,right,top]=subplotGridEdges(cartesianLayout);
    const box={left:left*w,top:height-top*h,width:right*w-left*w,height:top*h-bottom*h,yOrigin:bottom*h};
    return {box,transformed:box,contourAxes};
  }
  const equal=isImageStyle(figure.style);
  const dpi=vector?72:figure.dpi;
  const ratio=equal?imageAspectRatio(figure.grid,view,figure.logAxes):
    plotRatio(figure.grid,equal,figure.style,view.scaleY/view.scaleX);
  const {logAxes,invalidLogAxes}=figure;
  const tickLogAxes=invalidLogAxes?
    {x:logAxes.x&&!invalidLogAxes.x,y:logAxes.y&&!invalidLogAxes.y}:logAxes;
  const raw=subplot?fromSubplot(width,height,subplot):equal&&!vector?
    (maskedImageExtent(figure)?logImageSubplot(width,height,figure.grid,dpi,view,figure.logAxes,ratio):
      autoImageSubplot(width,height,figure.grid,dpi,view,rasterImageMetrics)):
    automaticSubplot(width,height,figure.grid,equal,dpi,figure.style,figure.lines,vector,view,polarSettled,figure.sliceAxisLimits??figure.contourAxisLimits,tickLogAxes);
  const box=fitAspect(raw,ratio);
  const transformed=contourAxes?box:{left:box.left+view.x*box.width,top:box.top+view.y*box.height,width:box.width*view.scaleX,height:box.height*view.scaleY};
  return {box,transformed,contourAxes};
}
export function render(canvas,figure,options={}) {
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  if(!figure)return;
  const {box,transformed,contourAxes}=figureBoxes(canvas.width,canvas.height,figure,options);
  ctx.save();ctx.beginPath();ctx.rect(box.left,box.top,box.width,box.height);ctx.clip();
  if(isImageStyle(figure.style)&&!maskedImageExtent(figure))putImage(canvas,figure,transformed,box,options.view?.flipY);
  if(figure.style===3)drawContours(canvas,figure,transformed,box,contourAxes,true);
  if(figure.style===2||figure.style===3)drawContours(canvas,figure,transformed,box,contourAxes);
  if(figure.style===5||figure.style===6)drawLines(canvas,figure,box,box,cartesianViewLimits(sliceLimits(figure),options.view??unscaledView));
  if(figure.style===7)drawLines(canvas,figure,transformed,box);
  ctx.restore();
}
