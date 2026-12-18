function lzw(pixels) {
  const output = new Uint8Array(Math.ceil(pixels.length * 1.5) + 16);
  let length = 0;
  let dictionary, width, next, buffer = 0, pending = 0;
  const reset = () => { dictionary = new Map(); width = 9; next = 258; };
  function code(value) {
    buffer = (buffer << width) | value;
    pending += width;
    while (pending >= 8) {
      pending -= 8;
      output[length++] = (buffer >>> pending) & 255;
    }
  }
  reset();
  code(256);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const value = pixels[i], key = prefix * 256 + value;
    const match = dictionary.get(key);
    if (match !== undefined) { prefix = match; continue; }
    code(prefix);
    if (next === (1 << width) - 1 && width < 12) width++;
    // The Windows TIFF writer resets before code 4093 is allocated.
    if (next < 4093) dictionary.set(key, next++);
    else { code(256); reset(); }
    prefix = value;
  }
  code(prefix);
  if (next === (1 << width) - 1 && width < 12) width++;
  code(257);
  if (pending) output[length++] = (buffer << (8 - pending)) & 255;
  return output.subarray(0, length);
}

const tags = { ascii: 2, short: 3, long: 4, rational: 5 };

function fieldBytes(type, values) {
  const sizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };
  const out = new Uint8Array(values.length * sizes[type]), view = new DataView(out.buffer);
  for (let i = 0; i < values.length; i++) {
    if (sizes[type] === 1) out[i] = values[i];
    else if (type === tags.short) view.setUint16(2 * i, values[i], true);
    else if (type === tags.long) view.setUint32(4 * i, values[i], true);
    else {
      view.setUint32(8 * i, values[i][0], true);
      view.setUint32(8 * i + 4, values[i][1], true);
    }
  }
  return out;
}

export function encodeTiff(bitmap) {
  const { width, height, data, source } = bitmap;
  if (!source) return null;
  const { photo, depth, samples, indices } = source;
  const bilevel = depth === 1 && [0, 1, 3].includes(photo);
  const packed = depth === 4 && photo === 3;
  const indexed = packed || depth === 8 && [0, 1, 3].includes(photo);
  const wide = depth===16 && photo===2 && source.wideSamples;
  const rgb = (depth === 8 || wide) && photo === 2;
  const cmyk = photo===5 && depth===8 && source.cmykSamples?.length===width*height*4;
  if (!bilevel && !indexed && !rgb && !cmyk) return null;

  const bits = wide ? 16 : bilevel ? 1 : packed ? 4 : 8;
  const channels = cmyk ? 4 : rgb ? samples : 1, stride = Math.ceil(width * channels * bits / 8);
  // GDI+ writes a single strip, even for large inputs. The predictor resets at every row.
  const bytes = new Uint8Array(stride * height);
  const wideData=wide?new DataView(bytes.buffer):null;
  for (let y = 0; y < height; y++) {
    const row = y * stride, p = y * width;
    if(wide){
      for(let x=0;x<width*channels;x++)wideData.setUint16(row+2*x,source.wideSamples[p*channels+x],true);
    }else if (bilevel) {
      for (let x = 0; x < width; x++) bytes[row + (x >> 3)] |= (photo===3?indices[p+x]:data[(p + x) * 4] >> 7) << (7 - (x & 7));
      if ((width & 7) && photo!==3) bytes[row + stride - 1] |= (1 << (8 - (width & 7))) - 1;
    } else if (packed) {
      for(let x=0;x<width;x++)bytes[row+(x>>1)]|=indices[p+x]<<(x&1?0:4);
    } else {
      const previous = new Uint8Array(channels);
      for (let x = 0, o = row; x < width; x++) {
        for (let c = 0; c < channels; c++, o++) {
          const value = cmyk ? source.cmykSamples[(p+x)*4+c] : rgb ? data[(p + x) * 4 + c] : indices[p + x];
          bytes[o] = value - previous[c];
          previous[c] = value;
        }
      }
    }
  }
  const strip = lzw(bytes), stripEnd = 8 + strip.length;

  const fields = [];
  const add = (tag, type, ...values) => fields.push({ tag, type, values });
  const { ascii, short, long, rational } = tags;
  add(254, long, 0);
  add(256, long, width);
  add(257, long, height);
  add(258, short, ...new Array(channels).fill(bits));
  add(259, short, 5);
  add(262, short, bilevel ? 1 : indexed ? 3 : cmyk ? 5 : 2);
  if (source.description) fields.push({ tag: 270, type: ascii, values: source.description });
  add(273, long, 8);
  if (source.orientation !== undefined) add(274, short, source.orientation);
  add(277, short, channels);
  add(278, long, height);
  add(279, long, strip.length);
  const scale = source.unit === 3 ? 2.54 : 1;
  // GDI+ stores the converted DPI and scales it to thousandths in single precision.
  const resolution = value => [Math.round(Math.fround(Math.fround(value * scale) * 1000)), 1000];
  add(282, rational, resolution(source.dpi[0]));
  add(283, rational, resolution(source.dpi[1]));
  if (rgb||cmyk) add(284, short, 1);
  add(296, short, 2);
  add(317, short, bits===8?2:1);
  if (indexed) {
    const palette = photo === 3
      ? source.palette.map(sample => Math.floor(sample / 257) * 257)
      : Array.from({ length: 768 }, (_, i) => (photo === 0 ? 255 - (i & 255) : i & 255) * 257);
    add(320, short, ...palette);
  }
  if (channels === 4&&!cmyk) add(338, short, 2);
  if (source.fields?.length) {
    const written = new Set(fields.map(field=>field.tag));
    for (const field of source.fields) if (!written.has(field.tag)) {
      fields.push(field);
      written.add(field.tag);
    }
    fields.sort((a,b)=>a.tag-b.tag);
  }

  const ifdOffset = stripEnd + (stripEnd & 1);
  const ifdLength = 6 + 12 * fields.length;
  const dir = new Uint8Array(ifdLength), view = new DataView(dir.buffer);
  view.setUint16(0, fields.length, true);
  let extraOffset = ifdOffset + ifdLength;
  const extras = [];
  for (const [i, field] of fields.entries()) {
    const { tag, type, values } = field, pos = 2 + i * 12;
    view.setUint16(pos, tag, true);
    view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, values.length, true);
    const encoded = fieldBytes(type, values);
    if (encoded.length <= 4) dir.set(encoded, pos + 8);
    else {
      view.setUint32(pos + 8, extraOffset, true);
      extraOffset += encoded.length + (encoded.length & 1);
      extras.push(encoded);
      if (encoded.length & 1) extras.push(Uint8Array.of(0));
    }
  }
  const header = Uint8Array.of(73, 73, 42, 0, 0, 0, 0, 0);
  new DataView(header.buffer).setUint32(4, ifdOffset, true);
  return new Blob([header, strip, new Uint8Array(stripEnd & 1), dir, ...extras], { type: 'image/tiff' });
}
