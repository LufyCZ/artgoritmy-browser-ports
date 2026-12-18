import {bitmap,WxSilentImageError} from './common.mjs';
import {wxXpmColors} from './WxXpmColors.mjs';

const ansi = new TextDecoder('latin1');
const fieldOrder=['c ','g ','g4 ','m ','b ','s '];
const magenta=0xff00ff;

function stripComments(text) {
  let out='', start=0, quote='';
  for (let i=0; i<text.length; i++) {
    const c=text[i];
    if (quote) {
      if (c===quote && text[i-1]!=='\\') quote='';
    } else if (c==='"' || c==="'") {
      quote=c;
    } else if (text.startsWith('/*',i)) {
      const end=text.indexOf('*/',i+2);
      if (end<0) throw new WxSilentImageError('Invalid XPM image');
      out+=text.slice(start,i);
      start=end+2;
      i=end+1;
    }
  }
  return out+text.slice(start);
}

function readRows(text) {
  const rows=[];
  let at=0;
  while (at<text.length) {
    const start=text.indexOf('"',at);
    if (start<0) break;
    const end=text.indexOf('"',start+1);
    if (end<0) throw new WxSilentImageError('Invalid XPM image');
    for (const row of text.slice(start+1,end).split('\n')) rows.push(row);
    at=end+2;
  }
  // wx's last extracted line retains its trailing line break.
  if (rows.length) rows[rows.length-1]+='\n';
  return rows;
}

function readField(line,chars) {
  for (const field of fieldOrder) {
    let at=line.indexOf(field,chars);
    while (at>=0) {
      if (/[\t\n\v\f\r ]/.test(line[at-1] ?? '')) return line.slice(at+field.length);
      at=line.indexOf(field,at+1);
    }
  }
  return '';
}

function readColor(value) {
  if (value[0]==='#' && (value.length===7 || value.length===13)) {
    // The native reader keeps the high byte of each 16-bit channel.
    const nibble=char => char>=97 ? char-87 : char>=65 ? char-55 : char-48;
    const pair = at => (16*nibble(value.charCodeAt(at))+nibble(value.charCodeAt(at+1)))&255;
    const step=value.length===7 ? 2 : 4;
    return (pair(1)<<16)|(pair(1+step)<<8)|pair(1+2*step);
  }
  const name=value.replaceAll(' ','').toLowerCase().replace('grey','gray');
  return name==='none' ? null : wxXpmColors.get(name);
}

export function decodeWxXpm(bytes) {
  if (ansi.decode(bytes.subarray(0,9))!=='/* XPM */') return null;
  const stop=bytes.indexOf(0);
  const rows=readRows(stripComments(ansi.decode(stop<0 ? bytes : bytes.subarray(0,stop))));
  if (!rows.length) throw new WxSilentImageError('Invalid XPM image');
  const header=/^\s*([+-]?\d+)\s+([+-]?\d+)\s+([+-]?\d+)\s+([+-]?\d+)/.exec(rows[0]);
  const [width,height,colors,chars]=header ? header.slice(1).map(Number) : [];
  if (!header || width<1 || height<1 || colors<1 || chars<1 || chars>=64 || width*height*3>0x7fffffff)
    throw new Error('XPM: incorrect header format!');

  const palette=new Map();
  let maskKey;
  for (let i=1; i<=colors; i++) {
    const row=rows[i];
    if (!row || row.length<chars+5) throw new Error(`XPM: incorrect colour description in line ${i}`);
    const key=row.slice(0,chars), color=readColor(readField(row,chars));
    if (color===undefined) throw new Error(`XPM: malformed colour definition '${row}' at line ${i}!`);
    if (color===null) maskKey=key;
    palette.set(key,color ?? magenta);
  }
  const image=bitmap(width,height);
  if (maskKey!==undefined) {
    image.mask=[255,0,255];
    for (const [key,color] of palette) {
      if (color===magenta && key!==maskKey) palette.set(key,0xff00fe);
    }
  }
  for (let y=0,dst=0; y<height; y++) {
    const n=1+colors+y, row=rows[n];
    if (!row || row.length<width*chars) throw new Error(`XPM: truncated image data at line ${n}!`);
    for (let x=0; x<width; x++) {
      const color=palette.get(row.slice(x*chars,(x+1)*chars));
      if (color===undefined) throw new Error('XPM: Malformed pixel data!');
      image.pixels[dst++]=color>>16;
      image.pixels[dst++]=color>>8;
      image.pixels[dst++]=color;
    }
  }
  return image;
}
