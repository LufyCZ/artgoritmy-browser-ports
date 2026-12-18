// Encode baseline JFIF with the Annex K tables, IJG's integer transform and
// 4:2:0 sampling. This software is based in part on the work of the
// Independent JPEG Group. See README.ijg for licensing.
const zigzag = [
   0, 1, 8,16, 9, 2, 3,10,17,24,32,25,18,11, 4, 5,
  12,19,26,33,40,48,41,34,27,20,13, 6, 7,14,21,28,
  35,42,49,56,57,50,43,36,29,22,15,23,30,37,44,51,
  58,59,52,45,38,31,39,46,53,60,61,54,47,55,62,63,
];
const luma = [
  16,11,10,16,24,40,51,61, 12,12,14,19,26,58,60,55,
  14,13,16,24,40,57,69,56, 14,17,22,29,51,87,80,62,
  18,22,37,56,68,109,103,77, 24,35,55,64,81,104,113,92,
  49,64,78,87,103,121,120,101, 72,92,95,98,112,100,103,99,
];
const chroma = [
  17,18,24,47,99,99,99,99, 18,21,26,66,99,99,99,99,
  24,26,56,99,99,99,99,99, 47,66,99,99,99,99,99,99,
  ...Array(32).fill(99),
];

// JPEG T.81 Annex K standard Huffman tables. Each begins with its table id,
// followed by 16 code-length counts and the symbols in canonical order.
const huffman = [
  '0000010501010101010100000000000000000102030405060708090a0b',
  '100002010303020403050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa',
  '0100030101010101010101010000000000000102030405060708090a0b',
  '1100020102040403040705040400010277000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa',
].map(hex => Uint8Array.from(hex.match(/../g), val => Number.parseInt(val,16)));
const codes = huffman.map(table => {
  const values = new Uint32Array(256);
  let code = 0, p = 17;
  for (let len = 1; len <= 16; len++) {
    for (let n = 0; n < table[len]; n++) values[table[p++]] = (code++ << 5) | len;
    code <<= 1;
  }
  return values;
});

const descale = (v, shift) => (v + (1 << (shift - 1))) >> shift;
// Separable Loeffler transform with IJG ISLOW fixed-point constants.
// The odd butterfly is expanded into a four-term dot product to share the
// row/column code. Round after each pass, not after a floating 2-D transform.
function transformLine(block, p, s, rows) {
  const a = block[p] + block[p+7*s], d = block[p] - block[p+7*s];
  const b = block[p+s] + block[p+6*s], c = block[p+s] - block[p+6*s];
  const e = block[p+2*s] + block[p+5*s], f = block[p+2*s] - block[p+5*s];
  const g = block[p+3*s] + block[p+4*s], h = block[p+3*s] - block[p+4*s];
  const evenA = a+g, evenB = b+e, evenC = b-e, evenD = a-g;
  const shift = rows ? 11 : 15;
  block[p] = rows ? (evenA+evenB)*4 : descale(evenA+evenB,2);
  block[p+4*s] = rows ? (evenA-evenB)*4 : descale(evenA-evenB,2);
  block[p+2*s] = descale(4433*evenC + 10703*evenD, shift);
  block[p+6*s] = descale(-10704*evenC + 4433*evenD, shift);
  block[p+s]   = descale(2260*h + 6437*f + 9633*c + 11363*d, shift);
  block[p+3*s] = descale(-6436*h - 11362*f - 2259*c + 9633*d, shift);
  block[p+5*s] = descale(9633*h + 2261*f - 11362*c + 6437*d, shift);
  block[p+7*s] = descale(-11363*h + 9633*f - 6436*c + 2260*d, shift);
}

function quantize(block, table) {
  for (let i = 0; i < 8; i++) transformLine(block,i*8,1,true);
  for (let i = 0; i < 8; i++) transformLine(block,i,8,false);
  for (let i = 0; i < 64; i++) {
    const n = block[i], d = table[i]*8;
    block[i] = Math.sign(n)*Math.floor((Math.abs(n)+d/2)/d);
  }
}

class JpegStream {
  constructor(onChunk) {
    this.onChunk = onChunk;
    this.bytes = new Uint8Array(onChunk ? 65536 : 4096);
    this.size = 0;
    this.bits = 0;
    this.pending = 0;
    this.dc = [0,0,0];
  }
  byte(value) {
    if (this.size === this.bytes.length) {
      if(this.onChunk){
        this.onChunk(this.bytes);
        this.size=0;
      }else{
        const next = new Uint8Array(this.bytes.length*2);
        next.set(this.bytes);
        this.bytes = next;
      }
    }
    this.bytes[this.size++] = value;
  }
  word(value) { this.byte(value >> 8); this.byte(value); }
  segment(tag, bytes) {
    this.word(0xff00 | tag);
    this.word(bytes.length+2);
    for (const byte of bytes) this.byte(byte);
  }
  put(value, length) {
    this.bits = (this.bits << length) | value;
    this.pending += length;
    while (this.pending >= 8) {
      this.pending -= 8;
      const byte = (this.bits >> this.pending) & 255;
      this.byte(byte);
      if (byte === 255) this.byte(0);
    }
    this.bits &= (1 << this.pending) - 1;
  }
  symbol(table, value) {
    const code = table[value];
    this.put(code >> 5,code & 31);
  }
  block(block, channel) {
    const dc = block[0] - this.dc[channel];
    this.dc[channel] = block[0];
    const table = channel === 0 ? 0 : 2;
    const size = 32 - Math.clz32(Math.abs(dc));
    this.symbol(codes[table],size);
    if (size) this.put(dc >= 0 ? dc : (1 << size)-1+dc,size);
    let zeros = 0;
    for (let k = 1; k < 64; k++) {
      const ac = block[zigzag[k]];
      if (ac === 0) { zeros++; continue; }
      for (; zeros >= 16; zeros -= 16) this.symbol(codes[table+1],0xf0);
      const n = 32 - Math.clz32(Math.abs(ac));
      this.symbol(codes[table+1],(zeros << 4) + n);
      this.put(ac >= 0 ? ac : (1 << n)-1+ac,n);
      zeros = 0;
    }
    if (zeros) this.symbol(codes[table+1],0);
  }
  finish() {
    if (this.pending) {
      const n = 8 - this.pending;
      this.put((1 << n)-1,n);
    }
    this.word(0xffd9);
    const tail=this.bytes.subarray(0,this.size);
    if(this.onChunk)this.onChunk(tail);
    else return tail;
  }
}

// Optional per-route transforms preserve the default Annex K encoder.
// A chunk consumer takes the bytes synchronously before the buffer is reused.
export function encodeJpeg(bitmap, quality, {dpi=0,transform=quantize,transformChroma=null,onChunk}={}) {
  const {width,height,data,readRows} = bitmap;
  if (!width || !height || width > 65500 || height > 65500) throw new Error('JPEG error');
  const q = Math.max(1,Math.min(100,Math.trunc(quality)));
  const scale = q < 50 ? Math.floor(5000/q) : 200-2*q;
  const quant = [luma,chroma].map(base =>
    base.map(val => Math.max(1,Math.min(255,Math.floor((val*scale+50)/100)))));
  const jpeg = new JpegStream(onChunk);
  jpeg.word(0xffd8);
  const [x,y] = Array.isArray(dpi) ? dpi : [dpi,dpi];
  const physical = x > 0 && y > 0;
  const dx = physical ? Math.min(65535,Math.round(x)) : 1;
  const dy = physical ? Math.min(65535,Math.round(y)) : 1;
  jpeg.segment(0xe0,[74,70,73,70,0,1,1,physical?1:0,dx>>8,dx&255,dy>>8,dy&255,0,0]);
  quant.forEach((table,i) => jpeg.segment(0xdb,[i,...zigzag.map(k => table[k])]));
  jpeg.segment(0xc0,[8,height>>8,height&255,width>>8,width&255,3,1,0x22,0,2,0x11,1,3,0x11,1]);
  huffman.forEach(table => jpeg.segment(0xc4,table));
  jpeg.segment(0xda,[3,1,0,2,0x11,3,0x11,0,63,0]);

  const yPlane = new Uint8Array(256), cb = new Uint8Array(256), cr = new Uint8Array(256);
  const block = new Int32Array(64);
  for (let my = 0; my < height; my += 16) {
    // A row provider supplies contiguous RGBA for just this MCU row.
    const inputTop = readRows ? my : 0;
    const input = readRows ? readRows(my,Math.min(16,height-my)) : data;
    for (let mx = 0; mx < width; mx += 16) {
      // Replicate the last input column/row before computing the last partial MCU.
      for (let y = 0; y < 16; y++) {
        const row = (Math.min(my+y,height-1)-inputTop)*width;
        for (let x = 0; x < 16; x++) {
          const pos = (row+Math.min(mx+x,width-1))*4, dst = y*16+x;
          const r = input[pos], g = input[pos+1], b = input[pos+2];
          yPlane[dst] = (19595*r+38470*g+7471*b+32768)>>16;
          cb[dst] = (-11059*r-21709*g+32768*b+8421375)>>16;
          cr[dst] = (32768*r-27439*g-5329*b+8421375)>>16;
        }
      }
      for (let by = 0; by < 16; by += 8) for (let bx = 0; bx < 16; bx += 8) {
        if (my+by >= height || mx+bx >= width) {
          // Entire dummy blocks carry only the prior luma DC coefficient.
          block.fill(0);
          block[0] = jpeg.dc[0];
        } else {
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++)
            block[y*8+x] = yPlane[(by+y)*16+bx+x]-128;
          transform(block,quant[0]);
        }
        jpeg.block(block,0);
      }
      const lastChromaRow = Math.min(7,(height-my-1)>>1);
      for (const [channel,plane] of [[1,cb],[2,cr]]) {
        if(transformChroma){
          transformChroma(plane,block,quant[1]);
          jpeg.block(block,channel);
          continue;
        }
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          // The preprocessor pads the last *downsampled* row vertically.
          const i = Math.min(y,lastChromaRow)*32+2*x;
          // IJG's alternating bias avoids rounding every chroma half-up.
          block[y*8+x] = ((plane[i]+plane[i+1]+plane[i+16]+plane[i+17]+1+(x&1))>>2)-128;
        }
        transform(block,quant[1]);
        jpeg.block(block,channel);
      }
    }
  }
  return jpeg.finish();
}
