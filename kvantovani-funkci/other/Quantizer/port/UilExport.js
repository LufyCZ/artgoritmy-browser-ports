// ImageMagick 7.0.6-7's Motif UIL icon writer.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {quantizePalette} from './ImageMagickPalette.js';
import {cixels} from './Xpm.js';

const hex=Array.from({length:256},(_,byte)=>byte.toString(16).padStart(2,'0').toUpperCase());
const sample=value=>hex[Math.min(255,Math.max(0,Math.round(value/257)))];

export function encodeUil(data,width,height,filename) {
  const basename=filename.split(/[\\/]/).at(-1);
  const dot=basename.lastIndexOf('.');
  const title=dot<0 ? basename : basename.slice(0,dot);
  const q16=Float32Array.from(data,value=>value*257);
  const {palette,indices}=quantizePalette(q16,width,height,{ditherWhenReduced:false});
  let hasClear=false;
  for (let i=3; i<data.length; i+=4) if (data[i]===0) {
    hasClear=true;
    break;
  }
  const count=palette.length+Number(hasClear);
  const keys=Array.from({length:count},(_,i)=>
    cixels[i%cixels.length]+(count>cixels.length ? cixels[Math.floor(i/cixels.length)] : ''));
  const colors=palette.map(([r,g,b],i)=>{
    const role=0.212656*r+0.715158*g+0.072186*b<65535/2 ? 'background' : 'foreground';
    const color='#'+sample(r)+sample(g)+sample(b)+'FF';
    return `    color('${color}',${role}) = '${keys[i].replaceAll("'","''")}'`;
  });
  if (hasClear) colors.push(`    background color = '${keys.at(-1).replaceAll("'","''")}'`);
  const parts=[`/* UIL */\nvalue\n  ${title}_ct : color_table(\n`,colors.join(',\n'),
    `);\n  ${title}_icon : icon(color_table = ${title}_ct,\n`];
  // The native remap reuses the last alpha flag for every pixel.
  const clearRow=hasClear && data.at(-1)===0 ? keys.at(-1).repeat(width) : null;
  for (let y=0; y<height; y++) {
    let row=clearRow??'';
    if (clearRow===null) for (let i=y*width; i<(y+1)*width; i++) row+=keys[indices[i]];
    parts.push(`    "${row}"${y===height-1 ? ');' : ','}\n`);
  }
  return new Blob(parts,{type:'text/plain'});
}
