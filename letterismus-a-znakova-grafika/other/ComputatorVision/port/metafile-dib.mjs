import { stretchHalftone } from '../../../../_runtime/gdi-halftone/stretch.mjs';
import { decodeBMP } from './runtime.js';

const COPY = 0xcc;
const ALL = 0xffffff;
const malformed = () => new Error('Metafile is not valid.');
const unsupported = feature => new Error('This metafile uses an unsupported drawing operation (' + feature + ').');

function bytesOf(view, offset, length = view.byteLength - offset) {
  if (offset < 0 || length < 0 || offset + length > view.byteLength) throw malformed();
  return new Uint8Array(view.buffer, view.byteOffset + offset, length);
}

function readDib(args, headerAt, bitsAt, headerBytes, bitBytes, band, withAlpha = false, fullScanPayload = false) {
  const head = new DataView(args.buffer, args.byteOffset + headerAt, args.byteLength - headerAt);
  const size = head.getUint32(0, true), core = size === 12;
  if (!(core || size >= 40) || size > head.byteLength) throw malformed();
  const width = core ? head.getUint16(4, true) : head.getInt32(4, true);
  const signedHeight = core ? head.getUint16(6, true) : head.getInt32(8, true);
  const height = Math.abs(signedHeight), depth = head.getUint16(core ? 10 : 14, true);
  const encoding = core ? 0 : head.getUint32(16, true);
  const passThrough = encoding === 4 || encoding === 5;
  const rle = encoding === 1 || encoding === 2;
  if (width <= 0 || height <= 0 || (!passThrough && ![1, 4, 8, 16, 24, 32].includes(depth))) throw malformed();
  if (![0, 1, 2, 3, 4, 5, 6].includes(encoding)) throw unsupported('embedded bitmap compression ' + encoding);
  if (rle && (signedHeight < 0 || depth !== (encoding === 1 ? 8 : 4))) throw malformed();
  const colors = passThrough ? 0 : (core ? 0 : head.getUint32(32, true)) || (depth <= 8 ? 1 << depth : 0);
  if (!passThrough && depth <= 8 && colors > 1 << depth) throw malformed();
  const masks = size === 40 && (encoding === 3 || encoding === 6) ? (encoding === 6 ? 16 : 12) : 0;
  const minimumHeader = size + masks + colors * (core ? 3 : 4);
  // Playback ignores a scan interval that extends beyond the declared
  // DIB. The bit buffer begins at the first supplied row, not scan zero.
  const rows = band ? (band.start + band.count <= height ? band.count : 0) : height;
  const bandTop = rows && band ? height - band.start - rows : 0;
  if (!passThrough && width * rows > 4_000_000) throw unsupported('large embedded bitmap');
  if (rle && band && (band.start || band.count !== height)) throw malformed();
  const pixelStart = bitsAt ?? headerAt + minimumHeader;
  const stride = Math.ceil(width * depth / 32) * 4;
  if(fullScanPayload && !rle && !passThrough && pixelStart+stride*height>args.byteLength) {
    // The raw WMF converter drops SETDIBTODEV unless the complete DIB
    // storage is present, even when the record requests a short scan band.
    return {width,height,pixels:new Uint32Array(0),skipped:true};
  }
  const count = rle || passThrough
    ? head.getUint32(20, true) || bitBytes || (args.byteLength - pixelStart)
    : stride * rows;
  if (headerBytes !== undefined && headerBytes < minimumHeader) throw malformed();
  if (bitBytes !== undefined && bitBytes < count) throw malformed();
  const header = bytesOf(args, headerAt, minimumHeader);
  const bits = bytesOf(args, pixelStart, count);
  // The reference desktop does not draw the JPEG/PNG printer pass-through.
  if (!rows || passThrough) return {width, height, bandTop, bandEnd:0, pixels:new Uint32Array(0)};
  const bmp = new Uint8Array(14 + header.length + bits.length);
  const view = new DataView(bmp.buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(2, bmp.length, true);
  view.setUint32(10, 14 + header.length, true);
  bmp.set(header, 14);
  bmp.set(bits, 14 + header.length);
  if (core) view.setUint16(20, rows, true);
  else view.setInt32(22, signedHeight < 0 ? -rows : rows, true);
  try {
    const bitmap = {...decodeBMP(bmp.buffer), height, depth, bandTop, bandEnd:bandTop + rows};
    if (withAlpha) {
      if (depth !== 32 || ![0,3].includes(encoding)) throw malformed();
      const alpha=new Uint8Array(width*rows);
      for (let y=0;y<rows;y++) {
        const row=signedHeight<0?y:rows-1-y;
        for (let x=0;x<width;x++) alpha[y*width+x]=bits[(row*width+x)*4+3];
      }
      bitmap.alpha=alpha;
    }
    return bitmap;
  }
  catch { throw malformed(); }
}

function embeddedDibSpans(args,offset,fixed) {
  const u = at => args.getUint32(at,true);
  const header = u(offset)-8, headerBytes = u(offset+4), bits = u(offset+8)-8, bitBytes = u(offset+12);
  if (header<fixed || bits<fixed || !headerBytes || !bitBytes ||
      header+headerBytes>args.byteLength || bits+bitBytes>args.byteLength ||
      (header<bits+bitBytes && bits<header+headerBytes)) throw malformed();
  return [header,bits,headerBytes,bitBytes];
}

function patternTile(args,offset,fixed) {
  const tile=readDib(args,...embeddedDibSpans(args,offset,fixed));
  if (!tile.pixels.length) throw unsupported('brush pattern bitmap');
  return tile;
}

export function readMetafilePenTile(args,styleEntries) {
  return patternTile(args,4,44+styleEntries*4);
}

export function readMetafileBrushTile(args,mono) {
  const usage=args.getUint32(4,true);
  if (!mono) {
    if (usage) throw unsupported('brush bitmap palette indices');
    return {tile:patternTile(args,8,24)};
  }
  if (![0,2].includes(usage)) throw unsupported('monochrome brush palette');
  const [header,bits,headerBytes,bitBytes]=embeddedDibSpans(args,8,24);
  if (headerBytes<40) throw malformed();
  const head=new DataView(args.buffer,args.byteOffset+header,headerBytes);
  const size=head.getUint32(0,true), width=head.getInt32(4,true), signedHeight=head.getInt32(8,true);
  const height=Math.abs(signedHeight), stride=Math.ceil(width/32)*4;
  if (size<40 || size>headerBytes || width<=0 || !height || head.getUint16(12,true)!==1 ||
      head.getUint16(14,true)!==1 || head.getUint32(16,true)!==0 || stride*height>bitBytes) throw malformed();
  if (width*height>4_000_000) throw unsupported('large monochrome brush');
  const bytes=bytesOf(args,bits,bitBytes), pixels=new Uint8Array(width*height);
  for (let y=0;y<height;y++) {
    const row=(signedHeight<0?y:height-y-1)*stride;
    for (let x=0;x<width;x++) pixels[y*width+x]=(bytes[row+(x>>3)]>>(7-(x&7)))&1;
  }
  return {tile:{width,height,pixels},mono:true};
}

export function readWmfTransferFrame(args, type) {
  const s = at => args.getInt16(at, true);
  if(type===0x0d33)return {x:s(16),y:s(14),dw:s(12),dh:s(10)};
  const at=type===0x0f43?6:4;
  return {x:s(at+14),y:s(at+12),dw:s(at+10),dh:s(at+8)};
}

export function readMetafileTransfer(args, enhanced, type) {
  const i = at => args.getInt32(at, true), u = at => args.getUint32(at, true);
  const w = at => args.getUint16(at, true), s = at => args.getInt16(at, true);
  if (enhanced) {
    if (u(56)) throw unsupported('embedded bitmap palette indices');
    const scan = type === 80;
    const header = u(40) - 8, bits = u(48) - 8;
    const fixed = scan ? 68 : 72;
    if (header < fixed || bits < fixed || header + u(44) > args.byteLength ||
      bits + u(52) > args.byteLength || (header < bits + u(52) && bits < header + u(44))) throw malformed();
    const bitmap = readDib(args, header, bits, u(44), u(52), scan ? {start:u(60),count:u(64)} : undefined);
    return {bitmap, x:i(16), y:i(20), sw:i(32), sh:i(36), sx:i(24), sy:i(28),
      dw:scan ? i(32) : i(64), dh:scan ? i(36) : i(68), rop:scan ? COPY : (u(60) >>> 16) & 255};
  }
  const frame=readWmfTransferFrame(args,type);
  if(type===0x0d33){
    if(w(0))throw unsupported('embedded bitmap palette indices');
    const bitmap=readDib(args,18,undefined,undefined,undefined,{start:w(4),count:w(2)},false,true);
    return {...frame,bitmap,sx:s(8),sy:s(6),sw:frame.dw,sh:frame.dh,rop:COPY};
  }
  const at = type === 0x0f43 ? 6 : 4;
  if (at === 6 && w(4)) throw unsupported('embedded bitmap palette indices');
  const bitmap = readDib(args, at + 16);
  return {...frame,bitmap,
    sx:s(at+6), sy:s(at+4), sw:s(at+2), sh:s(at), rop:(u(0) >>> 16) & 255};
}

export function readMetafileParallelogram(args) {
  const i = at => args.getInt32(at,true), u = at => args.getUint32(at,true);
  const f = at => args.getFloat32(at,true);
  const [a,b,c,d,tx,ty]=Array.from({length:6},(_,n)=>f(56+n*4));
  if (b || c) throw unsupported('rotated bitmap source');
  if (![a,d,tx,ty].every(Number.isFinite)) throw malformed();
  if (u(84)) throw unsupported('embedded bitmap palette indices');
  const spans=[];
  function block(at) {
    const header=u(at)-8, headerBytes=u(at+4), bits=u(at+8)-8, bitBytes=u(at+12);
    for (const [left,length] of [[header,headerBytes],[bits,bitBytes]]) {
      if (left<132 || !length || left+length>args.byteLength ||
          spans.some(([l,r])=>left<r && l<left+length)) throw malformed();
      spans.push([left,left+length]);
    }
    return {header,headerBytes,bits,bitBytes};
  }
  const {header,headerBytes,bits,bitBytes}=block(88);
  const bitmap=readDib(args,header,bits,headerBytes,bitBytes);
  let mask=null;
  if (u(116) || u(120) || u(124) || u(128)) {
    // The Windows recorder writes a monochrome index mask, with no palette.
    // A color-table mask is not used by the native EMF player.
    if (u(112)!==2) return null;
    const m=block(116), head=new DataView(args.buffer,args.byteOffset+m.header,m.headerBytes);
    const size=head.getUint32(0,true), core=size===12;
    if (!(core || size>=40) || size>m.headerBytes) throw malformed();
    const w=core?head.getUint16(4,true):head.getInt32(4,true);
    const h=core?head.getUint16(6,true):head.getInt32(8,true);
    if (head.getUint16(core?10:14,true)!==1 || (!core && head.getUint32(16,true))) throw unsupported('non-monochrome bitmap mask');
    const stride=Math.ceil(w/32)*4;
    if (w<=0 || !h || stride*Math.abs(h)>m.bitBytes) throw malformed();
    mask={width:w,height:Math.abs(h),topDown:h<0,stride,bytes:bytesOf(args,m.bits,m.bitBytes),x:i(104),y:i(108)};
  }
  const x=i(40), y=i(44);
  const sx=Math.round(a*x+tx), sy=Math.round(d*y+ty);
  const sw=Math.round(a*(x+i(48))+tx)-sx, sh=Math.round(d*(y+i(52))+ty)-sy;
  // The recorder can emit an undersized mask, but the enhanced-metafile
  // player does not tile it. The record leaves the old destination intact.
  if (mask && (mask.x<0 || mask.y<0 || mask.x+Math.abs(sw)>mask.width ||
      mask.y+Math.abs(sh)>mask.height)) return null;
  return {bitmap,mask,corners:[[i(16),i(20)],[i(24),i(28)],[i(32),i(36)]],sx,sy,sw,sh};
}

export function readMetafileComposite(args,type) {
  const i=at=>args.getInt32(at,true), u=at=>args.getUint32(at,true), f=at=>args.getFloat32(at,true);
  const [a,b,c,d,tx,ty]=Array.from({length:6},(_,n)=>f(44+n*4));
  if (b || c) throw unsupported('rotated bitmap source');
  if (![a,d,tx,ty].every(Number.isFinite)) throw malformed();
  if (u(72)) throw unsupported('embedded bitmap palette indices');
  const op=u(32), pixelAlpha=type===114 && (op>>>24)===1;
  if (type===114 && ((op&255) || (op>>>24)>1)) throw unsupported('bitmap blend operation');
  const header=u(76)-8, hSize=u(80), bits=u(84)-8, bSize=u(88);
  if (header<100 || bits<100 || header+hSize>args.byteLength || bits+bSize>args.byteLength ||
      (header<bits+bSize && bits<header+hSize)) throw malformed();
  const bitmap=readDib(args,header,bits,hSize,bSize,undefined,pixelAlpha);
  const x=i(36), y=i(40), sx=Math.round(a*x+tx), sy=Math.round(d*y+ty);
  return {bitmap,x:i(16),y:i(20),dw:i(24),dh:i(28),sx,sy,
    sw:Math.round(a*(x+i(92))+tx)-sx,sh:Math.round(d*(y+i(96))+ty)-sy,
    key:type===116?op&ALL:null,constant:(op>>>16)&255};
}

export function paintMetafileComposite(dst,record,map) {
  const {bitmap,x,y,dw,dh,sx,sy,sw,sh,key,constant}=record;
  if (!bitmap.pixels.length || !dw || !dh || !sw || !sh || (key===null && !constant)) return;
  if (key===null && (dw<0 || dh<0 || sw<0 || sh<0)) return;
  const [x0,y0]=map(x,y),[x1,y1]=map(x+dw,y+dh);
  const width=Math.abs(x1-x0), height=Math.abs(y1-y0);
  const left=Math.min(x0,x1)+(x1<x0?1:0), top=Math.min(y0,y1)+(y1<y0?1:0);
  const source=(axis,start,span,target,reverse)=>{
    const n=Math.floor((axis+0.5)*Math.abs(span)/target);
    return start+(span<0?-1:1)*(reverse?Math.abs(span)-1-n:n);
  };
  for (let iy=Math.max(0,top);iy<Math.min(dst.height,top+height);iy++) {
    const yy=source(iy-top,sy,sh,height,y1<y0);
    if (yy<bitmap.bandTop || yy>=bitmap.bandEnd) continue;
    for (let ix=Math.max(0,left);ix<Math.min(dst.width,left+width);ix++) {
      const at=iy*dst.width+ix;
      if (dst.clip && !dst.clip[at]) continue;
      const xx=source(ix-left,sx,sw,width,x1<x0);
      if (xx<0 || xx>=bitmap.width) continue;
      const offset=(yy-bitmap.bandTop)*bitmap.width+xx, rgb=bitmap.pixels[offset];
      if (key!==null) {
        if (rgb!==key) dst.pixels[at]=rgb;
        continue;
      }
      const a=bitmap.alpha?.[offset]??255, old=dst.pixels[at];
      const opacity=Math.round(constant*a/255), inverse=255-opacity;
      const blend=shift=>{
        const s=((rgb>>shift)&255)*constant/255, d=((old>>shift)&255)*inverse/255;
        // The opaque-source path rounds the weighted sum. For a
        // premultiplied pixel with alpha below 255, GDI rounds the two
        // weighted contributions before adding them.
        return Math.min(255,a===255?Math.round(s+d):Math.round(s)+Math.round(d));
      };
      dst.pixels[at]=blend(0)|(blend(8)<<8)|(blend(16)<<16);
    }
  }
}

export function paintMetafileParallelogram(dst,record,map) {
  if (!record) return;
  const {bitmap,mask,corners,sx,sy,sw,sh}=record;
  if (!bitmap.pixels.length || !sw || !sh) return;
  const [[ax,ay],[bx,by],[cx,cy]]=corners.map(([x,y])=>map(x,y));
  const [ux,uy,vx,vy]=[bx-ax,by-ay,cx-ax,cy-ay];
  const det=ux*vy-uy*vx;
  if (!det) return;
  const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx,bx+cx-ax))), maxX=Math.min(dst.width,Math.ceil(Math.max(ax,bx,cx,bx+cx-ax)));
  const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy,by+cy-ay))), maxY=Math.min(dst.height,Math.ceil(Math.max(ay,by,cy,by+cy-ay)));
  for (let y=minY;y<maxY;y++) {
    for (let x=minX;x<maxX;x++) {
      const at=y*dst.width+x;
      if (dst.clip && !dst.clip[at]) continue;
      // Unlike StretchDIBits, the transformed parallelogram is sampled
      // at integer device positions, not half-pixel destination centers.
      const dx=x-ax, dy=y-ay;
      const u=(dx*vy-dy*vx)/det, v=(ux*dy-uy*dx)/det;
      if (u<0 || u>=1 || v<0 || v>=1) continue;
      const ix=Math.floor(u*Math.abs(sw)), iy=Math.floor(v*Math.abs(sh));
      const xx=sx+Math.sign(sw)*ix, yy=sy+Math.sign(sh)*iy;
      if (xx<0 || xx>=bitmap.width || yy<bitmap.bandTop || yy>=bitmap.bandEnd) continue;
      if (mask) {
        const mx=mask.x+ix, my=mask.y+iy;
        const row=mask.topDown?my:mask.height-1-my;
        if (!(mask.bytes[row*mask.stride+(mx>>3)] & (0x80>>(mx&7)))) continue;
      }
      dst.pixels[at]=bitmap.pixels[(yy-bitmap.bandTop)*bitmap.width+xx];
    }
  }
}

function rasterOp(rop, source, dest, pattern) {
  if (rop === COPY) return source;
  if (rop === 0xaa) return dest;
  let result = 0;
  for (let bit = 0; bit < 8; bit++) {
    if (rop & (1 << bit)) {
      result |= (bit & 4 ? pattern : ~pattern) & (bit & 2 ? source : ~source) & (bit & 1 ? dest : ~dest);
    }
  }
  return result & ALL;
}

const usesPattern = rop => Boolean((rop^(rop>>>4))&15);

const usesSource = rop => Boolean((rop^(rop>>>2))&0x33);

export function readMetafileBlt(args,type) {
  const u=at=>args.getUint32(at,true), i=at=>args.getInt32(at,true);
  const fixed=type===76?92:100;
  if (args.byteLength<fixed) throw malformed();
  const rop=(u(32)>>>16)&255;
  const box={x:i(16),y:i(20),dw:i(24),dh:i(28),rop};
  if (!usesSource(rop)) return box;
  return readBltSource(args,fixed,box,type===76?box.dw:i(92),type===76?box.dh:i(96));
}

function readBltSource(args,fixed,box,sourceWidth,sourceHeight) {
  const u=at=>args.getUint32(at,true), i=at=>args.getInt32(at,true);
  if (u(72)) throw unsupported('BitBlt source palette indices');
  const bitmap=readDib(args,...embeddedDibSpans(args,76,fixed));
  const [a,b,c,d,tx,ty]=Array.from({length:6},(_,n)=>args.getFloat32(44+n*4,true));
  // GDI rejects source rotation and shear for these operations.
  if (![a,b,c,d,tx,ty].every(Number.isFinite) || b || c || !a || !d) return {...box,skipped:true};
  const sourceX=i(36), sourceY=i(40);
  const sx=Math.round(a*sourceX+tx), sy=Math.round(d*sourceY+ty);
  const sw=Math.round(a*(sourceX+sourceWidth)+tx)-sx;
  const sh=Math.round(d*(sourceY+sourceHeight)+ty)-sy;
  return {...box,bitmap,sx,sy,sw,sh,sourceTopLeft:true};
}

function monochromeMask(args,[header,bits,headerBytes,bitBytes],x,y,usage) {
  const head=new DataView(args.buffer,args.byteOffset+header,headerBytes);
  if (headerBytes<12) throw malformed();
  const size=head.getUint32(0,true), core=size===12;
  if (!(core || size>=40) || size>headerBytes) throw malformed();
  if (head.getUint16(core?10:14,true)!==1 || (!core && head.getUint32(16,true))) return null;
  if (usage===0 && headerBytes<size+(core?6:8)) return null;
  const width=core?head.getUint16(4,true):head.getInt32(4,true);
  const signedHeight=core?head.getUint16(6,true):head.getInt32(8,true);
  // Windows does not realize a top-down DIB as a MaskBlt stencil.
  if (signedHeight<0) return null;
  const height=signedHeight, stride=Math.ceil(width/32)*4;
  if (width<=0 || !height || stride*height>bitBytes) throw malformed();
  if (width*height>4_000_000) throw unsupported('large monochrome mask');
  return {x,y,width,height,stride,bytes:bytesOf(args,bits,bitBytes)};
}

export function readMetafileMaskBlt(args) {
  const u=at=>args.getUint32(at,true), i=at=>args.getInt32(at,true);
  const fixed=120;
  if (args.byteLength<fixed) throw malformed();
  const rop4=u(32), rop=(rop4>>>16)&255, backgroundRop=rop4>>>24;
  let record={x:i(16),y:i(20),dw:i(24),dh:i(28),rop,backgroundRop};
  const hasMask=u(104)||u(108)||u(112)||u(116);
  const hasSource=usesSource(rop) || (hasMask && usesSource(backgroundRop));
  if (hasMask) {
    const usage=u(100);
    if (usage!==0 && usage!==2) return {...record,skipped:true};
    const spans=embeddedDibSpans(args,104,fixed);
    if (hasSource) {
      const src=embeddedDibSpans(args,76,fixed);
      for (let i=0;i<2;i++) for (let j=0;j<2;j++) {
        if (spans[i]<src[j]+src[j+2] && src[j]<spans[i]+spans[i+2]) throw malformed();
      }
    }
    const mask=monochromeMask(args,spans,i(92),i(96),usage);
    if (!mask) return {...record,skipped:true};
    record={...record,mask};
  }
  if (hasSource) record=readBltSource(args,fixed,record,record.dw,record.dh);
  return record;
}

function stretchSamples(target,span,count,stretch,halfTie=false) {
  const center=i=>Math.floor(((2*i+1)*count-Number(halfTie))/(2*span));
  const last=center(target);
  if (stretch>=3 || span>=count) return [last,last+1];
  // BLACKONWHITE and WHITEONBLACK fold the skipped samples into the
  // same destination pixel on both the source and monochrome mask.
  return [target?center(target-1)+1:0,last+1];
}

export function paintMetafileMaskBlt(dst,record,map,brush,pattern,stretch,halftone) {
  const {x,y,dw,dh,bitmap,sx=0,sy=0,sw,sh,mask,rop,backgroundRop}=record;
  if (!mask) {
    if (bitmap) paintMetafileTransfer(dst,record,map,brush,stretch,halftone,false,pattern);
    else paintMetafilePatBlt(dst,record,map,brush,pattern);
    return;
  }
  if (dw<=0 || dh<=0 || (bitmap && (sw<=0 || sh<=0))) return;
  const [l,t]=map(x,y),[r,b]=map(x+dw,y+dh);
  const width=r-l,height=b-t;
  if (width<=0 || height<=0) return;
  const maskWidth=bitmap?sw:width, maskHeight=bitmap?sh:height;
  if (mask.x<0 || mask.y<0 || mask.x+maskWidth>mask.width || mask.y+maskHeight>mask.height) return;
  const and=stretch===1, transformed=bitmap&&(sw!==dw || sh!==dh);
  const left=Math.max(0,l),right=Math.min(dst.width,r);
  const spans=Array.from({length:Math.max(0,right-left)},(_,n)=>stretchSamples(left+n-l,width,maskWidth,stretch));
  for (let j=Math.max(0,t);j<Math.min(dst.height,b);j++) {
    const [y0,y1]=stretchSamples(j-t,height,maskHeight,stretch);
    for (let i=left;i<right;i++) {
      const at=j*dst.width+i;
      if (dst.clip && !dst.clip[at]) continue;
      const [x0,x1]=spans[i-left];
      let source=and?ALL:0, maskOn=and, valid=!bitmap;
      for (let py=y0;py<y1;py++) {
        const yy=sy+py,my=mask.y+py;
        const row=(mask.height-1-my)*mask.stride;
        for (let px=x0;px<x1;px++) {
          const mx=mask.x+px, enabled=Boolean(mask.bytes[row+(mx>>3)]&(0x80>>(mx&7)));
          maskOn=and?maskOn&&enabled:maskOn||enabled;
          if (!bitmap) continue;
          const xx=sx+px;
          const inside=xx>=0 && xx<bitmap.width && yy>=bitmap.bandTop && yy<bitmap.bandEnd;
          if (!inside && !transformed) continue;
          // The transformed source is staged in a temporary bitmap, with
          // black pixels where the source rectangle extends off its edge.
          const pixel=inside?bitmap.pixels[(yy-bitmap.bandTop)*bitmap.width+xx]:0;
          source=and?source&pixel:source|pixel;
          valid=true;
        }
      }
      if (!valid) continue;
      const operation=maskOn?rop:backgroundRop;
      const ink=pattern && usesPattern(operation)?pattern(i,j):brush;
      if (ink===null && usesPattern(operation)) continue;
      dst.pixels[at]=rasterOp(operation,bitmap?source:0,dst.pixels[at],ink??0);
    }
  }
}

export function paintMetafilePatBlt(dst,record,map,brush,pattern) {
  const {x,y,dw,dh,rop}=record;
  if (usesPattern(rop) && brush===null) return;
  const [l,t]=map(x,y), [r,b]=map(x+dw,y+dh);
  const sample=usesPattern(rop)?pattern:null;
  for (let y=Math.max(0,Math.min(t,b));y<Math.min(dst.height,Math.max(t,b));y++) {
    for (let x=Math.max(0,Math.min(l,r));x<Math.min(dst.width,Math.max(l,r));x++) {
      const at=y*dst.width+x;
      if (dst.clip && !dst.clip[at]) continue;
      const ink=sample?sample(x,y):brush;
      if (sample && ink===null) continue;
      dst.pixels[at]=rasterOp(rop,0,dst.pixels[at],ink??0);
    }
  }
}

export function paintMetafileTransfer(dst, record, map, brush, stretch, halftone, rawStretch=false, pattern=null, scaledBitmap=false, samplingSize=null) {
  const {bitmap, x, y, sx, sy, sw, sh, dw, dh, rop, sourceTopLeft=false} = record;
  if (!bitmap.pixels.length || !sw || !sh || !dw || !dh) return;
  const patternAt=usesPattern(rop)?pattern:null;
  function paint(x,y,at,source) {
    const ink=patternAt?patternAt(x,y):brush;
    if (patternAt && ink===null) return;
    dst.pixels[at]=rasterOp(rop,source,dst.pixels[at],ink??0);
  }
  const [x0, y0] = map(x, y), [x1, y1] = map(x + dw, y + dh);
  // A negative extent includes the origin rather than the opposite edge.
  const left = Math.min(x0, x1) + (x1 < x0 ? 1 : 0), right = left + Math.abs(x1 - x0);
  const top = Math.min(y0, y1) + (y1 < y0 ? 1 : 0), bottom = top + Math.abs(y1 - y0);
  const width = right - left, height = bottom - top;
  if (scaledBitmap && width && height) {
    // At destination scale, the DIB record stretches between source pixel
    // centers and clamps the signed source rectangle at the bitmap edges.
    const fixed=65536;
    const sampleWidth=samplingSize?.[0]??width, sampleHeight=samplingSize?.[1]??height;
    const stepX=Math.sign(sw)*Math.round((Math.abs(sw)-1)*fixed/sampleWidth);
    const stepY=Math.sign(sh)*Math.round((Math.abs(sh)-1)*fixed/sampleHeight);
    const sampleIndex=(index,output,span,reverse)=>{
      // Wider coverage repeats intermediate pixel centers. Shorter
      // coverage clips the intermediate raster at its last device edge.
      const pixel=span<output?Math.floor((index+0.5)*span/output):index;
      return reverse?span-1-pixel:pixel;
    };
    const sample=(px,py)=>bitmap.pixels[(py-bitmap.bandTop)*bitmap.width+px];
    const lerp=(a,b,f)=>(a*(256-f)+b*f+128)>>8;
    for(let y=Math.max(0,top);y<Math.min(dst.height,bottom);y++){
      const iy=sampleIndex(y-top,height,sampleHeight,y1<y0);
      const v=Math.max(bitmap.bandTop,Math.min(bitmap.bandEnd-1,bitmap.height-sy-sh+iy*stepY/fixed));
      const t=Math.floor(v), b=Math.min(t+1,bitmap.bandEnd-1), fy=Math.floor((v-t)*256);
      for(let x=Math.max(0,left);x<Math.min(dst.width,right);x++){
        const at=y*dst.width+x;
        if(dst.clip && !dst.clip[at])continue;
        const ix=sampleIndex(x-left,width,sampleWidth,x1<x0);
        const u=Math.max(0,Math.min(bitmap.width-1,sx+ix*stepX/fixed));
        const l=Math.floor(u), r=Math.min(l+1,bitmap.width-1), fx=Math.floor((u-l)*256);
        const tl=sample(l,t),tr=sample(r,t),bl=sample(l,b),br=sample(r,b);
        const channel=shift=>{
          const upper=lerp(tl>>>shift&255,tr>>>shift&255,fx);
          const lower=lerp(bl>>>shift&255,br>>>shift&255,fx);
          return lerp(upper,lower,fy);
        };
        paint(x,y,at,channel(0)|(channel(8)<<8)|(channel(16)<<16));
      }
    }
    return;
  }
  const flipX = (sw < 0) !== (x1 < x0), flipY = (sh < 0) !== (y1 < y0);
  // BitBlt addresses a DC from the top. StretchDIBits addresses a DIB
  // crop from the bottom regardless of the sign used for storage order.
  let sourceLeft = Math.min(sx, sx + sw) + (sw < 0 ? 1 : 0);
  let sourceTop = (sourceTopLeft?Math.min(sy, sy+sh):bitmap.height-Math.max(sy, sy+sh)) + (sh < 0 ? 1 : 0);
  let sourceWidth = Math.abs(sw), sourceHeight = Math.abs(sh);
  if(rawStretch) {
    // The converted raw records use the GDI+ DIB draw path. A positive
    // source extent is first cropped to the bitmap, then scaled to fill
    // the whole destination. A signed extent can extend off the image.
    if(sw>0) {
      sourceLeft=Math.max(0,sx);
      sourceWidth=Math.min(sw,bitmap.width-sourceLeft);
    }else {
      const end=Math.min(sx,bitmap.width);
      sourceWidth=Math.min(-sw,end);
      sourceLeft=end-sourceWidth+1;
    }
    if(sh>0) {
      const bottom=Math.max(0,sy);
      sourceHeight=Math.min(sh,bitmap.height-bottom);
      sourceTop=bitmap.height-bottom-sourceHeight;
    }else {
      const end=Math.min(sy,bitmap.height);
      sourceHeight=Math.min(-sh,end);
      sourceTop=bitmap.height-end+1;
    }
    if(sourceWidth<=0||sourceHeight<=0)return;
  }
  const rawMirrored=rawStretch&&(sw<0||sh<0);
  const validSource=sourceLeft>=0&&sourceLeft+sourceWidth<=bitmap.width&&
    sourceTop>=bitmap.bandTop&&sourceTop+sourceHeight<=bitmap.bandEnd;
  const displayHalftone=stretch===4 && !halftone;
  const scaleHalftone=displayHalftone?stretchHalftone:halftone;
  if (scaleHalftone && width && height && width*height<=4_000_000 &&
      (displayHalftone || width<sourceWidth || height<sourceHeight) &&
      (validSource||(displayHalftone||rawMirrored)&&sourceWidth*sourceHeight<=4_000_000)) {
    // The display DC honors the explicit HALFTONE mode for both reduction
    // and enlargement, and the shared scaler pads an out-of-image crop
    // black. The GDI+ bitmap path instead uses its existing reduction
    // behavior even when the recorded mode is COLORONCOLOR.
    const data = new Uint8ClampedArray((rawMirrored?sourceWidth*sourceHeight:bitmap.pixels.length)*4);
    if(rawMirrored) {
      // Reorient the signed source crop before reducing it. The native
      // halftone filter is directional and pads out-of-image taps black.
      for(let y=0;y<sourceHeight;y++)for(let x=0;x<sourceWidth;x++){
        const px=sourceLeft+(sw<0?sourceWidth-1-x:x);
        const yy=sourceTop+(sh<0?sourceHeight-1-y:y);
        const py=sh<0&&height<sourceHeight?Math.min(bitmap.bandEnd-1,yy):yy;
        if(px<0||px>=bitmap.width||py<bitmap.bandTop||py>=bitmap.bandEnd)continue;
        const p=bitmap.pixels[(py-bitmap.bandTop)*bitmap.width+px];
        data.set([p&255,(p>>>8)&255,p>>>16,255],(y*sourceWidth+x)*4);
      }
    }else for (let i=0;i<bitmap.pixels.length;i++) {
      const p=bitmap.pixels[i];
      data.set([p&255,(p>>>8)&255,p>>>16,255],i*4);
    }
    const scaled = rawMirrored
      ? scaleHalftone({width:sourceWidth,height:sourceHeight,data},0,0,sourceWidth,sourceHeight,
        x1<x0?-width:width,y1<y0?-height:height,undefined,false,true)
      : scaleHalftone({width:bitmap.width,height:bitmap.bandEnd-bitmap.bandTop,data},
        sourceLeft,sourceTop-bitmap.bandTop,sourceWidth,sourceHeight,
        flipX?-width:width,flipY?-height:height,undefined,false,!displayHalftone);
    for (let y=Math.max(0,top);y<Math.min(dst.height,bottom);y++) {
      for (let x=Math.max(0,left);x<Math.min(dst.width,right);x++) {
        const at=y*dst.width+x;
        if (dst.clip && !dst.clip[at]) continue;
        const i=((y-top)*width+x-left)*4, rgba=scaled.data;
        const sample=rgba[i]|(rgba[i+1]<<8)|(rgba[i+2]<<16);
        paint(x,y,at,sample);
      }
    }
    return;
  }
  const samples=(target,span,count)=>stretchSamples(target,span,count,stretch,Boolean(halftone));
  const firstX = Math.max(0, left), lastX = Math.min(dst.width, right);
  const spans = [];
  // When Bitmap playback mirrors a source crop, the signed rectangle
  // includes its starting coordinate. Taps outside the DIB are opaque
  // black and stay at their original positions in the mirrored span.
  const padSource = rawStretch || Boolean(halftone) && (sw < 0 || sh < 0);
  function sourceSpan(target, output, count, source, clipFrom, clipTo, flip) {
    if(padSource) {
      // Reversing the destination sample order preserves which side of
      // a half-texel tie wins. Reversing a clipped source span does not.
      const [a,b]=samples(flip?output-1-target:target,output,count);
      return [source+a,source+b];
    }
    const [a, b] = samples(target, output, count);
    const low = Math.max(clipFrom, source), high = Math.min(clipTo, source + count);
    const begin = Math.max(low, source + a), end = source + b;
    if (begin >= end || end > high) return [0, 0];
    if (!flip) return [begin, end];
    return [low + high - end, low + high - begin];
  }
  for (let ix = firstX; ix < lastX; ix++) {
    spans.push(sourceSpan(ix - left, width, sourceWidth, sourceLeft, 0, bitmap.width, flipX));
  }
  for (let iy = Math.max(0, top); iy < Math.min(dst.height, bottom); iy++) {
    const ys = sourceSpan(iy - top, height, sourceHeight, sourceTop, bitmap.bandTop, bitmap.bandEnd, flipY);
    for (let ix = firstX; ix < lastX; ix++) {
      const at = iy * dst.width + ix;
      if (dst.clip && !dst.clip[at]) continue;
      const xs = spans[ix - firstX];
      let sample = stretch === 1 ? ALL : 0, valid = false;
      for (let yy = ys[0]; yy < ys[1]; yy++) {
        for (let xx = xs[0]; xx < xs[1]; xx++) {
          const outside=padSource&&(xx<0||xx>=bitmap.width||yy<bitmap.bandTop||yy>=bitmap.bandEnd);
          const value = outside?0:bitmap.pixels[(yy - bitmap.bandTop) * bitmap.width + xx];
          sample = stretch === 1 ? sample & value : sample | value;
          valid = true;
        }
      }
      if (valid) paint(ix,iy,at,sample);
    }
  }
}
