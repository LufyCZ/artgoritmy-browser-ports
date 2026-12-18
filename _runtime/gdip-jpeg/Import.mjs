import {decodeJpeg} from '../libjpeg/decoder.mjs';
import {decodeJpegWithEofRecovery} from '../libjpeg/recovery.mjs';
import {loadWindowsCmykGrid,windowsCmykToRgba} from './Cmyk.mjs';

export async function decodeImportedJpeg(bytes,{windowsCmyk=false,recoverEof=false}={}) {
  const decode=recoverEof?decodeJpegWithEofRecovery:decodeJpeg;
  const {width,height,mode,data}=await decode(bytes);
  if(mode==='CMYK'){
    const grid=windowsCmyk?await loadWindowsCmykGrid().catch(()=>null):null;
    if(!grid)return {mode};
    const rgba=windowsCmykToRgba(data,grid);
    return {width,height,mode,rgba:new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength),cmyk:data};
  }
  const rgba=new Uint8ClampedArray(width*height*4);
  for(let i=0,o=0;o<rgba.length;i++,o+=4) {
    if(mode==='L')rgba[o]=rgba[o+1]=rgba[o+2]=data[i];
    else {rgba[o]=data[3*i];rgba[o+1]=data[3*i+1];rgba[o+2]=data[3*i+2];}
    rgba[o+3]=255;
  }
  return {width,height,mode,rgba};
}

// Keep complete ICC packets for the dirty-image encoder. For an untouched
// JPEG, also locate EOI without mistaking scan byte stuffing for markers.
export function inspectJpeg(bytes,{normalizeForSave=false}={}) {
  const heads=[], icc=[];
  let i=2, firstScan=0, scanning=false, unsupported=false, jfif=false;
  while(i<bytes.length) {
    if(scanning) {
      i=bytes.indexOf(255,i);
      if(i<0)break;
    } else if(bytes[i]!==255) break;
    const start=i++;
    while(bytes[i]===255)i++;
    const marker=bytes[i++];
    if(scanning&&(marker===0||marker>=0xd0&&marker<=0xd7))continue;
    scanning=false;
    if(marker===0xd9)return {heads,icc,firstScan,end:i,unsupported,jfif};
    if(marker===0x01) {unsupported=true;continue;}
    const size=bytes[i]*256+bytes[i+1], next=i+size;
    if(!Number.isFinite(size)||size<2||next>bytes.length)break;
    if(marker===0xda) {
      firstScan ||= start;
      scanning=true;
    } else if(!firstScan) {
      const segment=bytes.subarray(start,next), tag=bytes.subarray(i+2,next);
      const signature=(text)=>[...text].every((c,j)=>tag[j]===c.charCodeAt(0));
      const iccPacket=marker===0xe2&&signature('ICC_PROFILE\0');
      if(iccPacket)icc.push(segment);
      if(marker===0xe0&&signature('JFIF\0')) {
        // Windows puts a fresh JFIF record ahead of the remaining markers.
        jfif=true;
        i=next;
        continue;
      }
      if(normalizeForSave&&(marker===0xe2&&!iccPacket||
        marker===0xe1&&signature('Exif\0\0')&&emptyExifDirectory(tag))) {
        i=next;
        continue;
      }
      if(marker===0xfe||marker>=0xe0&&marker<=0xef&&!(
        marker===0xe1&&signature('Exif\0\0') ||
        marker===0xe2&&signature('ICC_PROFILE\0') ||
        marker===0xee&&signature('Adobe')
      ))unsupported=true;
      heads.push(segment);
    }
    i=next;
  }
  if(normalizeForSave&&firstScan&&scanning)return {heads,icc,firstScan,end:bytes.length,appendEnd:true,unsupported,jfif};
  return {icc,unsupported:true};
}

function emptyExifDirectory(tag) {
  if(tag.length<20)return false;
  const tiff=new DataView(tag.buffer,tag.byteOffset+6,tag.length-6);
  const endian=tiff.getUint16(0),little=endian===0x4949;
  const offset=tiff.getUint32(4,little);
  return (little||endian===0x4d4d)&&tiff.getUint16(2,little)===42&&offset>=8&&
    offset+6<=tiff.byteLength&&tiff.getUint16(offset,little)===0&&tiff.getUint32(offset+2,little)===0;
}

export function windowsRgbJpegIndex(index) {
  if(!index.heads)return index;
  // The GDI+ saver retains the Adobe RGB transform only when the source
  // has no JFIF record. The other transforms fall back to JFIF colors.
  const heads=index.heads.filter(segment=>segment[1]!==0xee||!index.jfif&&segment[15]===0);
  return {...index,heads};
}

export function jpegIccProfile(parts) {
  const count=parts[0]?.[17];
  if(!count || count!==parts.length)return null;
  const ordered=new Array(count);
  for(const part of parts) {
    const sequence=part[16];
    if(part.length<18 || part[17]!==count || sequence<1 || sequence>count || ordered[sequence-1])return null;
    ordered[sequence-1]=part.subarray(18);
  }
  const profile=new Uint8Array(ordered.reduce((size,part)=>size+part.length,0));
  let at=0;
  for(const part of ordered){profile.set(part,at);at+=part.length;}
  return profile;
}

// Windows repacks a complete ICC profile into full-size APP2 packets,
// regardless of its original split. Leave incomplete profiles alone.
export function coalesceJpegIcc(parts,payloadLimit=65519) {
  const profile=jpegIccProfile(parts);
  return profile?packJpegIcc(profile,payloadLimit)??parts:parts;
}

export function packJpegIcc(profile,payloadLimit=65519) {
  if(!Number.isInteger(payloadLimit) || payloadLimit<1 || payloadLimit>65519)return null;
  const packets=Math.ceil(profile.length/payloadLimit);
  if(!packets || packets>255)return null;
  return Array.from({length:packets},(_,i)=>{
    const payload=profile.subarray(i*payloadLimit,(i+1)*payloadLimit), size=payload.length+16;
    const segment=new Uint8Array(size+2);
    segment.set([255,226,size>>8,size&255,73,67,67,95,80,82,79,70,73,76,69,0,i+1,packets]);
    segment.set(payload,18);
    return segment;
  });
}

// GDI+ limits the rewritten ICC APP2 length, including its overhead, to 0xF000.
export const windowsJpegIccPayload=0xF000-16;
export const windowsCmykIccPayload=windowsJpegIccPayload;

// The CMYK save path writes an Adobe marker before EXIF even for an
// unmarked four-component frame.
export function windowsCmykJpegIndex(index) {
  const icc=coalesceJpegIcc(index.icc,windowsCmykIccPayload);
  if(!index.heads)return {...index,icc};
  const adobe=index.heads.filter(s=>s[1]===0xee);
  if(!adobe.length)adobe.push(Uint8Array.of(255,238,0,14,65,100,111,98,101,0,100,0,0,0,0,0));
  const exif=index.heads.filter(s=>s[1]===0xe1);
  const remaining=index.heads.filter(s=>s[1]!==0xee&&s[1]!==0xe1&&!index.icc.includes(s));
  return {...index,icc,heads:[...adobe,...exif,...icc,...remaining]};
}

const zigzag = [
  0,1,8,16,9,2,3,10,17,24,32,25,18,11,4,5,
  12,19,26,33,40,48,41,34,27,20,13,6,7,14,21,28,
  35,42,49,56,57,50,43,36,29,22,15,23,30,37,44,51,
  58,59,52,45,38,31,39,46,53,60,61,54,47,55,62,63,
];
export function jpegTiffQuantization(index) {
  const tables=new Map();
  for(const segment of index.heads??[]){
    if(segment[1]!==0xdb)continue;
    for(let i=4;i<segment.length;){
      const flags=segment[i++], precision=flags>>4, id=flags&15;
      const size=precision+1;
      if(precision>1 || i+64*size>segment.length)break;
      if(id<2){
        const values=new Uint16Array(64);
        for(let k=0;k<64;k++)values[zigzag[k]]=size===1?segment[i+k]:256*segment[i+2*k]+segment[i+2*k+1];
        tables.set(id,{tag:0x5090+id,type:3,values});
      }
      i+=64*size;
    }
  }
  return [...tables.values()];
}

export function losslessJpeg(bytes,index,metadata,mode) {
  if(mode==='L'||index.unsupported||!index.firstScan||!index.end||metadata.badDensity)return null;
  const [x,y]=metadata.jpegDpi.map(d=>Math.min(65535,Math.round(d)));
  const jfif=Uint8Array.of(255,216,255,224,0,16,74,70,73,70,0,1,1,1,x>>8,x&255,y>>8,y&255,0,0);
  const parts=[jfif,...index.heads,bytes.subarray(index.firstScan,index.end)];
  if(index.appendEnd)parts.push(Uint8Array.of(255,217));
  return new Blob(parts,{type:'image/jpeg'});
}
