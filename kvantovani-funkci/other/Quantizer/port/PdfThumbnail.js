import {resizeMitchellQ16} from './RasterResample.js';

const epsilon = 1e-15;
const byte = quantum => Math.min(255, Math.max(0, Math.floor(quantum/257 + 0.5)));
const f = Math.fround;

function sample(pixels, sw, sh, width, height) {
  const output = new Uint8Array(width*height*4);
  const xs = Array.from({length:width}, (_,x) => Math.trunc((x+(0.5-epsilon))*sw/width)*4);
  for (let y = 0, to = 0; y < height; y++) {
    const row = Math.trunc((y+(0.5-epsilon))*sh/height)*sw*4;
    for (const x of xs) {
      const at = row+x;
      output[to++] = pixels[at];
      output[to++] = pixels[at+1];
      output[to++] = pixels[at+2];
      output[to++] = pixels[at+3];
    }
  }
  return output;
}

export function pdfThumbnail(pixels, sw, sh) {
  const factor = Math.min(106/sw,106/sh,1);
  const width = Math.max(1, Math.floor(sw*factor + 0.5));
  const height = Math.max(1, Math.floor(sh*factor + 0.5));
  if (width/sw * (height/sh) <= 0.1 && width*5 >= 128 && height*5 >= 128) {
    pixels = sample(pixels, sw, sh, width*5, height*5);
    sw = width*5;
    sh = height*5;
  }
  const thumb = resizeMitchellQ16(pixels,sw,sh,width,height);
  let gray = true;
  for (let i = 0; i < thumb.length; i += 4) {
    if (Math.abs(thumb[i]-thumb[i+1]) >= epsilon ||
        Math.abs(thumb[i]-thumb[i+2]) >= epsilon) {
      gray = false;
      break;
    }
  }
  const color = new Uint8Array(width*height*(gray ? 1 : 3));
  for (let i = 0, out = 0; i < thumb.length; i += 4) {
    if (gray) {
      const rg = f(f(f(0.212656)*thumb[i]) + f(f(0.715158)*thumb[i+1]));
      color[out++] = byte(f(rg + f(f(0.072186)*thumb[i+2])));
    } else {
      color[out++] = byte(thumb[i]);
      color[out++] = byte(thumb[i+1]);
      color[out++] = byte(thumb[i+2]);
    }
  }
  return {width,height,color};
}
