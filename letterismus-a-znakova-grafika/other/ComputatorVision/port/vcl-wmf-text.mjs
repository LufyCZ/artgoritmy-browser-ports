import {decodeMetafileTable} from './metafile-data.mjs';

let atlas;
let ceGlyphs;
let rotatedRecording;

export async function vclWmfStrike(font,_height,{sx,sy}) {
  const size=font.height*sy;
  if (sx<=0 || sy<=0 || font.width ||
      ![0,238].includes(font.charset) || font.face.toLowerCase()!=='ms sans serif' ||
      font.bold || font.italic || font.underline || font.strikeout)
    throw Error('Unmeasured WMF recording font.');
  if(font.angle || font.orientation) {
    if(font.angle!==font.orientation)throw Error('Unmeasured WMF recording orientation.');
    rotatedRecording??=import('./vcl-wmf-rotated-recording.mjs').then(async module=>({
      default:await decodeMetafileTable(module.default),sampling:module.sampling,
    }));
    const {default:profiles,sampling:[lo,hi,step]}=await rotatedRecording;
    const angle=font.charset===0?0:((font.angle%3600)+3600)%3600;
    const profile=profiles[[font.charset,angle]];
    if(!profile || size<lo || size>hi)throw Error('Unmeasured WMF recording strike.');
    const [characters,indices,strikes]=profile, sample=(size-lo)*step;
    const [height,ascent,encoded]=strikes[indices[Math.round(sample)]];
    const linear=angle%900!==0 && !Number.isInteger(sample);
    const lower=atob(linear?strikes[indices[Math.floor(sample)]][2]:encoded);
    const upper=linear?atob(strikes[indices[Math.ceil(sample)]][2]):null;
    const fraction=sample-Math.floor(sample);
    return {height,ascent,recordAngle:angle,get(c) {
      const i=characters.indexOf(c)*2;
      if(i<0)throw Error('Unmeasured WMF recording character.');
      const read=data=>data.charCodeAt(i)|(data.charCodeAt(i+1)<<8);
      const width=read(lower);
      return {w:(upper?Math.round(width+(read(upper)-width)*fraction):width)/16};
    }};
  }
  if(size<64 || size>256)throw Error('Unmeasured WMF recording strike.');
  atlas??=import('./vcl-wmf-text-metrics.mjs');
  const [characters,indices,strikes]=(await atlas).default[font.charset];
  const [height,ascent,encoded]=strikes[indices[Math.round(size*4)-256]];
  const widths=atob(encoded);
  return {height,ascent,get(c) {
    const index=characters.indexOf(c);
    if(index<0)throw Error('Unmeasured WMF recording character.');
    return {w:widths.charCodeAt(index)};
  }};
}

export async function vclWmfGlyphs(font,height,axes,reference) {
  if(height!==13 || font.charset!==238 || font.width ||
      font.face.toLowerCase()!=='ms sans serif' ||
      font.bold || font.italic || font.underline || font.strikeout) return null;
  const [sx,sy]=axes[0];
  // Converted ExtTextOut records carry the original millimeter scale
  // for each axis. Compatible-mode GDI uses their ratio to realize
  // the glyph, independently of the already-recorded text advances.
  const aspect=1000*sx*reference[1]/(sy*reference[0]);
  if(!Number.isFinite(aspect) || aspect<550 || aspect>1150) return null;
  ceGlyphs??=import('./vcl-wmf-ce-glyphs.mjs');
  const {default:[chars,indices,profiles,cells],span:[start,,step]}=await ceGlyphs;
  const profile=profiles[indices[Math.round((aspect-start)/step)]];
  const cache=new Map();
  return {
    get(c) {
      const index=chars.indexOf(c);
      if(index<0)return null;
      const id=profile[index];
      if(cache.has(id))return cache.get(id);
      const data=atob(cells[id]);
      let glyph={h:0};
      if(data.length) {
        const h=(data.length-3)/3;
        const n=i=>data.charCodeAt(i), signed=i=>(n(i)<<24)>>24;
        const rows=Array.from({length:h},(_,i)=>n(3+i*3)|(n(4+i*3)<<8)|(n(5+i*3)<<16));
        glyph={h,left:signed(0),top:signed(1),paintWidth:n(2),rows,
          getInk:(row,x)=>Boolean(row&(1<<x))};
      }
      cache.set(id,glyph);
      return glyph;
    },
  };
}
