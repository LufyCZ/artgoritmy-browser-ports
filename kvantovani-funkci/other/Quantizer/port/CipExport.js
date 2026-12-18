// ImageMagick 7.0.6-7's Cisco IP Phone image container.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {grayLumaQ16} from './Netpbm.js';

const hex=Array.from({length:256},(_,byte)=>byte.toString(16).padStart(2,'0'));

export function encodeCip(data,width,height,filename) {
  const basename=filename.split(/[\\/]/).at(-1);
  const dot=basename.lastIndexOf('.');
  const title=dot<0 ? basename : basename.slice(0,dot);
  const parts=[
    `<CiscoIPPhoneImage>\n<Title>${title}</Title>\n<LocationX>0</LocationX>\n<LocationY>0</LocationY>\n`,
    `<Width>${width+(width%2)}</Width>\n<Height>${height}</Height>\n<Depth>2</Depth>\n<Data>`,
  ];
  const sample=i=>Math.trunc(3*grayLumaQ16(data,4*i)/65535)&3;
  for (let y=0; y<height; y++) {
    let line='', from=y*width;
    for (let x=0; x+3<width; x+=4,from++) {
      // The delegate advances only one sample per four packed pixels.
      line+=hex[sample(from)|sample(from+1)<<2|sample(from+2)<<4|sample(from+3)<<6];
    }
    if (width%4) {
      let tail=sample(from)<<6;
      if (width%4>=2) tail|=sample(from+1)<<4;
      if (width%4===3) tail|=sample(from+1)<<2;
      // The partial byte has different bit order and is promoted to a
      // 32-bit integer before the native hex formatter writes ~tail.
      line+='ffffff'+hex[255^tail];
    }
    parts.push(line);
  }
  parts.push('</Data>\n</CiscoIPPhoneImage>\n');
  return new Blob(parts,{type:'application/xml'});
}
