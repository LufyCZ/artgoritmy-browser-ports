import {getPixel, percentage, ansiText} from './primitives.mjs';
import {inside} from './wndBinary.mjs';

export class TwndOutput {
  constructor() { this.dirty = true; }

  makeMap(binary) { // 00470770 / 00470870
    for (const progress of this.mapChunks(binary)) void progress;
  }

  *mapChunks(binary) {
    const {width, height} = binary.viewport ?? binary.image;
    this.mapWidth = width + 50; this.mapHeight = height + 50;
    this.map = new Int32Array(this.mapWidth * this.mapHeight);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++)
        for (let z = 0; z < binary.zones.length; z++) if (inside(binary.zones[z], x, y)) this.map[y * this.mapWidth + x] = z + 1;
      yield percentage(y, height);
    }
    this.dirty = false; yield 0;
  }

  mapPixel(x, y) {
    if (x < 0 || y < 0 || x >= this.mapWidth || y >= this.mapHeight) throw new Error('Access violation');
    return this.map[y * this.mapWidth + x];
  }

  // 00470a94. Text extents/TextOut are injected, isolating the OS font dependency.
  *generate(binary, text, step, darkRatio, zoneFill, extent, textOut, outputViewport = binary.viewport ?? binary.image) {
    text = ansiText(text);
    if (!text.length) return;
    if (binary.zones.length && this.dirty) yield* this.mapChunks(binary);
    const {width, height} = binary.viewport ?? binary.image;
    const {width: outputWidth, height: outputHeight} = outputViewport;
    let character = 0, exhausted = false, rowUsed = false;
    const fits = (x, y, w, h, zone) => {
      let dark = 0, inZone = 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (getPixel(binary.image, x + i, y + j) === 0) dark++;
        if (zone && this.mapPixel(x + i, y + j) === zone) inZone++;
      }
      const area = Math.imul(w, h);
      return percentage(dark, area) >= darkRatio && (!zone || percentage(inZone, area) >= zoneFill());
    };
    if (!binary.zones.length) {
      let y = 0;
      while (y <= outputHeight) {
        let x = 0;
        while (true) {
          const c = text[character] ?? '\0', {w, h} = extent(c);
          if (fits(x, y, w, h, 0)) {
            textOut(c, x, y, w, h); character++;
            if (character >= text.length) { exhausted = true; break; }
            rowUsed = true; x = (x + w) | 0;
            if (x > outputWidth) break;
          } else {
            x = (x + step) | 0;
            if (x + w > outputWidth) break;
          }
        }
        if (exhausted) break;
        y = (y + (rowUsed ? extent(text[character]).h : step)) | 0;
        rowUsed = false; yield percentage(y, outputHeight);
      }
    } else {
      for (let zone = 1; zone <= binary.zones.length; zone++) {
        let y = 0;
        while (y < height) {
          let x = 0;
          while (x < width) {
            if (this.mapPixel(x, y) !== zone) { x = (x + step) | 0; continue; }
            const c = text[character] ?? '\0', {w, h} = extent(c);
            if (fits(x, y, w, h, zone)) {
              textOut(c, x, y, w, h); character++;
              if (character >= text.length) { exhausted = true; break; }
              rowUsed = true; x = (x + w) | 0;
              if (x > outputWidth) break;
            } else {
              x = (x + step) | 0;
              if (x + w > outputWidth) break;
            }
          }
          if (exhausted) break;
          y = (y + (rowUsed ? extent(text[character]).h : step)) | 0;
          if (rowUsed && y > outputHeight) break;
          rowUsed = false; yield percentage(y, outputHeight);
        }
      }
    }
    yield 0;
  }
}
