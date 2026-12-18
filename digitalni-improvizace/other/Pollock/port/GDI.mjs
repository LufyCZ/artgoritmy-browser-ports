import { roundRing } from '../../../../_runtime/gdi-round-ring.mjs';
import { deviceBezierChords } from '../../../../_runtime/gdi-cubic.mjs';
import { rasterDeviceLine, rasterIntegerLine } from '../../../../_runtime/gdi-line.mjs';
import { measuredRoundPen, outsideOffset, penSupport } from '../../../../_runtime/gdi-round-pen.mjs';

const generatedPens=new Map();
const oppositePens=new WeakMap();

function strokePen(width) {
  const measured=measuredRoundPen(width);
  if(measured)return measured;
  const cached=generatedPens.get(width);
  if(cached){
    generatedPens.delete(width);
    generatedPens.set(width,cached);
    return cached;
  }
  // Straight stroke supports, unlike the measured round arc vertices,
  // are exact opposites.
  const pen=roundRing(width).map(([a,b])=>[penSupport(a),penSupport(b),a,b]);
  const opposite=pen.map((_,i)=>(i+pen.length/2)%pen.length);
  for(const [i,j] of opposite.entries()){
    if(pen[i][3]>0){
      pen[i][0]=-pen[j][0];
      pen[i][1]=-pen[j][1];
    }
  }
  oppositePens.set(pen,opposite);
  if(pen.length<=2048){
    generatedPens.set(width,pen);
    if(generatedPens.size>16)generatedPens.delete(generatedPens.keys().next().value);
  }
  return pen;
}

export class Bitmap {
  constructor(width, height, color = 0xffffff) {
    if (width < 0 || height < 0) throw new Error('Bitmap image is not valid');
    this.width = width; this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] = color & 255; this.data[i+1] = (color >>> 8) & 255;
      this.data[i+2] = (color >>> 16) & 255; this.data[i+3] = 255;
    }
  }
  pixel(x, y, color) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = color & 255; this.data[i+1] = (color >>> 8) & 255; this.data[i+2] = (color >>> 16) & 255;
    if(this.reserved) this.reserved[i/4]=0;
  }
  copy(source) {
    const w = Math.min(source.width, this.width), h = Math.min(source.height, this.height);
    if(source.reserved&&!this.reserved) this.reserved=new Uint8Array(this.width*this.height);
    for (let y=0; y<h; y++) {
      this.data.set(source.data.subarray(y*source.width*4, (y*source.width+w)*4), y*this.width*4);
      if(this.reserved) {
        if(source.reserved) this.reserved.set(source.reserved.subarray(y*source.width,y*source.width+w),y*this.width);
        else this.reserved.fill(0,y*this.width,y*this.width+w);
      }
    }
    return this;
  }
  line(x0,y0,x1,y1,color) {
    rasterIntegerLine(x0,y0,x1,y1,this.width,this.height,(x,y)=>this.pixel(x,y,color));
  }
  rectangle(left,top,right,bottom,color,fill=null) {
    if(left>right)[left,right]=[right,left];if(top>bottom)[top,bottom]=[bottom,top];
    for(let y=Math.max(0,top);y<Math.min(this.height,bottom);y++)for(let x=Math.max(0,left);x<Math.min(this.width,right);x++) {
      if(x===left||x===right-1||y===top||y===bottom-1)this.pixel(x,y,color);
      else if(fill!==null)this.pixel(x,y,fill);
    }
  }
  dottedRectangle(left,top,right,bottom,color) {
    const w=right-left-1,h=bottom-top-1;
    if(w<0||h<0||(!w&&!h))return;
    let phase=0;
    const dot=(x,y)=>{
      this.pixel(x,y,color);
      this.data[(y*this.width+x)*4+3]=255;
    };
    const edge=(x,y,dx,dy,length)=>{
      // Advance the dash phase across clipped pixels as well as visible
      // ones. Rectangle starts at the top right and includes each corner once.
      const horizontal=dx!==0, position=horizontal?x:y, step=horizontal?dx:dy;
      const extent=horizontal?this.width:this.height, across=horizontal?y:x;
      const first=Math.max(0,step>0?-position:position-extent+1);
      const last=Math.min(length,step>0?extent-position:position+1);
      if(across>=0&&across<(horizontal?this.height:this.width))
        for(let i=first;i<last;i++)if((phase+i)%6<3)dot(x+i*dx,y+i*dy);
      phase=(phase+length)%6;
    };
    edge(right-1,top,-1,0,w);
    edge(left,top,0,1,h);
    edge(left,bottom-1,1,0,w);
    edge(right-1,bottom-1,0,-1,h);
  }
  ellipse(left,top,right,bottom,color,fill=null) {
    if(left>right)[left,right]=[right,left];if(top>bottom)[top,bottom]=[bottom,top];
    const width=right-left,height=bottom-top;
    if(!width||!height)return;
    const a=width-1,b=height-1,xx=8*a*a,yy=8*b*b;
    let dx=4*b*b*(1-a),dy=4*a*a*(1+(b%2)),error=dx+dy+a*a*(b%2),x=a,y=Math.floor(height/2);
    const row=(lo,hi,at)=>{
      if(fill!==null)for(let i=Math.max(0,lo);i<=Math.min(this.width-1,hi);i++)this.pixel(i,at,fill);
      this.pixel(lo,at,color);this.pixel(hi,at,color);
    };
    // Integer midpoint ellipse, reflected about the exclusive bounding box's center.
    while(x>=Math.floor(width/2)) {
      row(left+a-x,left+x,top+y);row(left+a-x,left+x,top+b-y);
      const twice=2*error;
      if(twice>=dx){x--;dx+=yy;error+=dx;}
      if(twice<=dy){y++;dy+=xx;error+=dy;}
    }
    for(;y<height;y++) {
      row(left+Math.floor(a/2),left+Math.floor(width/2),top+y);
      row(left+Math.floor(a/2),left+Math.floor(width/2),top+b-y);
    }
  }
  stretch(width,height) {
    const target=new Bitmap(width,height);
    if(!this.width||!this.height)return target;
    // COLORONCOLOR deletes to the last source pixel in a bin; expansion ties use the preceding pixel.
    const sample=(p,src,dst)=>src>dst?Math.min(src-1,Math.floor(((p+1)*2*src-dst)/(2*dst))):Math.ceil((2*p+1)*src/(2*dst))-1;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
      const from=(sample(y,this.height,height)*this.width+sample(x,this.width,width))*4,to=(y*width+x)*4;
      target.data[to]=this.data[from];target.data[to+1]=this.data[from+1];
      target.data[to+2]=this.data[from+2];target.data[to+3]=this.data[from+3];
    }
    return target;
  }
  fixedLine(a,b,color) {
    rasterDeviceLine(a,b,this.width,this.height,(x,y)=>this.pixel(x,y,color));
  }
  polyBezier(coords,width,color) {
    const points=deviceBezierChords(coords);
    if(width<=1){
      for(let i=1;i<points.length;i++)this.fixedLine(points[i-1],points[i],color);
      return;
    }
    this.fillStroke(widenBezier(coords,points,strokePen(width)),color);
  }
  fillStroke(outline,color) {
    const edges=[];
    let top=this.height,bottom=0;
    for(let i=0;i<outline.length;i++) {
      const a=outline[i],b=outline[(i+1)%outline.length];
      if(a[1]===b[1])continue;
      const winding=a[1]<b[1]?1:-1;
      const lo=winding===1?a:b,hi=winding===1?b:a;
      const start=Math.max(0,Math.ceil(lo[1]/16)),end=Math.min(this.height,Math.ceil(hi[1]/16));
      if(start>=end)continue;
      edges.push({lo,hi,start,end,winding});
      top=Math.min(top,start);bottom=Math.max(bottom,end);
    }
    edges.sort((a,b)=>a.start-b.start);
    let next=0,active=[];
    for(let y=top;y<bottom;y++) {
      active=active.filter(e=>y<e.end);
      while(next<edges.length&&edges[next].start===y)active.push(edges[next++]);
      const crossings=active.map(({lo:[x0,y0],hi:[x1,y1],winding})=>[
        (x0+(16*y-y0)*(x1-x0)/(y1-y0))/16,winding,
      ]).sort((a,b)=>a[0]-b[0]);
      // Ink all nonzero winding intervals. GDI includes the upper/left edges
      // and excludes right/lower, including crossings on an integer pixel.
      let level=0,left=0;
      for(const [x,winding] of crossings) {
        const before=level;
        level+=winding;
        if(!before)left=Math.max(0,Math.ceil(x));
        if(!level)for(let i=left,end=Math.min(this.width,Math.ceil(x));i<end;i++)this.pixel(i,y,color);
      }
    }
  }
}

function widenBezier(coords,chords,pen) {
  const scale=p=>[16*p[0],16*p[1]],neg=p=>[-p[0],-p[1]],diff=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  const path=chords.filter((p,i)=>!i||!same(p,chords[i-1])).map(scale);
  if(path.length<2)return [];
  const support=([dx,dy])=>{
    let best=0,score=-Infinity;
    for(let i=0;i<pen.length;i++) {
      const [x,y,cx,cy]=pen[i];
      const nx=outsideOffset(cx),ny=outsideOffset(cy);
      const dot=nx*dy-ny*dx;
      const [bx,by]=pen[best];
      // When the horizontal-axis support and a neighboring arc point
      // tie, GDI selects the lower screen-space point. Other ties keep
      // the rightmost point. Use the same rule for narrow pens: the
      // inset arc vertices are painted after choosing the support.
      const horizontalTie=(x!==0&&y===0)!==(bx!==0&&by===0);
      const later=horizontalTie ? y>by||(y===by&&x>bx) : x>bx||(x===bx&&y>by);
      if(dot>score||(dot===score&&later)){
        best=i;score=dot;
      }
    }
    return best;
  };
  if(!oppositePens.has(pen)){
    const indices=new Map();
    for(const [i,[x,y]] of pen.entries())if(!indices.has(`${x},${y}`))indices.set(`${x},${y}`,i);
    oppositePens.set(pen,pen.map(([x,y])=>indices.get(`${-x},${-y}`)));
  }
  const opposite=oppositePens.get(pen);
  const moves=path.slice(1).map((p,i)=>diff(p,path[i]));
  const normals=moves.map(support);
  const controls=[0,2,4,6].map(i=>[coords[i],coords[i+1]]);
  const start=controls[0],end=controls[3];
  // End caps use the Bézier tangent. Join direction inside the stroke uses
  // the incoming and outgoing flattened segments.
  normals[0]=support(diff(controls.find(p=>!same(p,start)),start));
  normals[normals.length-1]=support(diff(end,controls.slice().reverse().find(p=>!same(p,end))));
  const out=[];
  const point=([x,y],i,cap=false,subpixelJoin=false)=>{
    const a=pen[i][cap?2:0],b=pen[i][cap?3:1];
    out.push([x+(subpixelJoin?outsideOffset(a):a),y+(subpixelJoin?outsideOffset(b):b)]);
  };
  const arc=(p,from,to,subpixelJoin=false,interior=false)=>{
    for(let i=(from+pen.length-1)%pen.length;i!==to;i=(i+pen.length-1)%pen.length)point(p,i,true,subpixelJoin);
    // At an integral join the leftmost arc reaches its inset tangent
    // before connecting to the half-pixel support. Keep both vertices.
    if(interior&&!subpixelJoin&&pen[to][2]<0&&pen[to][3]===0)point(p,to,true);
    point(p,to);
  };
  const side=(path,moves,normals)=>{
    point(path[0],normals[0]);
    arc(path[0],normals[0],opposite[normals[0]]);
    for(let i=1;i<path.length;i++){
      const a=opposite[normals[i-1]];
      point(path[i],a);
      if(i===moves.length)break;
      const b=opposite[normals[i]];
      if(a===b)continue;
      const [[dx,dy],[ex,ey]]=[moves[i-1],moves[i]];
      // Continue around the outside of a corner, or return to its center
      // first on the inside. An exact reversal is rounded on both sides.
      // An integral join uses the same inset arc as an endpoint,
      // while a fractional join uses the outside vertices.
      if(dx*ey-dy*ex<=0)arc(path[i],a,b,path[i].some(v=>v%16!==0),true);
      else {out.push(path[i]);point(path[i],b);}
    }
  };
  side(path,moves,normals);
  side(path.slice().reverse(),moves.slice().reverse().map(neg),normals.slice().reverse().map(i=>opposite[i]));
  return out;
}

// FlattenPath/GetPath exposes integer coordinates, but direct PolyBezier
// draws the fractional chords instead of the rounded public points.
export function flattenBezier(coords) {
  return deviceBezierChords(coords).map(p=>p.map(x=>Math.floor(x+.5)));
}

export function encodeBMP(bitmap, bitsPerPixel=24) {
  if(bitsPerPixel!==24 && bitsPerPixel!==32)throw new RangeError('Expected 24-bit or 32-bit BMP');
  const {width,height,data}=bitmap, pixelBytes=bitsPerPixel/8, stride=(width*pixelBytes+3)&~3;
  const bytes=new Uint8Array(54+stride*height), v=new DataView(bytes.buffer);
  bytes[0]=66;bytes[1]=77;v.setUint32(2,bytes.length,true);v.setUint32(10,54,true);
  v.setUint32(14,40,true);v.setInt32(18,width,true);v.setInt32(22,height,true);
  v.setUint16(26,1,true);v.setUint16(28,bitsPerPixel,true);v.setUint32(34,stride*height,true);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=(y*width+x)*4,j=54+(height-1-y)*stride+x*pixelBytes;
    bytes[j]=data[i+2];bytes[j+1]=data[i+1];bytes[j+2]=data[i];
    if(bitsPerPixel===32&&bitmap.reserved) bytes[j+3]=bitmap.reserved[i/4];
  }
  return bytes;
}

const topDownRle = Symbol('top-down RLE bitmap');

export function decodeBMP(bytes) {
  try {
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), header=v.getUint32(14,true);
    if(v.getUint16(0,true)!==0x4d42 || ![12,40,52,56,108,124].includes(header)) throw 0;
    const old=header===12, width=old?v.getUint16(18,true):v.getInt32(18,true), rawHeight=old?v.getUint16(20,true):v.getInt32(22,true);
    const height=Math.abs(rawHeight), bpp=v.getUint16(old?24:28,true), compression=old?0:v.getUint32(30,true);
    const rle=compression===1||compression===2, declared=old?0:v.getUint32(34,true);
    if(width<=0 || height<=0 || v.getUint16(old?22:26,true)!==1 || ![1,4,8,16,24,32].includes(bpp) || ![0,1,2,3].includes(compression)) throw 0;
    if((compression===1 && bpp!==8)||(compression===2 && bpp!==4)) throw 0;
    if(rle&&rawHeight<0)throw topDownRle;
    // RLE deltas and early row ends leave zero RGB in the native decode
    // target. This differs from writing the palette's index-zero color.
    const image=new Bitmap(width,height,rle?0:0xffffff);
    const palette=[], count=(old?0:v.getUint32(46,true))||(bpp<=8?1<<bpp:0);
    const paletteAt=14+header+(compression===3&&header===40?12:0);
    // 004247a8 reads sequentially after the palette, ignoring bfOffBits.
    const offset=paletteAt+count*(old?3:4);
    if(offset>bytes.length) throw 0;
    for(let i=0;i<count;i++) {
      const j=paletteAt+i*(old?3:4);
      if(j+2>=bytes.length) throw 0;
      palette.push(bytes[j+2]|bytes[j+1]<<8|bytes[j]<<16);
    }
    const set=(x,y,color)=>image.pixel(x,rawHeight>0?height-1-y:y,color);
    if(rle) {
      // The decoder keeps completed commands at the declared limit or EOF,
      // even when a final end-of-bitmap marker is absent.
      const end=declared?Math.min(bytes.length,offset+declared):bytes.length;
      let at=offset,x=0,y=0;
      const index=i=>{if(i>=palette.length)throw 0;set(x++,y,palette[i]);};
      while(at+1<end) {
        const n=bytes[at++],code=bytes[at++];
        if(n) for(let i=0;i<n;i++) index(bpp===8?code:(i%2?code&15:code>>4));
        else if(code===0){x=0;y++;}
        else if(code===1)break;
        else if(code===2){
          if(at+2>end)break;
          x+=bytes[at++];y+=bytes[at++];
        }
        else {
          const length=bpp===8?code:Math.ceil(code/2);
          if(at+length>end)break;
          for(let i=0;i<code;i++) index(bpp===8?bytes[at+i]:(i%2?bytes[at+(i>>1)]&15:bytes[at+(i>>1)]>>4));
          at+=length+(length&1);
        }
      }
    } else {
      const stride=((width*bpp+31)>>5)*4;
      // TBitmap creates a cleared DIB section, then copies the smaller of
      // the declared image length and the bytes left in the stream. An
      // incomplete row is still a valid bitmap with zero-filled missing bytes.
      const capacity=stride*height;
      let raster=bytes.subarray(offset,offset+Math.min(capacity,declared||capacity));
      if(raster.length<capacity) {
        const padded=new Uint8Array(capacity);
        padded.set(raster);
        raster=padded;
      }
      const samples=new DataView(raster.buffer,raster.byteOffset,raster.byteLength);
      let masks=bpp===16?[0x7c00,0x3e0,31]:[0xff0000,0xff00,255];
      if(compression===3) masks=[0,1,2].map(i=>v.getUint32(54+i*4,true));
      if(bpp===32&&compression===0) image.reserved=new Uint8Array(width*height);
      const fields=masks.map(mask=>{
        if(!mask)throw 0;
        let shift=0;while(((mask>>>shift)&1)===0)shift++;
        const max=mask>>>shift;
        return {mask,shift,max,bits:32-Math.clz32(max)};
      });
      const channel=(pixel,{mask,shift,max,bits})=>{
        const code=(pixel&mask)>>>shift;
        if((max&(max+1))!==0) return Math.floor(code*255/max);
        if(bits>=8) return code>>>(bits-8);
        // GDI fills from the high bits once instead of normalizing by
        // the channel maximum. Narrow fields keep unused low bits zero.
        const hi=code<<(8-bits);
        return hi|(hi>>>bits);
      };
      for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
        const j=y*stride+Math.floor(x*bpp/8);let color;
        if(bpp<=8){const shift=8-bpp-(x*bpp%8),i=(raster[j]>>shift)&((1<<bpp)-1);if(i>=palette.length)throw 0;color=palette[i];}
        else if(bpp===24) color=raster[j+2]|raster[j+1]<<8|raster[j]<<16;
        else {const pixel=bpp===16?samples.getUint16(j,true):samples.getUint32(j,true);color=channel(pixel,fields[0])|channel(pixel,fields[1])<<8|channel(pixel,fields[2])<<16;}
        set(x,y,color);
        if(image.reserved) image.reserved[(rawHeight>0?height-1-y:y)*width+x]=raster[j+3];
      }
    }
    return image;
  } catch(error) {
    if(error===topDownRle)throw new Error('System Error.  Code: 87.\r\nThe parameter is incorrect.');
    throw new Error('Bitmap image is not valid.');
  }
}
