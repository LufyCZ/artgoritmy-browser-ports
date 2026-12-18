import {bitmap} from './common.mjs';

export const wxTiffURL=new URL('./3rdparty/wx-libtiff/wx-libtiff.wasm',import.meta.url);
let module;

export async function initializeWxTiff(binary) {
  module ??= (async () => {
    if (binary) return WebAssembly.compile(binary);
    const response=await fetch(wxTiffURL);
    if (!response.ok) throw new Error('TIFF reader unavailable.');
    return WebAssembly.compile(await response.arrayBuffer());
  })().catch(error => {
    module=undefined;
    throw error;
  });
  return module;
}

export async function decodeWxTiff(bytes) {
  // The wx sniffer checks only the TIFF byte-order word, even if an
  // incompatible TIFF revision or invalid image directory follows it.
  if (!((bytes[0]===73 && bytes[1]===73) || (bytes[0]===77 && bytes[1]===77))) return null;
  const wasm=await initializeWxTiff();
  const denied=() => 8; // WASI EBADF. The bridge only accesses in-memory bytes.
  const {exports: codec}=await WebAssembly.instantiate(wasm,{
    wasi_snapshot_preview1:{fd_close:denied,fd_fdstat_get:denied,fd_seek:denied,fd_write:denied},
  });
  codec._initialize();
  try {
    const source=codec.malloc(bytes.length);
    if (!source) throw new Error("TIFF: Couldn't allocate memory.");
    new Uint8Array(codec.memory.buffer,source,bytes.length).set(bytes);
    const result=codec.decode_tiff(source,bytes.length);
    if (!result) {
      const start=codec.tiff_diagnostic();
      const message=new Uint8Array(codec.memory.buffer,start,4096);
      const details=new TextDecoder().decode(message.subarray(0,message.indexOf(0)));
      const headline=['TIFF: Error reading image.','TIFF: Error loading image.',
        'Invalid TIFF image index.',"TIFF: Couldn't allocate memory."][codec.tiff_failure_kind()];
      const error=new Error(headline);
      if (details) error.details=details+'\n'+headline;
      throw error;
    }
    const w=codec.tiff_width(),h=codec.tiff_height();
    const pixels=new Uint8Array(w*h*3), alpha=codec.tiff_has_alpha() ? new Uint8Array(w*h) : undefined;
    const rgba=new Uint8Array(codec.memory.buffer,result,w*h*4);
    // TIFFReadRGBAImage provides bottom-up ABGR words (RGBA bytes).
    // wxImage receives those values as-is, so wxDIB premultiplies them
    // again when the TIFF reader already associated the alpha.
    for (let y=0,dst=0; y<h; y++) {
      let src=(h-1-y)*w*4;
      for (let x=0; x<w; x++,src+=4,dst++) {
        pixels[dst*3]=rgba[src];
        pixels[dst*3+1]=rgba[src+1];
        pixels[dst*3+2]=rgba[src+2];
        if (alpha) alpha[dst]=rgba[src+3];
      }
    }
    return bitmap(w,h,pixels,alpha);
  } catch (error) {
    if (error instanceof WebAssembly.RuntimeError) throw new Error('TIFF: Error reading image.');
    throw error;
  }
}
