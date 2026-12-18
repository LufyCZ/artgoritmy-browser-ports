import {nativeLine} from './GdiLines.js';
import {drawInsideFrameEllipse,drawNullPenEllipse} from '../../../../_runtime/gdi-ellipse-path.mjs';

// Delphi TColor is $00BBGGRR; the pixel buffer is opaque RGBA on little-endian hosts.
export const rgba = color => (0xff000000 | color) >>> 0;
export const cssColor = value => parseInt(value.slice(1).match(/../g).reverse().join(''), 16);
export const tileRects = [[4,1],[0,0],[1,0],[0,1],[1,1],[2,0],[3,0],[2,2],[3,2],[2,3],[3,3],[0,2],[1,2],[0,3],[1,3]];
const maxBitmapPixels = 67108864;
const atlasStripPixels = 1048576;
const bmpBandPixels = 1048576;

export function bitmap(width, height, color = 0) {
  if (width <= 0 || height <= 0) throw Error('Invalid image size');
  if (width * height > maxBitmapPixels) throw Error('Out of system resources');
  try { return {width, height, pixels: new Uint32Array(width * height).fill(rgba(color))}; }
  catch { throw Error('Out of memory'); }
}

export function fillRect(image, left, top, right, bottom, color) {
  if (left > right) [left, right] = [right, left];
  if (top > bottom) [top, bottom] = [bottom, top];
  left = Math.max(0, left); right = Math.min(image.width, right);
  for (let y = Math.max(0, top); y < Math.min(image.height, bottom); y++) {
    if (left < right) image.pixels.fill(color, y * image.width + left, y * image.width + right);
  }
}

// GDI Rectangle excludes right/bottom and contracts another pixel for PS_NULL.
export function nullPenRectangle(image, left, top, right, bottom, color) {
  if (right-left > 1 && bottom-top > 1) fillRect(image, left, top, right-1, bottom-1, color);
}

function ellipseSpans(image, cx, cy, rx, ry, color) {
  if(rx<=0 || ry<=0) return;
  const end=Math.min(image.height-1,Math.floor(cy+ry));
  for(let y=Math.max(0,Math.ceil(cy-ry));y<=end;y++) {
    const half=rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2));
    fillRect(image,Math.ceil(cx-half),y,Math.floor(cx+half)+1,y+1,color);
  }
}

// GDI exposes four cubic quadrants through GetPath. Its ellipse fill follows
// straight chords after hybrid subdivision rather than a continuous conic.
// Splitting while a component's endpoint second difference exceeds 2/3 gives
// the half-pixel chord-error limit also used by GDI's other Bézier tools.
function quadrant(rx, ry) {
  const k = (4/3)*Math.tan(Math.PI/8);
  const points = [[rx,0]];
  const mid = (a,b) => [(a[0]+b[0])/2,(a[1]+b[1])/2];
  function split(a,b,c,d) {
    const error = Math.max(
      Math.abs(a[0]-2*b[0]+c[0]), Math.abs(a[1]-2*b[1]+c[1]),
      Math.abs(d[0]-2*c[0]+b[0]), Math.abs(d[1]-2*c[1]+b[1]));
    if(error<=2/3) { points.push(d); return; }
    const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d);
    const abc=mid(ab,bc),bcd=mid(bc,cd),c0=mid(abc,bcd);
    split(a,ab,abc,c0); split(c0,bcd,cd,d);
  }
  split([rx,0],[rx,k*ry],[k*rx,ry],[0,ry]);
  return points;
}

function chordSpans(image, cx, cy, rx, ry, color) {
  if(rx<=0 || ry<=0) return;
  const points=quadrant(rx,ry);
  let edge=1;
  const farthestRow=Math.max(cy,image.height-1-cy);
  for(let dy=cy-Math.floor(cy);dy<=Math.min(ry,farthestRow);dy++) {
    while(points[edge][1]<dy) edge++;
    const [xa,ya]=points[edge-1], [xb,yb]=points[edge];
    const half=xa+(xb-xa)*(dy-ya)/(yb-ya);
    const left=Math.ceil(cx-half), right=Math.floor(cx+half)+1;
    fillRect(image,left,cy-dy,right,cy-dy+1,color);
    if(dy) fillRect(image,left,cy+dy,right,cy+dy+1,color);
  }
}

function ellipseSurface(image){
  return {
    height:image.height,
    rectangle:(l,t,r,b,color)=>fillRect(image,l,t,r,b,color),
  };
}

export function fillEllipse(image, left, top, right, bottom, color) {
  drawNullPenEllipse(ellipseSurface(image),Math.min(left,right),Math.min(top,bottom),
    Math.max(left,right),Math.max(top,bottom),color);
}

export function ellipse(image, left, top, right, bottom, width, pen, brush) {
  if(width>1&&width<right-left&&width<bottom-top){
    drawInsideFrameEllipse(ellipseSurface(image),left,top,right,bottom,width,pen,brush);
    return;
  }
  const cx=(left+right)/2,cy=(top+bottom)/2;
  const rx=Math.abs(right-left)/2,ry=Math.abs(bottom-top)/2;
  ellipseSpans(image,cx,cy,rx-2/16,ry-2/16,pen);
  // The hole benefits from the same chord raster. The outer stroke is kept
  // separate: GDI widens the centerline rather than just filling more chords.
  chordSpans(image,cx,cy,rx-width-1/16,ry-width-1/16,brush);
}

export function line(image, x1, y1, x2, y2, width, color) {
  const horizontal=y1===y2, vertical=x1===x2;
  if(!horizontal && !vertical) throw Error('Invalid graphic operation');
  const start=horizontal?Math.min(x1,x2):Math.min(y1,y2);
  const end=horizontal?Math.max(x1,x2):Math.max(y1,y2);
  const axis=horizontal?y1:x1;
  const low=Math.trunc(width/2), high=width-low;
  const spans=end>start && nativeLine(width,horizontal,horizontal?x2<x1:y2<y1);
  if(spans){
    for(let i=0;i<width;i++){
      const a=start+spans[2*i],b=end+spans[2*i+1],q=axis-low+i;
      if(horizontal) fillRect(image,a,q,b,q+1,color);
      else fillRect(image,q,a,q+1,b,color);
    }
    return;
  }
  // Thin lines omit the final endpoint. Wide pens add rounded caps centered
  // on both endpoints. Native cap extents contract by about 3/16 of a pixel.
  const radius=width/2-3/16;
  for(let d=-low;d<high;d++) {
    const cap=width>1 && Math.abs(d)<=radius;
    const extend=cap?Math.floor(Math.sqrt(radius*radius-d*d)):0;
    let from=start-extend, until=end+extend+Number(cap);
    if(d===-low) {
      // The top/left tangent of an even-width GDI cap is not symmetric:
      // different endpoints survive on horizontal and vertical lines.
      if(horizontal && (width===2 || width===4 || width===6)) {
        from++;
        until++;
      } else if(!horizontal && (width===2 || width===12)) {
        until++;
      }
    }
    if(horizontal) fillRect(image,from,axis+d,until,axis+d+1,color);
    else fillRect(image,axis+d,from,axis+d+1,until,color);
  }
}

// FUN_004eeccc calls VCL ScanLine, which maps logical rows top-down even for
// a positive-height, bottom-up DIB (00457598 reverses the row index).
// The extra allocated bottom row and right column are outside the sample grid.
function averageInto(source, target, left, top) {
  const width = Math.trunc(source.width / 3), height = Math.trunc(source.height / 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
      const p = source.pixels[(y*3+dy)*source.width+x*3+dx];
      r += p & 255; g += (p >>> 8) & 255; b += (p >>> 16) & 255;
    }
    target.pixels[(top+y)*target.width+left+x] = rgba(Math.trunc(r/9) | (Math.trunc(g/9)<<8) | (Math.trunc(b/9)<<16));
  }
}

export function average3(source) {
  const result = bitmap(Math.trunc(source.width/3),Math.trunc(source.height/3));
  averageInto(source,result,0,0);
  return result;
}

function paintAtlas(image, settings, multiplier, originX=0, originY=0) {
  const {lineWidth:w, gap:g, lines:n, tileSize:s, background, foreground} = settings;
  const factor = 3*multiplier, size = s*factor;
  const bg = rgba(background), fg = rgba(foreground), stroke = w*factor;
  const full = (w*2+g*2)*n;
  const containsPaint = (l,t,r,b) =>
    r>originX && b>originY && l<originX+image.width && t<originY+image.height;
  const eraseEllipse = (l,t,r,b) => {
    if(containsPaint(l,t,r,b)) fillEllipse(image,l-originX,t-originY,r-originX,b-originY,bg);
  };
  const eraseRectangle = (l,t,r,b) =>
    nullPenRectangle(image,l-originX,t-originY,r-originX,b-originY,bg);
  const strokeLine = (l,t,r,b) =>
    line(image,l-originX,t-originY,r-originX,b-originY,stroke,fg);
  const circles = (ox,oy) => {
    for (let i=0;i<n;i++) {
      const a = g*factor-1+i*factor*(w+g), b = (g+full)*factor-i*factor*(w+g);
      if(containsPaint(ox+a,oy+a,ox+b,oy+b)){
        ellipse(image,ox+a-originX,oy+a-originY,ox+b-originX,oy+b-originY,stroke,fg,bg);
      }
    }
  };
  const offset = i => g*factor+Math.trunc(w*factor/2)+i*factor*(w+g);
  circles(0,0);
  for(let i=0;i<n;i++) strokeLine(3*size,offset(i),4*size+2,offset(i));
  eraseRectangle(2*size,0,3*size+1,size);
  for(let i=0;i<n;i++) strokeLine(0,2*size+offset(i),2*size+2,2*size+offset(i));
  for(let i=0;i<n;i++) strokeLine(0,3*size+offset(i),2*size+2,3*size+offset(i));
  eraseEllipse(0,2*size,2*size,4*size);
  circles(0,2*size);
  eraseRectangle(2*size,2*size,4*size,4*size);
  for(let i=0;i<n;i++) strokeLine(2*size+offset(i),0,2*size+offset(i),4*size+2);
  for(let i=0;i<n;i++) strokeLine(3*size+offset(i),2*size+2,3*size+offset(i),4*size+2);
  eraseEllipse(2*size,2*size,4*size,4*size);
  circles(2*size,2*size);
}

export function generateAtlas(settings, multiplier = 1) {
  const size=settings.tileSize*multiplier*3;
  const image=bitmap(7*size,6*size,settings.background);
  paintAtlas(image,settings,multiplier);
  return average3(image);
}

export function mosaicAtlas(settings, multiplier) {
  const size=settings.tileSize*multiplier*3;
  if(size<=0) throw Error('Invalid image size');
  if(7*6*size*size<=atlasStripPixels) return generateAtlas(settings,multiplier);
  const background=rgba(settings.background);
  let strip;
  return {
    copyTile(target,ax,ay,dx,dy,width,height){
      // Reuse one supersampling buffer across tiles. Every strip starts
      // on a 3-pixel boundary to keep the original averaging phase.
      const step=Math.min(height,Math.max(1,Math.floor(atlasStripPixels/(9*width))));
      strip??=bitmap(Math.min(atlasStripPixels,size*size),1,settings.background);
      strip.width=width*3;
      for(let y=0;y<height;y+=step){
        strip.height=Math.min(step,height-y)*3;
        strip.pixels.fill(background,0,strip.width*strip.height);
        paintAtlas(strip,settings,multiplier,ax*3,(ay+y)*3);
        averageInto(strip,target,dx,dy+y);
      }
    }
  };
}

export function drawMosaic(target, atlas, pattern, settings, multiplier = 1, atlasBacking = null, bandTop = null) {
  const size = settings.tileSize*multiplier;
  const top = bandTop ?? 0;
  const patternHeight = pattern.rows*size;
  const firstRow = bandTop === null ? 0 : Math.floor(top/patternHeight);
  const rowLimit = bandTop === null ? settings.rows : Math.min(settings.rows,Math.ceil((top+target.height)/patternHeight));
  const copiedTiles=new Map();
  // FUN_004ef89c clears using Image1's dimensions even when drawing the export bitmap.
  fillRect(target,0,-top,1350,1350-top,rgba(settings.background));
  for(let column=0;column<settings.columns;column++) for(let row=firstRow;row<rowLimit;row++) {
    for(let x=0;x<pattern.columns;x++) for(let y=0;y<pattern.rows;y++) {
      const id = pattern.cells[x*50+y];
      if (!tileRects[id]) throw Error('Access violation');
      const [sx,sy] = tileRects[id];
      const dx = (pattern.columns*column+x)*size, dy = (pattern.rows*row+y)*size-top;
      const startY = Math.max(0,-dy);
      if(atlas.copyTile){
        const ax=sx*size,ay=sy*size+startY,offsetY=dy+startY;
        const width=Math.min(size,target.width-dx,atlasBacking?atlasBacking.width-ax:size);
        const height=Math.min(size-startY,target.height-offsetY,atlasBacking?atlasBacking.height-ay:size);
        if(width<=0||height<=0)continue;
        const key=id*size+startY;
        const previous=copiedTiles.get(key);
        if(previous&&width<=previous.width&&height<=previous.height){
          for(let row=0;row<height;row++){
            const start=(previous.y+row)*target.width+previous.x;
            target.pixels.copyWithin((offsetY+row)*target.width+dx,start,start+width);
          }
        }else{
          atlas.copyTile(target,ax,ay,dx,offsetY,width,height);
          copiedTiles.set(key,{x:dx,y:offsetY,width,height});
        }
        continue;
      }
      for(let j=startY;j<size && dy+j<target.height;j++) {
        if (dx>=target.width) continue;
        for(let i=0;i<size && dx+i<target.width;i++) {
          const ax=sx*size+i, ay=sy*size+j;
          if (atlasBacking && (ax>=atlasBacking.width || ay>=atlasBacking.height)) continue;
          if (ax<atlas.width && ay<atlas.height) target.pixels[(dy+j)*target.width+dx+i]=atlas.pixels[ay*atlas.width+ax];
          else target.pixels[(dy+j)*target.width+dx+i]=rgba(0xffffff);
        }
      }
    }
  }
  return target;
}

export function decodeBMP(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if (bytes.length<54 || view.getUint16(0,true)!==0x4d42) throw Error('Bitmap image is not valid');
  const offset=view.getUint32(10,true), width=view.getInt32(18,true), signedHeight=view.getInt32(22,true);
  const depth=view.getUint16(28,true), height=Math.abs(signedHeight), stride=Math.trunc((width*depth+31)/32)*4;
  if (![24,32].includes(depth) || view.getUint32(30,true)!==0 || offset+stride*height>bytes.length) throw Error('Bitmap image is not valid');
  const image=bitmap(width,height);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const p=offset+(signedHeight>0?height-1-y:y)*stride+x*(depth/8);
    image.pixels[y*width+x]=rgba(bytes[p+2]|bytes[p+1]<<8|bytes[p]<<16);
  }
  return image;
}

function bmpHeader(width,height) {
  if(width<=0||height<=0)throw Error('Invalid image size');
  const size=54+width*height*4;
  if(size>0xffffffff)throw Error('Out of system resources');
  const bytes=new Uint8Array(54), view=new DataView(bytes.buffer);
  view.setUint16(0,0x4d42,true); view.setUint32(2,size,true); view.setUint32(10,54,true);
  view.setUint32(14,40,true); view.setInt32(18,width,true); view.setInt32(22,height,true);
  view.setUint16(26,1,true); view.setUint16(28,32,true); view.setUint32(34,size-54,true);
  return bytes;
}

function putBmpRows(image, bytes, offset) {
  // Native VCL writes 32-bit BI_RGB with a zero reserved byte, not an alpha channel.
  const stride=image.width*4;
  for(let y=0;y<image.height;y++) for(let x=0;x<image.width;x++) {
    const color=image.pixels[y*image.width+x], p=offset+(image.height-1-y)*stride+x*4;
    bytes[p]=color>>>16; bytes[p+1]=color>>>8; bytes[p+2]=color;
  }
}

export function encodeBMP(image) {
  const header=bmpHeader(image.width,image.height);
  const bytes=new Uint8Array(54+4*image.width*image.height);
  bytes.set(header);
  putBmpRows(image,bytes,54);
  return bytes;
}

export function prepareBmpBands(width,height) {
  const header=bmpHeader(width,height);
  const step=Math.min(height,Math.max(1,Math.floor(bmpBandPixels/width)));
  const band=bitmap(width,step);
  const bytes=new Uint8Array(width*step*4);
  return draw=>{
    const parts=[header];
    for(let bottom=height;bottom>0;){
      band.height=Math.min(step,bottom);
      bottom-=band.height;
      band.pixels.fill(rgba(0),0,width*band.height);
      draw(band,bottom);
      putBmpRows(band,bytes,0);
      parts.push(new Blob([bytes.subarray(0,width*band.height*4)]));
    }
    return new Blob(parts,{type:'image/bmp'});
  };
}

export function stretchBitmap(image,width,height) {
  const result=bitmap(width,height);
  for(let y=0;y<height;y++) {
    const row=Math.floor(((y+1)*image.height-1)/height)*image.width;
    for(let x=0;x<width;x++) {
      const sourceX=Math.floor(((x+1)*image.width-1)/width);
      result.pixels[y*width+x]=image.pixels[row+sourceX];
    }
  }
  return result;
}

export function blit(canvas, image) {
  canvas.width=image.width; canvas.height=image.height;
  const context=canvas.getContext('2d');
  if (!context) throw Error('Canvas does not allow drawing');
  context.putImageData(new ImageData(new Uint8ClampedArray(image.pixels.buffer),image.width,image.height),0,0);
}
