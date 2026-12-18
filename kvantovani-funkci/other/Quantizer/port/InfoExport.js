// Fixed fields from the archived ImageMagick INFO writer for a new RGBA render.
export function encodeInfo(width,height,elapsedMs) {
  const ms=Math.max(0,Math.floor(elapsedMs));
  const pad=(value,digits)=>String(value).padStart(digits,'0');
  // Quantizer has no input filename for an in-memory render. Browsers also
  // have no per-process user CPU-time counter.
  const elapsed=Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60,2)+'.'+pad(ms%1000,3);
  return new Blob([` INFO ${width}x${height} 16-bit sRGB 0.000u ${elapsed}\r\n`],{type:'text/plain'});
}
