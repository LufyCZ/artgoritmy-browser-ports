import { windowsSingleByte, windowsDoubleByte, gb18030 } from './ProjectCharsets.js';

function codeUnits(base64) {
 const packed = atob(base64);
 return Uint16Array.from({ length: packed.length / 2 },
  (_, i) => packed.charCodeAt(2*i) * 256 + packed.charCodeAt(2*i+1));
}

// Java 8's Windows code pages, including U+FFFD for unmapped input bytes.
// The browser's Windows decoders preserve some of those bytes as controls.
const highBytes = Object.fromEntries(Object.entries(windowsSingleByte).map(([encoding,table]) => [
 encoding, String.fromCharCode(...codeUnits(table))
]));
// Keep the earlier tie-break order if the available sibling names match more than one code page.
const preferredWindows = ['windows-1250', 'windows-1252', 'windows-1251', 'windows-31j'];
const legacyEncodings = [...preferredWindows,
 ...Object.keys(highBytes).filter(encoding => !preferredWindows.includes(encoding)),
 ...Object.keys(windowsDoubleByte).filter(encoding => !preferredWindows.includes(encoding)),
 'gb18030'
];
const inverse = Object.fromEntries(Object.entries(highBytes).map(([encoding,chars]) => [
 encoding, new Map(Array.from(chars,(ch,i)=>[ch,128+i]).filter(([ch])=>ch!=='\ufffd'))
]));
// Scanner's UTF-8 reader keeps a leading U+FEFF in the first filename.
const utf8 = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});

const REPLACEMENT = 0xfffd, BAD_LEAD = 0xfffe, BAD_PAIR = 0xffff;
const supplementaryCodePoint = (high,low) => 0x10000 + ((high-0xd800) << 10) + low-0xdc00;
const doubleByteCodecs = new Map();
function doubleByteCodec(encoding) {
 if (!doubleByteCodecs.has(encoding)) {
  const {leads,table,supplementary} = windowsDoubleByte[encoding];
  const leadRows = new Int32Array(256).fill(-1);
  leads.forEach((lead,i) => { leadRows[lead] = 256*(i+1); });
  let mapping = codeUnits(table);
  if (supplementary) {
   mapping = Uint32Array.from(mapping);
   const additions = codeUnits(supplementary);
   for (let i=0; i<additions.length; i+=3)
    mapping[additions[i]] = supplementaryCodePoint(additions[i+1],additions[i+2]);
  }
  doubleByteCodecs.set(encoding,{leadRows,mapping,encoder:null});
 }
 return doubleByteCodecs.get(encoding);
}

function decodeDoubleByte(bytes, encoding) {
 const {leadRows,mapping} = doubleByteCodec(encoding);
 let text = '';
 for (let i=0; i<bytes.length;) {
  const first = bytes[i++], row = leadRows[first];
  if (row < 0) text += String.fromCharCode(mapping[first]);
  else if (i===bytes.length) text += '�';
  else {
   const code = mapping[row+bytes[i]];
   if (code!==BAD_LEAD) i++;
   text += String.fromCodePoint(code===BAD_LEAD || code===BAD_PAIR ? REPLACEMENT : code);
  }
 }
 return text;
}

export function decodeWindows31J(bytes) {
 return decodeDoubleByte(bytes,'windows-31j');
}

function encodeDoubleByte(text, encoding) {
 const codec = doubleByteCodec(encoding);
 if (!codec.encoder) {
  const {leadRows,mapping} = codec;
  const {leads,alternates,supplementaryAlternates} = windowsDoubleByte[encoding];
  const inverse = new Map();
  const remember = (ch,bytes) => {
   if ((ch<REPLACEMENT || ch>BAD_PAIR) && !inverse.has(ch)) inverse.set(ch,bytes);
  };
  for (let i=0; i<256; i++) remember(mapping[i],i);
  for (const lead of leads) for (let trail=0; trail<256; trail++)
   remember(mapping[leadRows[lead]+trail],lead*256+trail);
  const override = (ch,bytes) => {
   if (bytes===BAD_PAIR) inverse.delete(ch);
   else inverse.set(ch,bytes);
  };
  const changes = codeUnits(alternates);
  for (let i=0; i<changes.length; i+=2) override(changes[i],changes[i+1]);
  const supplementaryChanges = codeUnits(supplementaryAlternates || '');
  for (let i=0; i<supplementaryChanges.length; i+=3)
   override(supplementaryCodePoint(supplementaryChanges[i],supplementaryChanges[i+1]),supplementaryChanges[i+2]);
  codec.encoder = inverse;
 }
 const bytes = new Uint8Array(text.length * 2);
 let end = 0;
 for (const ch of text) {
  const value = codec.encoder.get(ch.codePointAt(0)) ?? 63;
  if (value>255) bytes[end++] = value>>8;
  bytes[end++] = value&255;
 }
 return bytes.subarray(0,end);
}

let gb18030Pairs, gb18030Encoder;
function getGb18030Pairs() {
 if (!gb18030Pairs) {
  const {leadRows,mapping} = doubleByteCodec('gbk');
  gb18030Pairs = new Uint16Array(65536);
  for (let lead=0x81; lead<=0xfe; lead++) {
   gb18030Pairs.set(mapping.subarray(leadRows[lead],leadRows[lead]+256),lead*256);
  }
  const overrides = codeUnits(gb18030.pairs);
  for (let i=0; i<overrides.length; i+=2) gb18030Pairs[overrides[i]] = overrides[i+1];
 }
 return gb18030Pairs;
}

function mapRange(ranges, index) {
 let lower=0, upper=ranges.length-1;
 while (lower<=upper) {
  const middle = (lower+upper) >>> 1;
  const [first,last,value] = ranges[middle];
  if (index<first) upper = middle-1;
  else if (index>last) lower = middle+1;
  else return value+index-first;
 }
}

function decodeGb18030(bytes) {
 const pairs = getGb18030Pairs();
 let text = '';
 for (let i=0; i<bytes.length;) {
  const lead = bytes[i++];
  if (lead<0x80) {
   text += String.fromCharCode(lead);
   continue;
  }
  let code = REPLACEMENT;
  if (lead>=0x81 && lead<=0xfe && i<bytes.length && bytes[i]>=0x30) {
   const trail = bytes[i++];
   if (trail<=0x39) {
    // At EOF the decoder replaces the entire incomplete sequence.
    if (i+1>=bytes.length) i = bytes.length;
    else {
     const third = bytes[i++];
     if (third>=0x81 && third<=0xfe) {
      const fourth = bytes[i++];
      if (fourth>=0x30 && fourth<=0x39) {
       const offset = ((lead-0x81)*10+trail-0x30)*1260+(third-0x81)*10+fourth-0x30;
       code = mapRange(gb18030.decode,offset) ?? REPLACEMENT;
      }
     }
    }
   } else if (trail>=0x40 && trail!==0x7f && trail<=0xfe) {
    const mapped = pairs[lead*256+trail];
    if (mapped<BAD_LEAD) code = mapped;
   }
  }
  text += String.fromCodePoint(code);
 }
 return text;
}

function encodeGb18030(text) {
 if (!gb18030Encoder) {
  const pairs = getGb18030Pairs();
  gb18030Encoder = new Map();
  for (let lead=0x81; lead<=0xfe; lead++) for (let trail=0x40; trail<=0xfe; trail++) {
   if (trail===0x7f) continue;
   const pair = lead*256+trail, code = pairs[pair];
   if (code<REPLACEMENT && !gb18030Encoder.has(code)) gb18030Encoder.set(code,pair);
  }
 }
 const bytes = new Uint8Array(text.length*4);
 let end = 0;
 for (const ch of text) {
  const code = ch.codePointAt(0);
  if (code<0x80) bytes[end++] = code;
  else if (gb18030Encoder.has(code)) {
   const pair = gb18030Encoder.get(code);
   bytes[end++] = pair>>>8;
   bytes[end++] = pair&255;
  } else {
   const offset = mapRange(gb18030.encode,code);
   if (offset===undefined) bytes[end++] = 63;
   else {
    bytes[end++] = 0x81+Math.floor(offset/12600);
    bytes[end++] = 0x30+Math.floor(offset/1260)%10;
    bytes[end++] = 0x81+Math.floor(offset/10)%126;
    bytes[end++] = 0x30+offset%10;
   }
  }
 }
 return bytes.subarray(0,end);
}

export function scanLines(text) {
 const lines = text.split(/\r\n|[\n\r\u0085\u2028\u2029]/);
 if (lines.at(-1) === '') lines.pop();
 return lines;
}

function decodeWindows(bytes, encoding) {
 const high = highBytes[encoding];
 let text = '';
 for (const byte of bytes) text += byte < 128 ? String.fromCharCode(byte) : high[byte-128];
 return text;
}

export function decodeProject(bytes, hasSibling) {
 const candidates = [];
 const marker = bytes[0]*256 + bytes[1];
 if (marker===0xfeff || marker===0xfffe) {
  const byteOrder = marker===0xfeff ? 'utf-16be' : 'utf-16le';
  // The decoder consumes the byte-order mark. Java's UTF-16 writer emits
  // a big-endian BOM on Save even if the original project was little-endian.
  try {
   const text = new TextDecoder(byteOrder,{fatal:true}).decode(bytes);
   candidates.push({encoding:'utf-16',lines:scanLines(text)});
  } catch (error) {
   if (!(error instanceof TypeError)) throw error;
  }
 }
 try {
  const lines = scanLines(utf8.decode(bytes));
  if (bytes.every(byte=>byte<128) || lines[0]?.startsWith('\ufeff')) return {encoding:'utf-8',lines};
  candidates.push({encoding:'utf-8',lines});
 } catch (error) {
  if (!(error instanceof TypeError)) throw error;
 }
 for (const encoding of legacyEncodings) {
  const decoded = encoding==='gb18030' ? decodeGb18030(bytes) :
   Object.hasOwn(windowsDoubleByte,encoding) ? decodeDoubleByte(bytes,encoding) : decodeWindows(bytes,encoding);
  candidates.push({encoding,lines:scanLines(decoded)});
 }
 // Legacy files store no charset tag. Use sibling names to distinguish code
 // pages, including filenames whose first bytes happen to match a UTF-16 BOM.
 let best, highest = -1;
 for (const candidate of candidates) {
  let score = 0;
  for (const name of candidate.lines) {
   if (!name) break;
   if (hasSibling(name)) score++;
  }
  if (score > highest) { highest = score; best = candidate; }
 }
 return best;
}

export function encodeProject(text, encoding) {
 if (encoding==='utf-8') return new TextEncoder().encode(text);
 if (encoding==='utf-16') {
  if (!text.length) return new Uint8Array();
  const bytes = new Uint8Array(2 + 2*text.length);
  const words = new DataView(bytes.buffer);
  words.setUint16(0,0xfeff);
  for (let i=0; i<text.length; i++) words.setUint16(2 + 2*i,text.charCodeAt(i));
  return bytes;
 }
 if (encoding==='gb18030') return encodeGb18030(text);
 if (Object.hasOwn(windowsDoubleByte,encoding)) return encodeDoubleByte(text,encoding);
 const lookup = inverse[encoding];
 return Uint8Array.from(text,ch=>ch.charCodeAt(0)<128 ? ch.charCodeAt(0) : lookup.get(ch) ?? 63);
}
