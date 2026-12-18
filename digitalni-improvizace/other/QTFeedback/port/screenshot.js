import {deflate} from '../../../../_runtime/pako/deflate.mjs';
import {encodeJpegScaled} from '../../../../_runtime/ijg/JpegScaled.mjs';
import {encodeBmp,encodePnm,encodeQtTiff,encodeXbm} from '../../../../_runtime/qt-image-formats.mjs';

// Qt writes a 96-dpi baseline JFIF using IJG's scaled chroma transform.
export function encodeScreenshotJPEG(pixels,quality) {
  return new Blob([encodeJpegScaled(pixels,quality,{dpi:96})],{type:'image/jpeg'});
}

const pngSignature=Uint8Array.of(137,80,78,71,13,10,26,10);
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let bit=0;bit<8;bit++)n=n&1?0xedb88320^(n>>>1):n>>>1;
  return n;
});

function pngChunk(type,payload) {
  const bytes=new Uint8Array(12+payload.length),view=new DataView(bytes.buffer);
  view.setUint32(0,payload.length);
  for(let i=0;i<4;i++)bytes[4+i]=type.charCodeAt(i);
  bytes.set(payload,8);
  let crc=-1;
  for(let i=4;i<bytes.length-4;i++)crc=(crc>>>8)^crcTable[(crc^bytes[i])&255];
  view.setUint32(bytes.length-4,(crc^-1)>>>0);
  return bytes;
}

function paeth(left,above,upperLeft) {
  const p=left+above-upperLeft;
  const l=Math.abs(p-left),a=Math.abs(p-above),u=Math.abs(p-upperLeft);
  return l<=a&&l<=u?left:a<=u?above:upperLeft;
}

// Qt 4.7.1 saves the RGB32 framebuffer as RGB8. QPNGHandler maps quality 85
// to zlib level 1; libpng uses the smallest signed-byte sum, in filter order.
export function encodeScreenshotPNG({width,height,data}) {
  const stride=width*3,raw=new Uint8Array((stride+1)*height);
  const choices=Array.from({length:5},()=>new Uint8Array(stride));
  const scores=new Float64Array(5);
  for(let y=0;y<height;y++) {
    scores.fill(0);
    for(let x=0;x<width;x++)for(let c=0;c<3;c++) {
      const source=(y*width+x)*4+c,dest=x*3+c;
      const value=data[source],left=x?data[source-4]:0,above=y?data[source-width*4]:0;
      const upperLeft=x&&y?data[source-width*4-4]:0;
      choices[0][dest]=value;
      choices[1][dest]=value-left;
      choices[2][dest]=value-above;
      choices[3][dest]=value-((left+above)>>1);
      choices[4][dest]=value-paeth(left,above,upperLeft);
      for(let f=0;f<5;f++){
        const n=choices[f][dest];
        scores[f]+=Math.min(n,256-n);
      }
    }
    let best=0;
    for(let i=1;i<5;i++)if(scores[i]<scores[best])best=i;
    const offset=y*(stride+1);
    raw[offset]=best;
    raw.set(choices[best],offset+1);
  }
  const header=new Uint8Array(13),view=new DataView(header.buffer);
  view.setUint32(0,width);view.setUint32(4,height);header[8]=8;header[9]=2;
  const blocks=[pngSignature,pngChunk('IHDR',header),pngChunk('sBIT',[8,8,8]),
    pngChunk('pHYs',[0,0,14,196,0,0,14,196,1])];
  const compressed=deflate(raw,{level:1});
  // libpng advertises the smallest deflate window that can hold the filtered
  // image and updates the zlib header check bits when the window shrinks.
  if(raw.length<=16384){
    const windowBits=Math.max(8,Math.ceil(Math.log2(raw.length)));
    const method=8+((windowBits-8)<<4);
    const flags=compressed[1]&0xe0;
    compressed[0]=method;
    compressed[1]=flags+31-(((method<<8)+flags)%31);
  }
  for(let i=0;i<compressed.length;i+=8192)blocks.push(pngChunk('IDAT',compressed.subarray(i,i+8192)));
  blocks.push(pngChunk('IEND',[]));
  return new Blob(blocks,{type:'image/png'});
}

// QImage writes framebuffer RGB as XPM without quantizing the palette.
const alphabet = '.#abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function makeSymbol(index, width) {
  // Qt swaps two prefixes in tables wider than one character.
  const scale = 64 ** Math.max(0, width - 2);
  if (width > 1) {
    const prefix = Math.floor(index / scale), suffix = index % scale;
    const swapped = 44 * 64 + 21;
    if (prefix === 0 || prefix === swapped) index = (prefix === 0 ? swapped : 0) * scale + suffix;
  }
  let symbol = '';
  for (let digit = 0; digit < width; digit++) {
    symbol = alphabet[index % 64] + symbol;
    index = Math.floor(index / 64);
  }
  return symbol;
}

export function encodeXPM(image) {
  const colors = new Map(), pixels = new Uint32Array(image.width * image.height);
  for (let index = 0; index < pixels.length; index++) {
    const i = index * 4;
    const rgb = (image.data[i] << 16) | (image.data[i + 1] << 8) | image.data[i + 2];
    let color = colors.get(rgb);
    if (color === undefined) {
      color = colors.size;
      colors.set(rgb, color);
    }
    pixels[index] = color;
  }
  let width = 1;
  while (64 ** width < colors.size) width++;
  const symbols = Array.from({length: colors.size}, (_, index) => makeSymbol(index, width));
  // QImage::save does not supply the XPM handler's optional Name, even
  // when the QFile has a filename. Its static array therefore uses "dummy".
  const lines = [`/* XPM */\nstatic char *dummy[]={\n"${image.width} ${image.height} ${colors.size} ${width}"`];
  // Assign symbols in pixel order, but serialize the palette in ascending RGB.
  for (const [rgb, index] of [...colors].sort((a, b) => a[0] - b[0])) {
    lines.push(`"${symbols[index]} c #${rgb.toString(16).padStart(6, '0')}"`);
  }
  for (let y = 0; y < image.height; y++) {
    const row = [];
    for (let x = 0; x < image.width; x++) row.push(symbols[pixels[y * image.width + x]]);
    lines.push(`"${row.join('')}"`);
  }
  return lines.join(',\n') + '};\n';
}

export function screenshotBlob(image,extension,quality) {
  const {data,width,height}=image;
  if(extension==='.png')return encodeScreenshotPNG(image);
  if(extension==='.jpg'||extension==='.jpeg')return encodeScreenshotJPEG(image,quality);
  if(extension==='.xpm')return new Blob([encodeXPM(image)],{type:'image/x-xpixmap'});
  if(extension==='.bmp')return new Blob([encodeBmp(data,width,height)],{type:'image/bmp'});
  if(extension==='.xbm')return new Blob([encodeXbm(data,width,height)],{type:'image/x-xbitmap'});
  if(extension==='.tif'||extension==='.tiff')return new Blob([encodeQtTiff(data,width,height)],{type:'image/tiff'});
  if(['.ppm','.pgm','.pbm'].includes(extension)){
    const kind={'.ppm':'pixmap','.pgm':'graymap','.pbm':'bitmap'}[extension];
    return new Blob([encodePnm(data,width,height,extension.slice(1))],{type:'image/x-portable-'+kind});
  }
  // The Qt GIF plugin opens the output file but has no write handler.
  if(extension==='.gif')return new Blob([],{type:'image/gif'});
  return null;
}
