import {bitmap} from './common.mjs';

const text = new TextDecoder();

// These readers follow the bundled wxWidgets 2.8.10 image handlers, not
// a modern Netpbm or PCX implementation.
function pnmCommentEnd(bytes,position) {
  while (position < bytes.length && bytes[position] !== 10 && bytes[position] !== 13) position++;
  return Math.min(bytes.length,position+(bytes[position] === 13 && bytes[position+1] === 10 ? 2 : 1));
}

function skipPnmComments(bytes,position) {
  while (bytes[position] === 35) position=pnmCommentEnd(bytes,position);
  return position;
}

export function decodeWxPnm(bytes) {
  let position=skipPnmComments(bytes,0);
  const kind=bytes[position+1];
  if (bytes[position] !== 80 || ![50,51,53,54].includes(kind)) return null;
  const fail=() => { throw new Error('PNM: File seems truncated.'); };
  position=skipPnmComments(bytes,pnmCommentEnd(bytes,position+2));

  const separator = byte => byte === 9 || byte === 32 || byte === 10 || byte === 13;
  function number() {
    while (separator(bytes[position])) position++;
    if (position === bytes.length) fail();
    const start=position;
    while (position < bytes.length && !separator(bytes[position])) position++;
    const word=text.decode(bytes.subarray(start,position));
    if (position < bytes.length) position+=bytes[position] === 13 && bytes[position+1] === 10 ? 2 : 1;
    const value=Number.parseInt(word,10);
    return Number.isNaN(value) ? 0 : value >>> 0;
  }
  const width=number(),height=number();
  position=skipPnmComments(bytes,position);
  const max=number() & 65535;
  if (!width || !height || !max || width*height*3 > 0x7fffffff)
    throw new Error('PNM: Invalid image dimensions or maximum sample.');
  const gray=kind === 50 || kind === 53, raw=kind === 53 || kind === 54;
  const count=width*height*(gray ? 1 : 3);
  // wx's raw reader takes one byte even when the header declares a larger
  // maximum. Further whitespace after the max token is raster data.
  if (raw && position+count > bytes.length) fail();
  const result=bitmap(width,height);
  for (let i=0,j=0; i<count; i++) {
    const value=raw ? bytes[position++] : number();
    const scaled=max === 255 ? value : Math.floor((Math.imul(255,value) >>> 0)/max);
    result.pixels[j++]=scaled;
    if (gray) { result.pixels[j++]=scaled; result.pixels[j++]=scaled; }
  }
  return result;
}

export function decodeWxPcx(bytes) {
  if (bytes[0] !== 10) return null;
  const fail=() => { throw new Error('PCX: image format unsupported'); };
  if (bytes[1] < 5) throw new Error('PCX: version number too low');
  if (bytes.length < 128) fail();
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const field=i => view.getUint16(i,true);
  const width=field(8)-field(4)+1,height=field(10)-field(6)+1;
  const planes=bytes[65],stride=field(66);
  if (bytes[3] !== 8 || (planes !== 1 && planes !== 3) || width<1 ||
      height<1 || stride<width || width*height*3 > 0x7fffffff) fail();
  const result=bitmap(width,height), row=new Uint8Array(planes*stride);
  let position=128;
  const next=() => {
    if (position >= bytes.length) fail();
    return bytes[position++];
  };
  for (let y=0,dst=0; y<height; y++) {
    if (bytes[2]) {
      for (let i=0; i<row.length;) {
        const code=next();
        if (code < 192) { row[i++]=code; continue; }
        const count=code&63;
        if (count > row.length-i) fail();
        const value=next();
        row.fill(value,i,i+count);
        i+=count;
      }
    } else {
      if (position+row.length > bytes.length) fail();
      row.set(bytes.subarray(position,position+row.length));
      position+=row.length;
    }
    for (let x=0; x<width; x++,dst+=3) {
      result.pixels[dst]=row[x];
      if (planes === 3) {
        result.pixels[dst+1]=row[stride+x];
        result.pixels[dst+2]=row[2*stride+x];
      }
    }
  }
  if (planes === 1) {
    // The marker and palette follow the last decoded row, not necessarily
    // the end of the file.
    if (next() !== 12 || position+768 > bytes.length) fail();
    for (let i=0; i<result.pixels.length; i+=3) {
      const start=position+result.pixels[i]*3;
      result.pixels.set(bytes.subarray(start,start+3),i);
    }
  }
  return result;
}
