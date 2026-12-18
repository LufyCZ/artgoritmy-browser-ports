import {WxSilentImageError} from './common.mjs';

// wxWidgets 2.8.10 walks RIFF and LIST containers in physical stream
// order, then converts the first logical frame to a static wxImage.
export function decodeWxAni(bytes,decodeIcon) {
  if (bytes.length<12) return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u32=offset => view.getUint32(offset,true);
  const tag=offset => String.fromCharCode(...bytes.subarray(offset,offset+4));
  const isList=type => type==='RIFF' || type==='LIST';
  const even=size => size+size%2;
  if (tag(0)!=='RIFF') return null;

  let recognized=false;
  for (let at=0; at+4<=bytes.length;) {
    const type=tag(at);
    if (type==='anih') { recognized=true; break; }
    if (at+8>bytes.length) break;
    at+=isList(type) ? 12 : 8+even(u32(at+4));
  }
  if (!recognized) return null;

  const fail=() => { throw new WxSilentImageError('Invalid ANI image'); };
  let steps=0, firstIndex, declaredWidth, declaredHeight;
  const images=[];
  for (let at=0; at+4<=bytes.length;) {
    const type=tag(at);
    if (at+8>bytes.length) fail();
    const size=even(u32(at+4)), body=at+8;
    if (isList(type)) {
      at=body+4;
    } else if (type==='anih') {
      if (steps || size!==36 || body+36>bytes.length) fail();
      steps=u32(body+8);
      if (!steps) fail();
      declaredWidth=view.getInt32(body+12,true);
      declaredHeight=view.getInt32(body+16,true);
      at=body+36;
    } else if (type==='rate' || type==='seq ') {
      if (!steps || body+4*steps>bytes.length) fail();
      if (type==='seq ') {
        const index=view.getInt32(body,true);
        firstIndex=index===-1 ? undefined : index;
      }
      at=body+4*steps;
    } else if (type==='icon') {
      const cursor={};
      const image=decodeIcon(bytes.subarray(body),cursor);
      images.push(image);
      at=body+cursor.end;
    } else {
      if (body+size>bytes.length) fail();
      at=body+size;
    }
  }
  if (!steps || (declaredWidth===-1 && declaredHeight===-1)) fail();
  if (firstIndex===undefined && steps===images.length) firstIndex=0;
  const image=images[firstIndex];
  if (!image) fail();
  return image;
}
