export function* jpegHeaderSegments(bytes) {
  let offset=2;
  while(bytes[offset]===255) {
    while(bytes[offset]===255) offset++;
    const marker=bytes[offset++];
    if(marker===0xda||marker===0xd9||marker===0) break;
    if(marker===1||(marker>=0xd0&&marker<=0xd8)) continue;
    const size=(bytes[offset]<<8)|bytes[offset+1],end=offset+size;
    if(size<2||end>bytes.length) break;
    yield [marker,bytes.subarray(offset+2,end)];
    offset=end;
  }
}

// SOF markers, excluding the Huffman/arithmetic tables and JPEG extension.
export const isFrame = marker => marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker);
export function frameFromSegment(data) {
  if(data.length<6) return null;
  const count=data[5],sampling=[],components=[];
  if(data.length>=6+3*count) {
    for(let i=0;i<count;i++) {
      components.push(data[6+i*3]);
      sampling.push(data[7+i*3]);
    }
  }
  return {count,sampling,components};
}

export function jpegFrame(bytes) {
  for(const [marker,data] of jpegHeaderSegments(bytes)) {
    if(!isFrame(marker)) continue;
    const frame=frameFromSegment(data);
    if(!frame) return null;
    return {count:frame.count,sampling:frame.sampling};
  }
  return null;
}

export function jpegComponentCount(bytes) { return jpegFrame(bytes)?.count ?? null; }

export function usesVerticalChromaOnly(frame) {
  return frame?.count===3&&frame.sampling[0]===0x12&&
    frame.sampling[1]===0x11&&frame.sampling[2]===0x11;
}
