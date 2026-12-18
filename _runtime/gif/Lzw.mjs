export function encodeIndices(pixels, minBits, dictionaryLimit = 4096) {
  const clear = 1 << minBits, end = clear + 1, bytes = [];
  let dictionary = new Map(), next = end + 1, bits = minBits + 1, buffer = 0, used = 0;
  function emit(code) {
    buffer |= code << used; used += bits;
    while (used >= 8) { bytes.push(buffer & 255); buffer >>>= 8; used -= 8; }
  }
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = prefix * 256 + pixels[i];
    if (dictionary.has(key)) prefix = dictionary.get(key);
    else {
      emit(prefix);
      if (next >= (1 << bits) && bits < 12) bits++;
      if (next < dictionaryLimit) dictionary.set(key, next++);
      else { emit(clear); dictionary = new Map(); next = end + 1; bits = minBits + 1; }
      prefix = pixels[i];
    }
  }
  if (pixels.length) { emit(prefix); if (next >= (1 << bits) && bits < 12) bits++; }
  emit(end); if (used) bytes.push(buffer & 255);
  return Uint8Array.from(bytes);
}

// Some Java readers publish a short raster. Distinguish bitstream exhaustion
// from EOI for callers whose scanline flush depends on how decoding ended.
export function decodeIndices(data,minSize,emit,capacity, malformed = () => new Error('Invalid GIF LZW data'), {allowShort=false}={}) {
  if(minSize<1||minSize>8)throw malformed();
  const clear=1<<minSize, end=clear+1;
  const prefixes=new Uint16Array(4096), suffixes=new Uint8Array(4096), stack=new Uint8Array(4096);
  let bits=minSize+1,next=end+1, previous=-1, first=0, read=0, out=0, bitBuffer=0, available=0;
  while(out<capacity){
    while(available<bits){
      if(read===data.length){
        if(allowShort)return {reason:'exhausted',bytesRead:read};
        throw malformed();
      }
      bitBuffer|=data[read++]<<available;
      available+=8;
    }
    const code=bitBuffer&((1<<bits)-1);
    bitBuffer>>>=bits; available-=bits;
    if(code===clear){bits=minSize+1;next=end+1;previous=-1;continue;}
    if(code===end){
      if(allowShort)return {reason:'end',bytesRead:read};
      throw malformed();
    }
    if(code>next||(code===next&&previous<0))throw malformed();
    let item=code, count=0;
    if(code===next){stack[count++]=first;item=previous;}
    while(item>=clear){
      if(item<=end||count>=4095)throw malformed();
      stack[count++]=suffixes[item];
      item=prefixes[item];
    }
    first=item;stack[count++]=first;
    while(count&&out<capacity){emit(stack[--count]);out++;}
    if(previous>=0&&next<4096){
      prefixes[next]=previous;suffixes[next++]=first;
      if(next===(1<<bits)&&bits<12)bits++;
    }
    previous=code;
  }
}
