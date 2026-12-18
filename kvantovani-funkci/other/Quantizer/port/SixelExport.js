// ImageMagick 7.0.6-7's DEC SIXEL stream, based on the coder by
// Hayaki Saito and kmiya. Copyright ImageMagick Studio LLC.
// See ImageMagick-LICENSE.txt.
import {quantizePalette} from './ImageMagickPalette.js';

const q16Opaque=65535;
const rasterChars=Array.from({length:64},(_,i)=>String.fromCharCode(63+i));
const percent=q=>Math.round(Math.min(255,Math.max(0,Math.round(q/257)))*100/255);
const repeat=(bits,n)=>n>3 ? `!${n}${rasterChars[bits]}` : rasterChars[bits].repeat(n);

function lowestAlpha(palette) {
  let index=-1, alpha=q16Opaque;
  for (let i=0; i<palette.length; i++) {
    if (palette[i][3]<alpha) {
      alpha=palette[i][3];
      index=i;
    }
  }
  return index;
}

function segments(map,width,colors) {
  const nodes=[];
  for (let color=0; color<colors; color++) {
    const start=color*width;
    for (let left=0; left<width;) {
      if (!map[start+left]) { left++; continue; }
      let right=left+1;
      while (right<width) {
        if (map[start+right]) { right++; continue; }
        let next=right+1;
        // The native writer combines segments across gaps of 1–9
        // columns, but leaves longer gaps to the scan ordering below.
        while (next<width && next-right<10 && !map[start+next]) next++;
        if (next===width || next-right>=10) break;
        right=next+1;
      }
      nodes.push({color,left,right});
      left=right;
    }
  }
  nodes.sort((a,b)=>a.left-b.left || b.right-a.right || a.color-b.color);
  return nodes;
}

function nodeData(node,map,width,column) {
  const {color,left,right}=node, start=color*width;
  let out='', bits=0, count=left-column;
  for (let x=left; x<right; x++) {
    const value=map[start+x];
    if (value!==bits) {
      out+=repeat(bits,count);
      bits=value;
      count=0;
    }
    count++;
  }
  return out+repeat(bits,count);
}

export function encodeSixel(data,width,height) {
  const rgba=Float32Array.from(data,(sample,i)=>(i&3)===3
    ? (sample>=128 ? q16Opaque : 0) : sample*257);
  const options={ditherWhenReduced:false};
  let {palette,indices}=quantizePalette(rgba,width,height,options);
  let transparent=lowestAlpha(palette);
  if (transparent<0) {
    // The delegate retries its search for a transparent index. Applying
    // the alpha threshold first changes storage back to DirectClass, so
    // the already-assigned Q16 colors go through the cube a second time.
    for (let i=0; i<indices.length; i++) rgba.set(palette[indices[i]],i*4);
    ({palette,indices}=quantizePalette(rgba,width,height,options));
    transparent=lowestAlpha(palette);
  }
  const parts=[`\x1bP0;0;0q"1;1;${width};${height}`];
  for (let i=0; i<palette.length; i++) {
    const [r,g,b]=i===transparent ? [0,0,0] : palette[i];
    parts.push(`#${i};2;${percent(r)};${percent(g)};${percent(b)}`);
  }

  const map=new Uint8Array(width*palette.length);
  let active=-1;
  for (let y=0; y<height; y+=6) {
    map.fill(0);
    for (let dy=0; dy<6 && y+dy<height; dy++) {
      const row=(y+dy)*width;
      for (let x=0; x<width; x++) map[indices[row+x]*width+x]|=1<<dy;
    }
    let remaining=segments(map,width,palette.length), band='';
    while (remaining.length) {
      const later=[];
      let column=0;
      for (const node of remaining) {
        if (node.left<column) { later.push(node); continue; }
        if (node.color!==active) {
          active=node.color;
          band+=`#${active}`;
        }
        band+=nodeData(node,map,width,column);
        column=node.right;
      }
      if (later.length) band+='$';
      remaining=later;
    }
    parts.push(band+'-');
  }
  parts.push('\x1b\\');
  return new Blob(parts,{type:'image/x-sixel'});
}
