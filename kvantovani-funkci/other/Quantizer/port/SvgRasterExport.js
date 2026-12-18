// Raster SVG fallback from ImageMagick 7.0.6-7 without AutoTrace.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {Deflate,constants} from '../../../../_runtime/pako/deflate.mjs';
import {encodePng} from './PNG.js';

export async function encodeSvgRaster(data,width,height,format) {
  const size=`${width} ${height}`;
  const parts=[
    '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n',
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n',
    '<svg version="1.1" id="Layer_1" xmlns="http://www.w3.org/2000/svg" ',
    'xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px" ',
    `width="${width}px" height="${height}px" viewBox="0 0 ${size}" enable-background="new 0 0 ${size}" xml:space="preserve">`,
    `  <image id="image0" width="${width}" height="${height}" x="0" y="0"\n    xlink:href="data:image/png;base64,`,
  ];
  const png=new Uint8Array(await encodePng(data,width,height).arrayBuffer());
  const span=57*256; // Multiple of 57 input bytes, or 76 output characters.
  for (let i=0; i<png.length; i+=span) {
    if (i) parts.push('\n');
    const base64=btoa(String.fromCharCode(...png.subarray(i,i+span)));
    parts.push(base64.match(/.{1,76}/g).join('\n'));
  }
  parts.push('" />\n</svg>\n');
  if (format==='svgz') {
    // ImageMagick sync-flushes the stream before gzclose finalizes it.
    const stream=new Deflate({gzip:true});
    stream.push(new TextEncoder().encode(parts.join('')),constants.Z_SYNC_FLUSH);
    stream.push(new Uint8Array(),true);
    if (stream.err) throw new Error(stream.msg || 'Unable to compress SVG.');
    const bytes=stream.result;
    bytes[9]=10; // Original Windows zlib's gzip OS byte.
    return new Blob([bytes],{type:'image/svg+xml'});
  }
  return new Blob(parts,{type:'image/svg+xml'});
}
