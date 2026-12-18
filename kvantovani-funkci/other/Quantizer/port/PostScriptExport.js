import {level1, level2, level3} from './PostScriptPrologs.js';
import {grayQuantum16} from './Netpbm.js';
import {pdfPackbits} from './PdfExport.js';
import {assignBilevel} from './Bilevel.js';

// DSC comments, raster packets and template layout follow ImageMagick 7.0.6-7.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const enc = new TextEncoder();
const hex = enc.encode('0123456789ABCDEF');
const pad2 = n => String(n).padStart(2,'0');

function localDate(date) {
  const y=date.getFullYear(), m=pad2(date.getMonth()+1), d=pad2(date.getDate());
  const h=pad2(date.getHours()), min=pad2(date.getMinutes()), s=pad2(date.getSeconds());
  const offset=date.getTimezoneOffset(), sign=offset>0 ? '-' : '+';
  return `${y}-${m}-${d}T${h}:${min}:${s}${sign}${pad2(Math.floor(Math.abs(offset)/60))}:${pad2(Math.abs(offset)%60)}`;
}

function formatHex(input, lineBytes, preview = false) {
  const bytes = new Uint8Array(input.length*2 + 4*(Math.floor(input.length/lineBytes)+2));
  let at=0;
  const start = () => { if (preview) { bytes[at++]=37; bytes[at++]=32; bytes[at++]=32; } };
  start();
  for (let i=0; i<input.length; i++) {
    const b=input[i];
    bytes[at++]=hex[b>>4];
    bytes[at++]=hex[b&15];
    if ((i+1)%lineBytes === 0) {
      bytes[at++]=10;
      start();
    }
  }
  if (input.length%lineBytes !== 0 || preview) bytes[at++]=10;
  return bytes.subarray(0,at);
}

export function postScriptAscii85(input) {
  const max = Math.ceil(input.length/4)*5;
  const out = new Uint8Array(max+Math.ceil(max/72)+3);
  const digits = new Uint8Array(5);
  let at=0, remaining=72;
  const push = code => {
    if (--remaining < 0 && code !== 37) {
      out[at++] = 10;
      remaining = 72;
    }
    out[at++] = code;
  };
  for (let i=0; i<input.length; i+=4) {
    const n = Math.min(input.length-i,4);
    let word=0;
    for (let j=0; j<4; j++) word=256*word+(j<n ? input[i+j] : 0);
    if (word===0 && n===4) {
      push(122);
    } else {
      for (let j=4; j>=0; j--) {
        digits[j] = word%85 + 33;
        word = Math.floor(word/85);
      }
      if (n===4) for (const digit of digits) push(digit);
      else for (let j=0; j<n+1; j++) out[at++]=digits[j];
    }
  }
  out[at++]=126; out[at++]=62; out[at++]=10;
  return out.subarray(0,at);
}

function bitmap(width,height,pick) {
  const stride=Math.ceil(width/8);
  const bits=new Uint8Array(stride*height);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    if (pick(y*width+x)) bits[y*stride+(x>>3)] |= 128>>(x&7);
  }
  return bits;
}

function typeOf(data) {
  let type='mono';
  for (let i=0; i<data.length; i+=4) {
    if (data[i]!==data[i+1] || data[i]!==data[i+2]) return 'color';
    if (data[i]!==0 && data[i]!==255) type='gray';
  }
  return type;
}

function pixels(data, gray, whiteTransparent) {
  const out = new Uint8Array(data.length/4 * (gray ? 1 : 3));
  for (let i=0, j=0; i<data.length; i+=4) {
    if (gray) out[j++]=data[i];
    else if (whiteTransparent && !data[i+3]) {
      out[j++]=255; out[j++]=255; out[j++]=255;
    } else {
      out[j++]=data[i]; out[j++]=data[i+1]; out[j++]=data[i+2];
    }
  }
  return out;
}

export function postScriptMask(data,width,height,gray=false) {
  let twoLevels=true;
  for (let i=3; i<data.length; i+=4) {
    if (data[i]!==0 && data[i]!==255) { twoLevels=false; break; }
  }
  if (twoLevels) return bitmap(width,height,i=>data[i*4+3]===0);
  const mask = new Uint8Array(data.length);
  for (let i=0; i<data.length; i+=4) {
    mask[i]=mask[i+1]=mask[i+2]=data[i+3];
    mask[i+3]=255;
  }
  const assigned=assignBilevel(mask,width,gray);
  return bitmap(width,height,i=>assigned[i]===0);
}

export function encodePostScript(data,width,height,filename,format,now=new Date()) {
  const level=format.endsWith('3') ? 3 : format.endsWith('2') ? 2 : 1;
  const eps=!['ps','ps2','ps3'].includes(format);
  const preview=format==='epi' || format==='epsi';
  const type=typeOf(data), gray=type!=='color';
  const bounds=`%%BoundingBox: -0 -0 ${width} ${height}\n%%HiResBoundingBox: 0 0 ${width} ${height}\n`;
  const title=level===3 ? filename : `(${filename})`;
  const time=localDate(now);
  const header=`%!PS-Adobe-3.0${eps ? ' EPSF-3.0' : ''}\n`+
    `%%Creator: ${level===3 ? 'ImageMagick 7.0.6' : '(ImageMagick)'}\n%%Title: ${title}\n`+
    `%%CreationDate: ${level===3 ? time : `(${time})`}\n${bounds}`+
    (level===1 ? '%%DocumentData: Clean7Bit\n' : level===3 && gray ? '%%DocumentProcessColors: Black\n' : '')+
    `%%LanguageLevel: ${level}\n`+(eps ? '' : '%%Orientation: Portrait\n%%PageOrder: Ascend\n')+
    '%%Pages: 1\n%%EndComments\n'+(level===3 ? '' : '\n%%BeginDefaults\n%%EndDefaults\n\n');
  const parts=[header];
  if (preview) {
    // The preview writer does not advance its input pointer within a row.
    const bits=bitmap(width,height,i=>grayQuantum16(data,Math.floor(i/width)*width*4)>=32768);
    parts.push(`%%BeginPreview: ${width} ${height} 1 ${Math.ceil(bits.length/36)}\n`,
      formatHex(bits,36,true),bits.length%36===0 ? '%%EndPreview\n' : '\n%%EndPreview\n');
  }
  const prolog=[level1,level2,level3][level-1];
  const onePage=`%%Page: ${level===3 ? '1' : ' 1'} 1\n%%PageBoundingBox: 0 0 ${width} ${height}\n`;
  const display=`DisplayImage\n0 0\n${width} ${height}\n12\n`;
  const dims=`${width} ${height}\n`;
  const begin=eps ? 'userdict begin\n' : '', end=eps ? 'end\n' : '';
  const beginData=(length,kind)=>`%%BeginData:${String(length).padStart(13)} ${kind} Bytes\n`;
  parts.push(eps && level!==3 ? prolog.replace('  showpage\n','') : prolog, onePage);
  if (level===1) {
    parts.push(begin,display,dims);
    if (type==='mono') {
      parts.push('1\n1\n1\n1\n',formatHex(bitmap(width,height,i=>data[i*4]===255),39));
    } else if (gray) {
      parts.push('1\n1\n1\n8\n',formatHex(pixels(data,true,false),36));
    } else {
      parts.push('0\n0\n',formatHex(pixels(data,false,true),39),'\n');
    }
  } else if (level===2) {
    const samples=pdfPackbits(pixels(data,gray,true));
    const prefix=display+dims+(gray ? '1\n0\n1\n0\n8\n' : '0\n0\n0\n');
    parts.push(begin,beginData(prefix.length+samples.length+1,'Binary'),prefix,samples,'\n%%EndData\n');
  } else {
    if (gray) parts.push('%%PageProcessColors: Black\n');
    parts.push('/ClipImage {} def\n',begin);
    const maskPrefix=`currentfile ${width} ${height} 0 ByteStreamDecodeFilter\n/ReusableStreamDecode filter\n`;
    const mask=postScriptAscii85(postScriptMask(data,width,height,gray));
    parts.push(beginData(maskPrefix.length+mask.length+1,'BINARY'),maskPrefix,mask,'\n%%EndData\n/mask_stream exch def\n');
    const color=postScriptAscii85(type==='mono' ? bitmap(width,height,i=>data[i*4]===0) : pixels(data,gray,false));
    const prefix=display+`false\n${eps ? 'false' : 'true'}\n`+dims+'0\ntrue\nfalse\n'+
      (gray ? `1\n0\n0\n${type==='mono' ? 1 : 8}\n` : '0\n0\n');
    parts.push(beginData(prefix.length+color.length+1,'BINARY'),prefix,color,'\n%%EndData\n');
  }
  parts.push(end,'%%PageTrailer\n%%Trailer\n',level===2 ? bounds : '','%%EOF\n');
  return new Blob(parts,{type:'application/postscript'});
}
