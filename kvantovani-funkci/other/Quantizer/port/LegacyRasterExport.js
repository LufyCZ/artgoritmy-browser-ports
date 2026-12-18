import {grayQuantum16} from './Netpbm.js';
import {resizeMitchellQ16} from './RasterResample.js';
import {quantizePalette} from './ImageMagickPalette.js';

// The MAP coder writes only a palette and index plane. Quantizer's native
// delegate assigns colors without dithering, but uses alpha during palette
// construction and nearest-color selection, then drops it on output.
export function encodeMap(data,width,height) {
  const q16 = Float32Array.from(data,value=>value*257);
  const {palette,indices} = quantizePalette(q16,width,height,{ditherWhenReduced:false});
  const rgb = new Uint8Array(palette.length*3);
  for (let i=0; i<palette.length; i++) {
    for (let c=0; c<3; c++) rgb[3*i+c]=Math.min(255,Math.max(0,Math.round(palette[i][c]/257)));
  }
  return new Blob([rgb,indices],{type:'application/octet-stream'});
}

// ImageMagick 7.0.6-7 HRZ has no header and always resizes to 256×240.
// The RGBA cache selects Mitchell and carries alpha through both passes.
// ScaleQuantumToChar rounds only after dividing the resized channel by four.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
export function encodeHrz(data, width, height) {
  const columns = 256, rows = 240;
  const resized = resizeMitchellQ16(data,width,height,columns,rows);
  const pixels = new Uint8Array(columns*rows*3);
  for (let src=0,dst=0; src<resized.length; src+=4) {
    for (let channel=0; channel<3; channel++) {
      pixels[dst++] = Math.min(255,Math.max(0,Math.round(resized[src+channel]/1028)));
    }
  }
  return new Blob([pixels],{type:'application/octet-stream'});
}

// These writers store top-down rows and keep straight RGB, including at alpha zero.
export function encodePackedRaster(data, width, height, format) {
  if (format === 'mtv') {
    const pixels = new Uint8Array(width * height * 3);
    for (let src = 0, dst = 0; src < data.length; src += 4) {
      pixels[dst++] = data[src];
      pixels[dst++] = data[src + 1];
      pixels[dst++] = data[src + 2];
    }
    return new Blob([`${width} ${height}\n`, pixels], {type:'application/octet-stream'});
  }
  const aai = format === 'aai';
  const header = new DataView(new ArrayBuffer(8));
  header.setUint32(0, width, aai);
  header.setUint32(4, height, aai);
  const pixels = new Uint8Array(data.length);
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = data[i + 3];
    if (aai) {
      pixels[i] = data[i + 2];
      pixels[i + 1] = data[i + 1];
      pixels[i + 2] = data[i];
      pixels[i + 3] = Math.min(alpha, 254); // AAI decodes 254 as fully opaque.
    } else {
      pixels[i] = alpha;
      pixels[i + 1] = data[i];
      pixels[i + 2] = data[i + 1];
      pixels[i + 3] = data[i + 2];
    }
  }
  return new Blob([header.buffer, pixels], {type:'application/octet-stream'});
}

// VIFF's historical header calls the width "rows" and the height "columns".
// Quantizer always passes direct-class RGBA, so even gray files have four bands.
export function encodeViff(data, width, height) {
  const header = new Uint8Array(1024);
  header.set([0xab, 1, 1, 3, 2]);
  const fields = new DataView(header.buffer);
  fields.setUint32(520, width);
  fields.setUint32(524, height);
  fields.setInt32(532, -1); // No X offset.
  fields.setInt32(536, -1); // No Y offset.
  fields.setFloat32(540, 1);
  fields.setFloat32(544, 1);
  fields.setUint32(548, 1); // Implicit pixel locations.
  fields.setUint32(556, 1); // One frame.
  fields.setUint32(560, 4); // RGBA bands.
  fields.setUint32(564, 1); // One byte per sample.
  fields.setUint32(592, 1); // No colormap.
  fields.setUint32(600, 15); // Generic RGB.
  const count = width * height;
  const pixels = new Uint8Array(count * 4);
  for (let channel = 0; channel < 4; channel++) {
    for (let pixel = 0; pixel < count; pixel++)
      pixels[channel * count + pixel] = data[pixel * 4 + channel];
  }
  return new Blob([header,pixels], {type:'application/octet-stream'});
}

// The shipped VIPS writer uses unsigned 16-bit big-endian samples. The image
// is already sRGB, and every framebuffer byte expands to a repeated byte pair.
export function encodeVips(data, width, height) {
  let gray = true;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== data[i + 1] || data[i] !== data[i + 2]) {
      gray = false;
      break;
    }
  }
  const channels = gray ? [0, 3] : [0, 1, 2, 3];
  const header = new DataView(new ArrayBuffer(64));
  header.setUint32(0, 0x08f2a6b6);
  header.setUint32(4, width);
  header.setUint32(8, height);
  header.setUint32(12, channels.length);
  header.setUint32(20, 2); // Unsigned short.
  header.setUint32(28, gray ? 26 : 22); // GREY16 or sRGB interpretation.
  const pixels = new Uint8Array(width * height * channels.length * 2);
  let out = 0;
  for (let i = 0; i < data.length; i += 4) {
    for (const channel of channels) {
      pixels[out++] = data[i + channel];
      pixels[out++] = data[i + channel];
    }
  }
  return new Blob([header.buffer,pixels], {type:'application/octet-stream'});
}

// The bundled Sun writer stores top-down ARGB, even when every pixel is opaque.
export function encodeSunRaster(data, width, height) {
  const header = new Uint8Array(32);
  const fields = new DataView(header.buffer);
  fields.setUint32(0, 0x59a66a95);
  fields.setUint32(4, width);
  fields.setUint32(8, height);
  fields.setUint32(12, 32);
  fields.setUint32(16, width * height * 4);
  fields.setUint32(20, 3); // RT_FORMAT_RGB

  const pixels = new Uint8Array(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = data[i + 3];
    pixels[i + 1] = data[i];
    pixels[i + 2] = data[i + 1];
    pixels[i + 3] = data[i + 2];
  }
  return new Blob([header, pixels], {type:'image/x-sun-raster'});
}

// ImageMagick uses its 16-bit quantum depth for SGI. Each framebuffer byte
// expands to a word with the same high and low byte. Rows run from the bottom
// up within each plane, and the original always emits all four planes.
export function encodeSgi(data, width, height) {
  const header = new Uint8Array(512);
  const fields = new DataView(header.buffer);
  fields.setUint16(0, 474);
  header[3] = 2; // Two bytes per channel and no RLE.
  fields.setUint16(4, 3);
  fields.setUint16(6, width);
  fields.setUint16(8, height);
  fields.setUint16(10, 4);
  fields.setUint32(16, 65535);

  const planes = [];
  for (let channel = 0; channel < 4; channel++) {
    const plane = new Uint8Array(width * height * 2);
    let at = 0;
    for (let y = height - 1; y >= 0; y--) {
      const row = y * width * 4;
      for (let x = 0; x < width; x++) {
        const sample = data[row + x * 4 + channel];
        plane[at++] = sample;
        plane[at++] = sample;
      }
    }
    planes.push(plane);
  }
  return new Blob([header, ...planes], {type:'image/x-sgi'});
}

// Quantizer's bundled raw delegates use interleaved little-endian Q16.
// RGBO and the standalone O plane write zero opacity even for partial
// alpha, while the BGRO alias omits the fourth sample entirely.
const rawChannels = new Map([
  ['rgb', [0, 1, 2]],
  ['rgba', [0, 1, 2, 3]],
  ['rgbo', [0, 1, 2, -1]],
  ['bgr', [2, 1, 0]],
  ['bgra', [2, 1, 0, 3]],
  ['bgro', [2, 1, 0]],
  ['r', [0]],
  ['g', [1]],
  ['b', [2]],
  ['a', [3]],
  ['o', [-1]],
]);

export function encodeRawRaster(data, extension) {
  const channels = rawChannels.get(extension);
  if (!channels && extension !== 'gray') return null;
  const pixels = new Uint8Array(data.length / 2 * (channels?.length ?? 1));
  let out = 0;
  if (channels) {
    for (let i = 0; i < data.length; i += 4) {
      for (const channel of channels) {
        const sample = channel < 0 ? 0 : data[i + channel];
        pixels[out++] = sample;
        pixels[out++] = sample;
      }
    }
  } else {
    for (let i = 0; i < data.length; i += 4) {
      const sample = grayQuantum16(data, i);
      pixels[out++] = sample & 255;
      pixels[out++] = sample >> 8;
    }
  }
  return new Blob([pixels], {type:'application/octet-stream'});
}

export function encodeRawCmyk(data,width,height,alpha=false) {
  const bytes=new Uint8Array(width*height*(alpha ? 10 : 8));
  const view=new DataView(bytes.buffer);
  const unit=1/65535;
  const toWord=x=>Math.min(65535,Math.max(0,Math.floor(Math.fround(x*65535)+0.5)));
  for (let i=0,p=0;i<data.length;i+=4) {
    // The delegate changes the cache colorspace before reading the RGB
    // values, so it uses the byte channels directly, with no gamma decode.
    const c=1-unit*(data[i]*257), m=1-unit*(data[i+1]*257), y=1-unit*(data[i+2]*257);
    const k=Math.min(c,m,y), scale=1-k;
    view.setUint16(p,scale ? toWord((c-k)/scale) : 0,true);
    view.setUint16(p+2,scale ? toWord((m-k)/scale) : 0,true);
    view.setUint16(p+4,scale ? toWord((y-k)/scale) : 0,true);
    view.setUint16(p+6,toWord(k),true);
    p+=8;
    if (alpha) {
      view.setUint16(p,data[i+3]*257,true);
      p+=2;
    }
  }
  return new Blob([bytes],{type:'application/octet-stream'});
}
