import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { writeTextCollagePNG } from './PngWriter.js';

export function writeTextCollageJPEG(image) {
 const bytes = encodeJpeg(image, 100);
 // Java's ImageIO writer sets the default JFIF version to 1.02, whereas
 // the shared baseline encoder defaults to 1.01. The rest of APP0 agrees.
 bytes[12] = 2;
 return bytes;
}

function encodeImage(image, format) {
 const png = format === 0;
 return {bytes:png ? writeTextCollagePNG(image) : writeTextCollageJPEG(image), type:png ? 'image/png' : 'image/jpeg'};
}

export function imageBlob(image, format) {
 const {bytes,type} = encodeImage(image,format);
 return new Blob([bytes],{type});
}

export function imageDataURL(image, format, previous) {
 const {bytes,type} = encodeImage(image,format);
 const chunks = [];
 for (let at = 0; at < bytes.length; at += 0x8000)
  chunks.push(String.fromCharCode(...bytes.subarray(at, at + 0x8000)));
 if (format !== 0 && previous && previous.length > bytes.length * 4 / 3) {
  const contents = atob(previous.slice(previous.indexOf(',') + 1));
  if (contents.length > bytes.length) chunks.push(contents.slice(bytes.length));
 }
 return 'data:' + type + ';base64,' + btoa(chunks.join(''));
}
