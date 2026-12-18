import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';

// Processing PImage.saveTIFF: its 768-byte big-endian header, followed by RGB.
export function tiff(pixels, width, height) {
  const out = new Uint8Array(768 + width * height * 3);
  const entries = {0:77,1:77,3:42,7:8,9:9,11:254,13:4,17:1,22:1,25:3,29:1,34:1,35:1,37:3,41:1,46:1,47:2,49:3,53:3,57:122,58:1,59:6,61:3,65:1,67:2,70:1,71:17,73:4,77:1,80:3,82:1,83:21,85:3,89:1,91:3,94:1,95:22,97:3,101:1,106:1,107:23,109:4,113:1,123:8,125:8,127:8};
  for (const [k, v] of Object.entries(entries)) out[k] = v;
  const view = new DataView(out.buffer);
  view.setUint16(30, width); view.setUint16(42, height); view.setUint16(102, height);
  view.setUint32(114, width * height * 3);
  for (let i = 0, j = 768; i < pixels.length; i += 4) {
    out[j++] = pixels[i]; out[j++] = pixels[i + 1]; out[j++] = pixels[i + 2];
  }
  return out;
}
export function bmp(pixels, width, height) {
  const row = (width * 3 + 3) & ~3;
  const out = new Uint8Array(54 + row * height), d = new DataView(out.buffer);
  out.set([66, 77]); d.setUint32(2, out.length, true); d.setUint32(10, 54, true);
  d.setUint32(14, 40, true); d.setInt32(18, width, true); d.setInt32(22, height, true);
  d.setUint16(26, 1, true); d.setUint16(28, 24, true); d.setUint32(34, row * height, true);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, j = 54 + (height - 1 - y) * row + x * 3;
    out[j] = pixels[i + 2]; out[j + 1] = pixels[i + 1]; out[j + 2] = pixels[i];
  }
  return out;
}
// ImageIO's PaletteBuilder: reverse pixel traversal and its original octree reduction quirk.
export function indexed(pixels) {
  const reduceList = new Array(9).fill(null);
  let size = 0;
  const branch = (c, level) => ((c[0] >> (8 - level) & 1) << 2) | ((c[1] >> (8 - level) & 1) << 1) | (c[2] >> (8 - level) & 1);
  const insert = (node, c, level) => {
    if (!node) {
      node = { leaf: level > 8, level, children: new Array(8).fill(null), count: 0, sum: [0, 0, 0], childCount: 0, next: null };
      if (node.leaf) size++;
    }
    node.count++;
    for (let i = 0; i < 3; i++) node.sum[i] += c[i];
    if (!node.leaf) {
      const b = branch(c, level);
      if (!node.children[b]) {
        if (++node.childCount === 2) { node.next = reduceList[level]; reduceList[level] = node; }
      }
      node.children[b] = insert(node.children[b], c, level + 1);
    }
    return node;
  };
  const leaves = n => n.leaf ? 1 : n.children.reduce((a, c) => a + (c ? leaves(c) : 0), 0);
  let root = null;
  for (let i = pixels.length - 4; i >= 0; i -= 4) {
    root = insert(root, pixels.subarray(i, i + 3), 0);
    if (size > 256) {
      let level = 8;
      while (!reduceList[level]) level--;
      let node = reduceList[level], p = node, min = p.count;
      while (p.next) {
        if (min > p.next.count) { node = p; min = p.count; }
        p = p.next;
      }
      if (node === reduceList[level]) reduceList[level] = node.next;
      else { p = node.next; node.next = p.next; node = p; }
      if (!node.leaf) { size -= leaves(node) - 1; node.leaf = true; node.children.fill(null); node.childCount = 0; }
    }
  }
  const palette = [];
  const collect = n => {
    if (n.leaf) { n.index = palette.length; palette.push(n.sum.map(c => Math.trunc(c / n.count))); }
    else for (const child of n.children) if (child) collect(child);
  };
  collect(root);
  const indices = new Uint8Array(pixels.length / 4);
  for (let i = 0; i < indices.length; i++) {
    let n = root;
    const c = pixels.subarray(i * 4, i * 4 + 3);
    while (!n.leaf) n = n.children[branch(c, n.level)];
    indices[i] = n.index;
  }
  return { palette, indices };
}
export function jpeg(data, width, height) {
  const bytes = encodeJpeg({ data, width, height }, 75);
  bytes[12] = 2; // The OpenJDK writer differs from the IJG defaults in JFIF minor version.
  return bytes;
}

export function gif(pixels, width, height) {
  const { palette, indices } = indexed(pixels);
  const colorBits = Math.max(1, Math.ceil(Math.log2(palette.length)));
  const output = [...new TextEncoder().encode('GIF89a'), width & 255, width >> 8,
    height & 255, height >> 8, 0xf0 | (colorBits - 1), 0, 0];
  for (let i = 0; i < (1 << colorBits); i++) output.push(...(palette[i] ?? palette[0]));
  // The byte-indexed conversion has 8-bit samples even when its color table
  // is smaller. ImageIO enables interlace and stores the table size here too.
  output.push(44, 0, 0, 0, 0, width & 255, width >> 8, height & 255, height >> 8,
    0x40 | (colorBits - 1), 8);
  const data = [];
  let bits = 0, pending = 0, codeWidth = 9, next = 258, prefix = -1;
  const dictionary = new Map();
  const write = code => {
    pending |= code << bits;
    bits += codeWidth;
    while (bits >= 8) { data.push(pending & 255); pending >>>= 8; bits -= 8; }
  };
  write(256);
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) {
    for (let y = start; y < height; y += step) for (let x = 0; x < width; x++) {
      const sample = indices[y * width + x];
      if (prefix < 0) { prefix = sample; continue; }
      const key = (prefix << 8) | sample;
      const code = dictionary.get(key);
      if (code !== undefined) { prefix = code; continue; }
      write(prefix);
      if (next === 4096) {
        write(256);
        dictionary.clear(); next = 258; codeWidth = 9;
      } else {
        dictionary.set(key, next);
        if (next++ === (1 << codeWidth)) codeWidth++;
      }
      prefix = sample;
    }
  }
  write(prefix);
  write(257);
  if (bits) data.push(pending & 255);
  for (let i = 0; i < data.length; i += 255) {
    const block = data.slice(i, i + 255);
    output.push(block.length, ...block);
  }
  output.push(0, 59);
  return new Uint8Array(output);
}
export function download(data, name, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
