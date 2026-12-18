// Quantizer gives the shipped Photoshop writer a single, straight RGBA
// framebuffer. It writes one layer and a separate, identical composite.
// The layout follows ImageMagick 7.0.6-7. See ImageMagick-LICENSE.txt.
export function encodePsd(rgba, width, height, large = false) {
  let gray = true;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i] !== rgba[i+1] || rgba[i] !== rgba[i+2]) {
      gray = false;
      break;
    }
  }
  const component = gray ? [0,3] : [0,1,2,3];
  const planeBytes = 2*width*height;
  const sizeBytes = large ? 8 : 4;
  const recordBytes = 48 + component.length*(2+sizeBytes);
  const layerBytes = recordBytes + component.length*(2+planeBytes);
  const header = new Uint8Array(62 + 2*sizeBytes + recordBytes);
  const view = new DataView(header.buffer);
  let at = 0;
  const str = text => { for (const char of text) header[at++] = char.charCodeAt(0); };
  const u16 = value => { view.setUint16(at,value); at+=2; };
  const u32 = value => { view.setUint32(at,value); at+=4; };
  function size(value) {
    if (large) u32(Math.floor(value/0x100000000));
    u32(value);
  }
  str('8BPS');
  u16(large ? 2 : 1);
  at += 6;
  u16(component.length);
  u32(height);
  u32(width);
  u16(16);
  u16(gray ? 1 : 3);
  u32(0); // No indexed color data.
  u32(28);
  str('8BIM');
  u16(0x03ed);
  u16(0); // No resource name.
  u32(16);
  for (let axis = 0; axis < 2; axis++) {
    u32(1); // The original's unspecified resolution rounds to 0x00000001.
    u16(1);
    u16(1);
  }

  // The archived PSB writer declares four more bytes than it physically
  // writes in the outer layer/mask block. Preserve that file layout.
  size(layerBytes + (large ? 16 : 8));
  size(layerBytes);
  u16(0xffff); // A negative layer count marks merged image transparency.
  u32(0);
  u32(0);
  u32(height);
  u32(width);
  u16(component.length);
  component.forEach((channel,index) => {
    u16(channel === 3 ? 0xffff : index);
    size(2+planeBytes);
  });
  str('8BIMnorm');
  header.set([255,0,1,0],at);
  at += 4;
  u32(12);
  u32(0); // Layer mask data.
  u32(0); // Layer blending ranges.
  header[at++] = 2;
  str('L1');
  at++; // Pad the Pascal name to four bytes.

  const planes = component.map(channel => {
    const bytes = new Uint8Array(planeBytes);
    for (let src = channel, out = 0; out < planeBytes; src += 4) {
      const sample = rgba[src];
      bytes[out++] = sample;
      bytes[out++] = sample;
    }
    return bytes;
  });
  const raw = new Uint8Array(2);
  const noGlobalMask = new Uint8Array(4);
  return new Blob([header,...planes.flatMap(plane => [raw,plane]),noGlobalMask,raw,...planes], {
    type:'image/vnd.adobe.photoshop',
  });
}
