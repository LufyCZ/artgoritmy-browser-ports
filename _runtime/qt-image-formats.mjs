// Qt 4 opaque RGB raster writers, shared by the Windows application ports.
const ascii=s=>new TextEncoder().encode(s);
const gray=(r,g,b)=>Math.trunc((r*11+g*16+b*5)/32);
// Qt 4.8 QImage::dither_to_Mono: errors are whole gray values, with signed shifts.
export function monoPixels(pixels,w,h){
  const out=new Uint8Array(w*h);let line=new Int32Array(w),next=new Int32Array(w);
  const read=(row,y)=>{for(let x=0;x<w;x++){const i=(y*w+x)*4;row[x]=gray(pixels[i],pixels[i+1],pixels[i+2]);}};
  read(line,0);
  for(let y=0;y<h;y++){
    if(y+1<h)read(next,y+1);
    for(let x=0;x<w;x++){
      const bit=line[x]<128?1:0,error=line[x]-(bit?0:255);out[y*w+x]=bit;
      if(x+1<w)line[x+1]+=(error*7)>>4;
      if(y+1<h){next[x]+=(error*5)>>4;if(x>0)next[x-1]+=(error*3)>>4;if(x+1<w)next[x+1]+=error>>4;}
    }
    [line,next]=[next,line];
  }
  return out;
}
export function encodeBmp(pixels,w,h){const stride=(w*3+3)&~3,size=54+stride*h,b=new Uint8Array(size),v=new DataView(b.buffer);b.set([66,77]);v.setUint32(2,size,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,stride*h,true);v.setInt32(38,3780,true);v.setInt32(42,3780,true);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=(y*w+x)*4,d=54+(h-1-y)*stride+x*3;b[d]=pixels[s+2];b[d+1]=pixels[s+1];b[d+2]=pixels[s];}return b;}
export function encodePnm(pixels,w,h,format){const header=ascii(`${{ppm:'P6',pgm:'P5',pbm:'P4'}[format]}\n${w} ${h}\n${format==='pbm'?'':'255\n'}`),stride=format==='pbm'?Math.ceil(w/8):w*(format==='ppm'?3:1),data=new Uint8Array(header.length+stride*h);data.set(header);const mono=format==='pbm'?monoPixels(pixels,w,h):null;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,d=header.length+y*stride;if(format==='ppm')data.set(pixels.subarray(i,i+3),d+x*3);else if(format==='pgm')data[d+x]=gray(pixels[i],pixels[i+1],pixels[i+2]);else data[d+(x>>>3)]|=mono[y*w+x]<<(7-(x&7));}return data;}
export function encodeXbm(pixels,w,h,filename=''){
  const bits=monoPixels(pixels,w,h),name=filename.replace(/\.[^.]*$/,'').replace(/[^a-zA-Z0-9_]/g,'_'),values=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x+=8){let b=0;for(let k=0;k<8&&x+k<w;k++)b|=bits[y*w+x+k]<<k;values.push('0x'+b.toString(16).padStart(2,'0'));}
  let body='';for(let i=0;i<values.length;i++){body+=values[i];if(i+1<values.length)body+=(i+1)%15===0?',\n ':',';}
  return ascii(`#define ${name}_width ${w}\n#define ${name}_height ${h}\nstatic char ${name}_bits[] = {\n ${body} };\n`);
}

// Qt4's TIFF handler writes QImage's four-byte scanlines in a single
// uncompressed strip, followed by the libtiff directory and resolution.
export function encodeQtTiff(pixels,w,h) {
  const size=w*h*4, directory=8+size, bits=directory+150, xResolution=bits+8, yResolution=xResolution+8;
  const bytes=new Uint8Array(yResolution+8), view=new DataView(bytes.buffer);
  bytes.set([73,73,42,0]);
  view.setUint32(4,directory,true);
  bytes.set(pixels,8);
  const fields=[
    [256,w<=65535?3:4,1,w],[257,h<=65535?3:4,1,h],[258,3,4,bits],
    [259,3,1,1],[262,3,1,2],[273,4,1,8],[277,3,1,4],[279,4,1,size],
    [282,5,1,xResolution],[283,5,1,yResolution],[284,3,1,1],[296,3,1,2],
  ];
  view.setUint16(directory,fields.length,true);
  for(let i=0;i<fields.length;i++){
    const [tag,type,count,value]=fields[i],p=directory+2+12*i;
    view.setUint16(p,tag,true);view.setUint16(p+2,type,true);
    view.setUint32(p+4,count,true);view.setUint32(p+8,value,true);
  }
  for(let i=0;i<4;i++)view.setUint16(bits+2*i,8,true);
  // The bundled writer stores these two rational payloads in big-endian order.
  for(const p of [xResolution,yResolution]){view.setUint32(p,96);view.setUint32(p+4,1);}
  return bytes;
}
