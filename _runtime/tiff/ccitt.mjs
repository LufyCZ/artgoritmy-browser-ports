// TIFF's CCITT RLE, Group 3 (1D/2D) and Group 4 decoder. Color zero is the first run.
import { white, black } from './ccitt-tables.mjs';
export function decodeFax(input, width, height, compression, options = 0) {
  let position = 0;
  const bit = () => {
    if (position >= input.length * 8) throw new Error('Parameter is not valid.');
    return (input[position >> 3] >> (7 - (position++ & 7))) & 1;
  };
  function run(color) {
    let length = 0, value;
    do {
      let code = ''; value = undefined;
      while (code.length < 13 && value === undefined) {
        code += bit(); value = (color ? black : white)[code];
        if (code == '000000001111' && !length) return -1;
      }
      if (value === undefined) throw new Error('Parameter is not valid.');
      length += value;
    } while (value >= 64);
    return length;
  }
  const stride = Math.ceil(width / 8), output = new Uint8Array(stride * height);
  let reference = new Uint8Array(width);
  for (let y = 0; y < height; y++) {
    const line = new Uint8Array(width);
    let oneDimensional = compression == 2 || compression == 32771;
    if (compression == 3) {
      let zeros = 0;
      while (true) { if (!bit()) zeros++; else { if (zeros >= 11) break; zeros = 0; } }
      oneDimensional = !(options & 1) || Boolean(bit());
    }
    let a0 = 0, color = 0, initial = true, steps = 0;
    const fill = (end, value) => {
      if (!Number.isInteger(end) || end < a0 || end > width) throw new Error('Parameter is not valid.');
      line.fill(value, a0, end); a0 = end;
    };
    // ITU T.4/T.6 uncompressed extension: five zeroes are escaped; an exit carries the next run color.
    const uncompressed = () => {
      while (true) {
        let zeros = 0;
        while (!bit()) { if (++zeros > 10) throw new Error('Parameter is not valid.'); }
        if (zeros >= 6) { fill(a0 + zeros - 6,0); color = bit(); return; }
        fill(a0 + zeros,0);
        if (zeros < 5) fill(a0 + 1,1);
      }
    };
    if (oneDimensional) {
      while (a0 < width) {
        if (++steps > width * 2 + 20) throw new Error('Parameter is not valid.');
        const n = run(color);
        if (n == -1) uncompressed();
        else { fill(a0 + n, color); color ^= 1; }
      }
    } else {
      const changes = [];
      let previous = 0;
      for (let x = 0; x < width; x++) if (reference[x] != previous) { changes.push({x,color:reference[x]}); previous = reference[x]; }
      changes.push({x:width,color:previous ^ 1},{x:width,color:previous});
      const modes = {'1':0,'011':1,'010':-1,'000011':2,'000010':-2,'0000011':3,'0000010':-3,'0001':'pass','001':'horizontal','0000001':'extension'};
      while (a0 < width) {
        if (++steps > width * 2 + 20) throw new Error('Parameter is not valid.');
        let code = '', mode;
        while (code.length < 7 && mode === undefined) { code += bit(); mode = modes[code]; }
        if (mode === undefined) throw new Error('Parameter is not valid.');
        const index = changes.findIndex(change => (change.x > a0 || initial && change.x == a0) && change.color != color);
        const b1 = index < 0 ? width : changes[index].x, b2 = changes[index + 1]?.x ?? width;
        if (mode == 'extension') {
          if ((bit() << 2 | bit() << 1 | bit()) != 7) throw new Error('Parameter is not valid.');
          uncompressed();
        }
        else if (mode == 'horizontal') { fill(a0 + run(color),color); fill(a0 + run(color ^ 1),color ^ 1); }
        else if (mode == 'pass') fill(b2,color);
        else { fill(b1 + mode,color); color ^= 1; }
        initial = false;
      }
    }
    for (let x = 0; x < width; x++) if (line[x]) output[y * stride + (x >> 3)] |= 128 >> (x & 7);
    reference = line;
    if (compression == 2) position = (position + 7) & ~7;
    if (compression == 32771) position = (position + 15) & ~15;
  }
  return output;
}
