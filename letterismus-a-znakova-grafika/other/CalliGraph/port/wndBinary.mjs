import {whiteBitmap, LineTo, Rectangle, percentage} from './primitives.mjs';

// Integer even/odd test in 00471e34 and 00470870, including signed imul overflow.
export function inside(points, x, y) {
  let odd = false;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const ax = (a.x - x) | 0, ay = (a.y - y) | 0, bx = (b.x - x) | 0, by = (b.y - y) | 0;
    if (ay <= 0 ? by > 0 && Math.imul(ay, bx) < Math.imul(ax, by) : by <= 0 && Math.imul(by, ax) < Math.imul(bx, ay)) odd = !odd;
  }
  return odd;
}

export class TwndBinary {
  constructor() {
    this.zones = []; this.angles = []; this.drawing = 0; this.moving = 0; this.vertexZone = 0;
    this.last = {x: 0, y: 0}; this.selected = 0;
  }

  threshold(source, threshold, inversion) { // 00471b44
    for (const progress of this.thresholdChunks(source, threshold, inversion)) void progress;
  }

  *thresholdChunks(source, threshold, inversion) {
    this.image = whiteBitmap(source.width, source.height);
    for (let x = 0; x < source.width; x++) {
      for (let y = 0; y < source.height; y++) {
        const p = (y * source.width + x) * 4;
        const dark = (source.data[p] + source.data[p + 1] + source.data[p + 2]) / 3 <= threshold;
        const color = dark !== inversion ? 0 : 255;
        this.image.data[p] = this.image.data[p + 1] = this.image.data[p + 2] = color;
      }
      yield percentage(x + 1, source.width);
    }
    // 00471cff redraws existing zones without assigning a new overlay picture.
    this.showZones(0); yield 0;
  }

  hideZones() { this.overlay = null; }

  showZones(selected) { // 00471fb4: intentionally draws over existing highlights.
    if (!this.overlay && this.zones.length) {
      const {width, height} = this.viewport ?? this.image;
      this.overlay = whiteBitmap(width, height);
    }
    for (let i = 0; i < this.zones.length; i++) {
      const points = this.zones[i], color = selected === i + 1 ? 0xff0000 : 0xff;
      for (const p of points) {
        Rectangle(this.overlay, p.x - 3, p.y - 3, p.x + 3, p.y + 3, color);
        // On the reference 32-bit display, untouched white in the lazily
        // allocated overlay is opaque. GDI's white Rectangle brush is keyed out.
        const {width, height, data} = this.overlay;
        for (let y = Math.max(0, p.y - 2); y < Math.min(height, p.y + 2); y++)
          for (let x = Math.max(0, p.x - 2); x < Math.min(width, p.x + 2); x++)
            data[(y * width + x) * 4 + 3] = 0;
      }
      for (let j = 1; j < points.length; j++) LineTo(this.overlay, points[j - 1].x, points[j - 1].y, points[j].x, points[j].y, color);
      if (points.length > 1 && this.drawing !== i + 1) LineTo(this.overlay, points.at(-1).x, points.at(-1).y, points[0].x, points[0].y, color);
    }
  }

  mouseDown(x, y) { // Image2MouseDown: every mouse button follows this path.
    this.selected = 0; this.showZones(0);
    if (!this.drawing) {
      this.vertexZone = 0;
      for (let z = 0; z < this.zones.length; z++) for (let v = 0; v < this.zones[z].length; v++) {
        const p = this.zones[z][v];
        if (Math.abs(p.x - x) < 5 && Math.abs(p.y - y) < 5) { this.vertexZone = z + 1; this.vertex = v; }
      }
      if (!this.vertexZone) {
        this.moving = 0;
        for (let z = 0; z < this.zones.length; z++) if (inside(this.zones[z], x, y)) this.moving = z + 1;
      }
    }
    if (this.vertexZone || this.moving) { this.showZones(this.vertexZone || this.moving); return false; }
    if (!this.drawing) {
      this.zones.push([{x, y}]); this.drawing = this.zones.length; this.showZones(0);
    } else {
      const points = this.zones[this.drawing - 1], first = points[0];
      if (Math.abs(first.x - x) < 5 && Math.abs(first.y - y) < 5) {
        if (points.length < 3) { this.zones.pop(); this.hideZones(); }
        else this.angles[this.drawing - 1] = 90;
        this.drawing = 0; this.showZones(0); return true;
      }
      points.push({x, y}); this.showZones(0);
    }
    return false;
  }

  mouseMove(x, y) {
    const zone = this.vertexZone || this.moving;
    if (zone) {
      const translate = p => { p.x = (p.x + x - this.last.x) | 0; p.y = (p.y + y - this.last.y) | 0; };
      if (this.moving) this.zones[this.moving - 1].forEach(translate);
      if (this.vertexZone) translate(this.zones[this.vertexZone - 1][this.vertex]);
      this.hideZones(); this.showZones(zone);
    }
    this.last = {x, y}; return !!zone;
  }

  mouseUp() { this.moving = this.vertexZone = 0; this.showZones(0); }

  deleteSelected(index) { // Deletion does not invalidate TwndOutput's cached zone map.
    if (!index) return;
    this.zones.splice(index - 1, 1);
    for (let i = index - 1; i < this.zones.length; i++) this.angles[i] = this.angles[i + 1];
    this.selected = 0; this.hideZones(); this.showZones(0);
  }

  composite() {
    const image = {width: this.image.width, height: this.image.height, data: this.image.data.slice()};
    if (!this.overlay) return image;
    const width = Math.min(image.width, this.overlay.width), height = Math.min(image.height, this.overlay.height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const src = (y * this.overlay.width + x) * 4;
      if (this.overlay.data[src + 3])
        image.data.set(this.overlay.data.subarray(src, src + 4), (y * image.width + x) * 4);
    }
    return image;
  }
}
