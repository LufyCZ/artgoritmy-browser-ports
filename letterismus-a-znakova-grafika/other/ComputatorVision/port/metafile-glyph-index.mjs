import {decodeMetafileTable} from './metafile-data.mjs';

let atlas;

export async function metafileGlyphIndexStrike(font,height) {
  const face=font.face.toLowerCase();
  if(!(face==='arial'&&[0,1,238].includes(font.charset)||face==='ms sans serif'&&font.charset===238) ||
      font.bold || font.italic || font.underline || font.strikeout || font.width ||
      !font.height || height<10 || height>20)
    throw Error('This metafile uses an unsupported font for glyph-index text.');
  atlas??=import('./metafile-glyph-index-atlas.mjs').then(module=>decodeMetafileTable(module.default));
  const [aliases,strikes,masks]=await atlas;
  const [cellHeight,ascent,indices]=strikes[aliases[Math.sign(font.height)*height]];
  const cache=new Map();
  return {height:cellHeight,ascent,get(id){
    if(id>=indices.length)throw Error('Metafile glyph index is outside the measured font.');
    const index=indices[id];
    if(cache.has(index))return cache.get(index);
    const [w,left,top,paintWidth,encoded]=masks[index];
    const stride=(paintWidth+7)>>3;
    const bits=atob(encoded), h=stride?bits.length/stride:0;
    const result={w,left,top,paintWidth,h,rows:Array.from({length:h},(_,i)=>i),
      getInk:(row,x)=>Boolean(bits.charCodeAt(row*stride+(x>>3))&(1<<(x&7)))};
    cache.set(index,result);
    return result;
  }};
}
