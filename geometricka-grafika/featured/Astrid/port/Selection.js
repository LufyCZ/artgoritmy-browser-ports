// Form1.getNextBitmap and listUsedTiles share the original mutable sequence state.
export class Selection {
  constructor() { this.selected = null; this.reset(); }
  reset() { this.d = 0; this.f = 1; this.tempN = 0; }
  getNextBitmap(coloured, mode, xParam, yParam, sign, x, y) {
    const count = coloured.length, num = coloured.indexOf(this.selected);
    if (num < 0) this.selected = coloured[0];
    else switch (mode) {
      case 0: this.selected = coloured[(num + xParam) % count]; break;
      case 1:
        this.tempN = (num + 1) * xParam - 1;
        if (this.tempN >= count) this.tempN = 0;
        this.selected = coloured[this.tempN % count]; break;
      case 2:
        this.g = (this.f + this.d) | 0; this.d = this.f; this.f = this.g;
        if (this.g > count) { this.g = 1; this.d = 0; this.f = 1; }
        this.selected = coloured[this.g - 1]; break;
      case 3: {
        let num2;
        switch (sign) {
          case 1: num2 = (xParam * (x+1) - yParam * (y+1)) >>> 0; break;
          case 2: num2 = (xParam * (x+1) * yParam * (y+1)) >>> 0; break;
          case 3: num2 = (Math.trunc(xParam * (x+1) / yParam) * (y+1)) >>> 0; break;
          default: num2 = (xParam * (x+1) + yParam * (y+1)) >>> 0;
        }
        // IL: sub, conv.u8, conv.i8, rem; subtraction wraps before the signed Int64 remainder.
        const index = ((num2 - 1) >>> 0) % count;
        if (index < 0) throw Error('Index was out of range. Must be non-negative and less than the size of the collection.\nParameter name: index');
        this.selected = coloured[index]; break;
      }
    }
    return this.selected;
  }
  listUsedTiles(count, mode, parameter) {
    let text = '';
    switch (mode) {
      case 0:
        for (let j = 0; j < count; j++) text += (parameter * j % count + 1) + ', ';
        break;
      case 1:
        this.tempN = 1;
        for (let k = 0; k < count; k++) {
          this.tempN += k * parameter - k;
          if (this.tempN > count) break;
          text += ((this.tempN - 1) % count + 1) + ', ';
        }
        break;
      case 2:
        for (let i = 0; i < count; i++) {
          this.g = (this.f + this.d) | 0; this.d = this.f; this.f = this.g;
          text += this.d + ', ';
          if (this.f > count) break;
        }
        break;
    }
    this.reset(); return text;
  }
}
