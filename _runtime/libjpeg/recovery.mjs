import {decodeJpeg} from './decoder.mjs';

export function jpegHasStartOfScan(bytes) {
  if(bytes[0]!==255||bytes[1]!==216)return false;
  let offset=2;
  while(bytes[offset]===255) {
    while(bytes[offset]===255)offset++;
    const marker=bytes[offset++];
    if(marker===0||marker===216||marker===217)return false;
    if(marker===1||marker>=208&&marker<=215)continue;
    if(offset+2>bytes.length)return false;
    const size=(bytes[offset]<<8)|bytes[offset+1];
    if(size<2||offset+size>bytes.length)return false;
    if(marker===218) {
      const components=bytes[offset+2];
      return components>0&&components<=4&&size===6+components*2;
    }
    offset+=size;
  }
  return false;
}

export async function decodeJpegWithEofRecovery(bytes,options) {
  try {
    return await decodeJpeg(bytes,options);
  } catch(error) {
    // Retry with EOI only after a complete scan header.
    if(error.message!=='image file is truncated'||!jpegHasStartOfScan(bytes))throw error;
    const complete=new Uint8Array(bytes.length+2);
    complete.set(bytes);
    complete.set([255,217],bytes.length);
    return decodeJpeg(complete,options);
  }
}
