const signature = [137,80,78,71,13,10,26,10];
const indexedFieldLengths = {bKGD:1,cHRM:32,gAMA:4,pHYs:9,sBIT:3,sRGB:1,tIME:7};

function namedFieldLength(kind, bytes, start, length) {
  const field = bytes.subarray(start, start + 80);
  const terminator = field.indexOf(0);
  if (terminator < 0 && field.length < 80) throw new Error('Incomplete PNG metadata keyword');
  const keywordLength = terminator < 0 ? 80 : terminator;
  const cursor = keywordLength + Number(terminator >= 0);
  const hasMethod = kind !== 'tEXt';
  const method = hasMethod ? bytes[start + cursor] : undefined;
  if (hasMethod && method === undefined) throw new Error('Missing PNG metadata field');
  const remaining = length - keywordLength - 1 - Number(kind === 'iCCP');
  // The byte budget assumes a terminator even when the 80-byte read
  // stopped at the limit. The CRC check uses the actual cursor.
  const entryBytes = kind === 'sPLT' ? 4 * (method >> 3) + 2 : 1;
  const count = Math.trunc(remaining / entryBytes);
  if (count < 0) {
    const error = new Error('Negative PNG metadata array length');
    error.name = 'NegativeArraySizeException';
    throw error;
  }
  if (kind === 'sPLT' && method !== 8 && method !== 16)
    throw new Error('Invalid PNG suggested palette depth');
  return cursor + Number(hasMethod) + count * entryBytes;
}

function indexedMetadataLength(kind,bytes,start,length,hasPalette) {
  if (Object.hasOwn(indexedFieldLengths,kind)) return indexedFieldLengths[kind];
  if (kind==='PLTE' && hasPalette || kind==='tRNS' && !hasPalette) return 0;
  if (kind==='hIST') {
    if (!hasPalette) throw new Error('Missing palette before PNG histogram');
    return length & ~1;
  }
  if (kind==='iCCP' || kind==='sPLT' || kind==='tEXt')
    return namedFieldLength(kind,bytes,start,length);
  return length;
}

// ImageIO checks the header and metadata before the first IDAT, then
// exposes the declared payloads of consecutive IDAT chunks as a stream.
// Direct images skip metadata. Indexed images parse it to find the palette
// and alpha and peek through the first IDAT's CRC without computing it.
export function imageIoPngChunks(bytes, onChunk) {
  if (!signature.every((v,i)=>bytes[i]===v)) throw new Error('Invalid PNG signature');
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let off = 8, length, kind, indexed = false, hasPalette = false;
  function header() {
    length = view.getInt32(off);
    if (length < 0) throw new Error('Invalid PNG chunk length');
    kind = String.fromCharCode(...bytes.subarray(off+4,off+8));
  }
  while (off+8<=bytes.length) {
    header();
    const first = off===8;
    if (first && (kind!=='IHDR' || length!==13)) throw new Error('Invalid PNG header');
    const start=off+8, end=start+length;
    if (kind==='IDAT') {
      if (indexed && end+4>bytes.length) throw new Error('Incomplete initial indexed PNG data chunk');
      break;
    }
    if (end+4>bytes.length) throw new Error('Incomplete PNG metadata');
    const data=bytes.subarray(start,end);
    let next=end;
    if (first) indexed=data[9]===3;
    else if (indexed) {
      next=start+indexedMetadataLength(kind,bytes,start,length,hasPalette);
      // Java compares the field consumed at the cursor with the same
      // stored CRC read at the declared end. It never calculates a CRC.
      if (next+4>bytes.length || view.getUint32(next)!==view.getUint32(end))
        throw new Error('Incorrect indexed PNG metadata length');
      if (kind==='PLTE') hasPalette=true;
    }
    // ImageIO initializes the raster from the required leading IHDR.
    // A later IHDR is consumed as metadata and leaves that header intact.
    if (first || kind!=='IHDR') onChunk(kind,data);
    off=next+4;
  }
  if (kind!=='IDAT') throw new Error('Missing PNG image data');
  let start=off+8, end=start+length;
  return () => {
    while (start===end) {
      off=end+4;
      if (off+8>bytes.length) return null;
      header();
      if (kind!=='IDAT') return null;
      start=off+8;
      end=start+length;
    }
    const next=Math.min(start+512,end,bytes.length);
    if (next<=start) return null;
    const chunk=bytes.subarray(start,next);
    start=next;
    return chunk;
  };
}

export function imageIoPngPalette(palette,alpha,depth) {
  if (!palette) throw new Error('Missing PNG palette');
  const size=1<<depth, stored=Math.min(size,Math.floor(palette.length/3));
  // The reader rounds its metadata arrays up to 2, 4, 16 or 256,
  // then extends them to the indexed color model's full size.
  const table=stored>16?256:stored>4?16:stored>2?4:2;
  const colors=new Uint32Array(size);
  const alphaCount=Math.min(alpha?.length??0,table);
  for(let i=0;i<size;i++) {
    const entry=Math.min(i,table-1), index=entry*3;
    const rgb=entry<stored?(palette[index]<<16)|(palette[index+1]<<8)|palette[index+2]:0;
    colors[i]=((i<alphaCount?alpha[i]:255)<<24)|rgb;
  }
  return colors;
}

export function pngPasses(w,h,interlace,channels,depth) {
  return (interlace?[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]:[[0,0,1,1]])
    .map(([sx,sy,dx,dy])=>({sx,sy,dx,dy,pw:Math.ceil((w-sx)/dx),ph:Math.ceil((h-sy)/dy)}))
    .filter(({pw,ph})=>pw>0&&ph>0)
    .map(p=>({...p,stride:Math.ceil(p.pw*depth*channels/8)}));
}
