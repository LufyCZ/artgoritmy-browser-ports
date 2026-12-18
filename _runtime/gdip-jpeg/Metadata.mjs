// GDI+ image properties measured on the Windows original. Only the first
// flat TIFF/EXIF directory is editable here. Nested IFD offsets are not
// carried as if they were valid in the new JPEG.
import {collectPngColorChunk, windowsPngColor} from '../gdip-png/ColorMetadata.mjs';

const itemBytes = {1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
const pointerTags = new Set([330,34665,34853,40965,513,514]);
const tiffTextTags = new Set([270,305,315,33432]);
const exifHeader = [69,120,105,102,0,0];
const fitsExifItem = size => size <= 65520;
function readTags(bytes,{allowLongTiffText=false}={}) {
  const tags = [];
  if(bytes.length < 8) return tags;
  const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const little = v.getUint16(0) === 0x4949;
  if((!little && v.getUint16(0) !== 0x4d4d) || v.getUint16(2,little) !== 42) return tags;
  const dir = v.getUint32(4,little);
  if(dir < 8 || dir + 2 > bytes.length) return tags;
  const n = v.getUint16(dir,little);
  if(dir + 2 + n*12 + 4 > bytes.length || n > 4096) return tags;
  for(let i=0;i<n;i++) {
    const p = dir+2+i*12, id = v.getUint16(p,little), type = v.getUint16(p+2,little);
    const count = v.getUint32(p+4,little), size = count * itemBytes[type];
    if(!size || pointerTags.has(id)) continue;
    const longText = allowLongTiffText && type===2 && tiffTextTags.has(id);
    if(!longText && !fitsExifItem(size)) continue;
    const offset = size <= 4 ? p+8 : v.getUint32(p+8,little);
    if(offset+size > bytes.length) continue;
    const unit = type===3 ? 2 : [4,5,9,10].includes(type) ? 4 : 1;
    const data = little&&unit>1 ? bytes.slice(offset,offset+size) : bytes.subarray(offset,offset+size);
    if(little&&unit>1) for(let j=0;j<size;j+=unit) data.subarray(j,j+unit).reverse();
    tags.push({id,type,count,data});
  }
  return tags.sort((a,b)=>a.id-b.id);
}
const u32bytes = n => new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
function single(id,type,value) {
  return {id,type,count:1,data:type===1?Uint8Array.of(value):type===3?Uint8Array.of(value>>>8,value):u32bytes(value)};
}
function rationalTag(id,values) {
  const data = new Uint8Array(values.length*8), view = new DataView(data.buffer);
  values.forEach(([numerator,denominator],index) => {
    view.setUint32(index*8,numerator);
    view.setUint32(index*8+4,denominator);
  });
  return {id,type:5,count:values.length,data};
}

function pngPropertyTags(chunks,color) {
  const tags = [];
  // The PNG encoder can derive fallback chunks from an ICC profile.
  // EXIF and TIFF carry the loaded properties before that derivation.
  const gamma = chunks.sRGB !== undefined && !color.icc ? color.gamma : chunks.gamma;
  if (gamma) {
    const bytes = Uint8Array.from(gamma);
    const denominator = new DataView(bytes.buffer).getUint32(0);
    if (denominator) tags.push(rationalTag(769,[[100000,denominator]]));
  }
  if (color.profileName) {
    const data = new Uint8Array(color.profileName.length+1);
    data.set(color.profileName);
    tags.push({id:770,type:2,count:data.length,data});
  }
  if (chunks.sRGB !== undefined && !color.icc) tags.push(single(771,1,chunks.sRGB));
  if (color.chromaticity && !color.icc) {
    const payload = color.chromaticity, view = new DataView(payload.buffer,payload.byteOffset,payload.byteLength);
    const pairs = Array.from({length:8},(_,index) => [view.getUint32(index*4),100000]);
    tags.push(rationalTag(318,pairs.slice(0,2)),rationalTag(319,pairs.slice(2)));
  }
  return tags;
}
function densities(tags, fallback=[96,96], truncate=false) {
  function value(id,type) {
    const item = tags.find(t=>t.id===id&&t.type===type&&t.count===1);
    if(!item) return 0;
    const v = new DataView(item.data.buffer,item.data.byteOffset,item.data.byteLength);
    if(type===3) return v.getUint16(0);
    const d = v.getUint32(4);
    const ratio = d ? v.getUint32(0)/d : 0;
    return truncate ? Math.trunc(ratio) : ratio;
  }
  const unit = value(296,3);
  if(unit===1) return fallback;
  const scale = unit===3 ? 2.54 : 1;
  return [scale*value(282,5)||fallback[0],scale*value(283,5)||fallback[1]];
}
function packExif(tags) {
  if(!tags.length) return null;
  const table = 8+2+12*tags.length+4;
  const bytes = table+tags.reduce((n,t)=>n+(t.data.length>4 ? t.data.length+(t.data.length&1) : 0),0);
  if(bytes+6>65533) return null;
  const result = new Uint8Array(bytes+6);
  result.set(exifHeader);
  const v = new DataView(result.buffer,6);
  v.setUint16(0,0x4d4d); v.setUint16(2,42); v.setUint32(4,8); v.setUint16(8,tags.length);
  let offset=table;
  tags.forEach((t,i)=>{
    const p=10+12*i;
    v.setUint16(p,t.id);v.setUint16(p+2,t.type);v.setUint32(p+4,t.count);
    if(t.data.length<=4) result.set(t.data,p+14);
    else {
      v.setUint32(p+8,offset);
      result.set(t.data,offset+6);
      offset+=t.data.length+(t.data.length&1);
    }
  });
  return result;
}

function nativeRasterDpi(ppm) {
  if(!ppm)return 96;
  const exact=ppm*.0254, single=Math.fround(exact);
  if(single<=exact)return single;
  // The GDI+ loader converts the positive density to Single toward zero,
  // not to the nearest IEEE float.
  const v=new DataView(new ArrayBuffer(4));
  v.setFloat32(0,single);
  v.setUint32(0,v.getUint32(0)-1);
  return v.getFloat32(0);
}

function windowsGifTags(gif, transparencyWithoutGlobal = false) {
  const {frames,global,background,loopCount,first}=gif;
  const delayBytes=new Uint8Array(4*frames.length),v=new DataView(delayBytes.buffer);
  let delay=0;
  for(let i=0;i<frames.length;i++) {
    const control=frames[i].control;
    if(control)delay=control[1]+256*control[2];
    v.setUint32(i*4,delay);
  }
  // GDI+ carries the GIF frame-delay and loop properties into the new JPEG,
  // plus the original global palette and the associated index properties.
  const tags=[{id:0x5100,type:4,count:frames.length,data:delayBytes},single(0x5101,3,loopCount??1)];
  if(global) {
    tags.push({id:0x5102,type:1,count:global.length,data:global},single(0x5103,1,background));
  }
  if((global||transparencyWithoutGlobal) && (first.control?.[0]&1))tags.push(single(0x5104,1,first.control[3]));
  return tags;
}

export function windowsGifExif(gif) {
  return packExif(windowsGifTags(gif));
}

function retainedTiffFields(tags, pngColor = false) {
  const fields=[];
  for(const {id,type,data,count} of tags) {
    const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
    if((tiffTextTags.has(id)&&type===2) || (id>=0x5100&&id<=0x5112&&type===1)){
      fields.push({tag:id,type,values:data});
    }else if((id===274 || id===0x5101) && type===3 && count===1){
      fields.push({tag:id,type,values:[v.getUint16(0)]});
    }else if(id>=0x5100&&id<=0x5112&&type===4){
      fields.push({tag:id,type,values:Array.from({length:count},(_,i)=>v.getUint32(i*4))});
    }else if(pngColor && type===5 && [318,319,769].includes(id)){
      fields.push({tag:id,type,values:Array.from({length:count},(_,i)=>[v.getUint32(i*8),v.getUint32(i*8+4)])});
    }else if(pngColor && (id===770 && type===2 || id===771 && type===1)){
      fields.push({tag:id,type,values:data});
    }
  }
  return fields;
}

export function windowsGifTiffFields(gif) {
  return retainedTiffFields(windowsGifTags(gif,true));
}

export function readImageMetadata(buffer,{truncateExifDensity=false,excludeTiffColorTagsFromExif=false,pngColorMetadata=false}={}) {
  const bytes=new Uint8Array(buffer);
  const v=new DataView(buffer);
  let dpi=[96,96], tags=[], pngDpi, pngText, sourcePng, tiff=false;
  if(v.byteLength>=33 && v.getUint32(0)===0x89504e47 && v.getUint32(4)===0x0d0a1a0a) {
    sourcePng={hasDensity:false,srgb:false};
    const colorChunks = {};
    // GDI+ creates three PNG density properties even without a pHYs chunk.
    // The JFIF density separately defaults to 96 dpi.
    tags=[single(0x5110,1,1),single(0x5111,4,0),single(0x5112,4,0)];

    for(let i=8;i+12<=bytes.length;) {
      const n=v.getUint32(i);
      if(i+12+n>bytes.length) break;
      const type = v.getUint32(i+4);
      if (pngColorMetadata && type === 0x49454e44) break; // IEND
      if (pngColorMetadata) collectPngColorChunk(colorChunks,type,bytes.subarray(i+8,i+8+n));
      if(type===0x73524742&&n===1){
        sourcePng.srgb=true;
        sourcePng.intent=bytes[i+8];
      }
      if(type===0x70485973 && n===9) { // pHYs
        sourcePng.hasDensity=true;
        const x=v.getUint32(i+8), y=v.getUint32(i+12), unit=bytes[i+16];
        tags=[single(0x5110,1,unit),single(0x5111,4,x),single(0x5112,4,y)];
        if(unit===1){
          dpi=[x*.0254||96,y*.0254||96];
          pngDpi=[nativeRasterDpi(x),nativeRasterDpi(y)];
        }
      }
      i+=12+n;
    }
    if (pngColorMetadata) {
      sourcePng.color = windowsPngColor(colorChunks);
      if (sourcePng.color) {
        tags.push(...pngPropertyTags(colorChunks,sourcePng.color));
        tags.sort((a,b) => a.id-b.id);
      }
    }
  } else if(bytes[0]===66&&bytes[1]===77&&bytes.length>=54&&v.getUint32(14,true)>=40) {
    const ppm=[Math.max(0,v.getInt32(38,true)),Math.max(0,v.getInt32(42,true))];
    dpi=ppm.map(x=>x*.0254||96);pngDpi=ppm.map(nativeRasterDpi);
  } else if(bytes[0]===255&&bytes[1]===216) {
    let originalDpi=[0,0], badDensity=false;
    for(let i=2;i+4<=bytes.length&&bytes[i]===255;) {
      const marker=bytes[i+1], n=v.getUint16(i+2), end=i+2+n;
      if(n<2||end>bytes.length||marker===0xda||marker===0xd9)break;
      if(marker===0xe0&&n>=16&&v.getUint32(i+4)===0x4a464946) {
        const unit=bytes[i+11], scale=unit===2?2.54:unit===1?1:0;
        if(scale) {
          originalDpi=[scale*v.getUint16(i+12),scale*v.getUint16(i+14)];
          badDensity=originalDpi.some(d=>d===0);
        }
      }
      if(marker===0xe1&&n>=16&&exifHeader.every((b,j)=>bytes[i+4+j]===b)) {
        tags=readTags(bytes.subarray(i+10,end));
      }
      i=end;
    }
    const jpegDpi=densities(tags,originalDpi,truncateExifDensity);
    dpi=jpegDpi.every(d=>d>0)?jpegDpi:[96,96];
    return {dpi,jpegDpi,badDensity,exif:packExif(tags),tiffFields:retainedTiffFields(tags)};
  } else if(bytes.length>=8&&(bytes[0]===73||bytes[0]===77)) {
    tiff=true;
    // TIFF descriptions are not limited to one JPEG APP1 segment. Keep
    // them for PNG and TIFF, while retaining the existing EXIF size limit.
    tags=readTags(bytes,{allowLongTiffText:true});
    dpi=densities(tags);
    pngText=[];
    for(const [id,name] of [[270,'Description'],[305,'Software'],[315,'Author'],[33432,'Copyright']]) {
      const tag=tags.find(t=>t.id===id&&t.type===2);
      if(!tag)continue;
      const end=tag.data.indexOf(0), value=tag.data.subarray(0,end<0?tag.data.length:end);
      const keyword=new TextEncoder().encode(name+'\0');
      const payload=new Uint8Array(keyword.length+value.length);
      payload.set(keyword);payload.set(value,keyword.length);
      pngText.push(payload);
    }
  }
  const tiffFields=retainedTiffFields(tags,Boolean(sourcePng?.color));
  if(sourcePng?.srgb&&!sourcePng.color)tiffFields.push(
    {tag:769,type:5,values:[[100000,45455]]},
    {tag:771,type:1,values:[sourcePng.intent]},
  );
  // The CMYK TIFF to JPEG route exports the ICC profile in APP2 and
  // drops TIFF-only ink properties, without changing TIFF metadata IO.
  const omit=tiff&&excludeTiffColorTagsFromExif ? new Set([0x5090,0x5091,34675]) : null;
  const exif=packExif(tags.filter(tag=>fitsExifItem(tag.data.length)&&!omit?.has(tag.id)));
  return {dpi,exif,pngDpi,pngText,sourcePng,tiffFields};
}

export function jpegWithMetadata(jpeg,exif,icc=[]) {
  if(!exif&&!icc.length)return new Blob([jpeg],{type:'image/jpeg'});
  // The shared IJG writer always begins with a JFIF APP0.
  const at=4+((jpeg[4]<<8)|jpeg[5]), size=exif?exif.length+2:0;
  const tags=exif?[Uint8Array.of(255,225,size>>8,size&255),exif]:[];
  return new Blob([jpeg.subarray(0,at),...tags,...icc,jpeg.subarray(at)],{type:'image/jpeg'});
}
