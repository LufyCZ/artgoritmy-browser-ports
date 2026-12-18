// Port of vin/DrawFrame.java. The "frame" is a div (outer size = getWidth()/getHeight()) whose whole area is a
// canvas; the title bar is overlaid on top of it like a native decoration (Java paints under it).
import { toInt, Color, Font, RGBtoHSB, HSBtoRGB, javaRandom, compositeAliased } from './java.js';
import { faceName, loadFace } from '../../../../_runtime/java2d-freetype/JavaGlyphRaster.mjs';
import { shapeCombiningMarks } from '../../../../_runtime/java2d-freetype/CombiningMarks.mjs';
import { shapeDirectionalText } from '../../../../_runtime/java2d-freetype/DirectionalText.mjs';
import logicalSlots from './java8-logical-slots.mjs';

const physicalFamilies=new Map([
  ['DejaVu Sans','DejaVuSans'],['DejaVu Sans Mono','DejaVuSansMono'],['DejaVu Serif','DejaVuSerif'],
  ['Noto Sans','NotoSans'],['Noto Serif','NotoSerif'],
  ['Liberation Sans','LiberationSans'],['Liberation Serif','LiberationSerif'],['Liberation Mono','LiberationMono']
]);
const softwareFamilies=new Map([
  ...physicalFamilies, ['Dialog','NotoSans'],['SansSerif','NotoSans'],['Serif','NotoSerif'],
  ['Monospaced','DejaVuSansMono'],['DialogInput','DejaVuSansMono']
]);
// Continuous size factors below 100 and integer pointer coordinates
// give a finite font size below 10,000 whenever the distance is nonzero.
const maximumFiniteSize = 10000;
const saturatedFontSize = 2147483647;
export const bundledFontNames=[...physicalFamilies.keys()];

function logicalSlot(ranges, code) {
  let low = 0, high = ranges.length;
  while (low < high) {
    const mid = (low + high) >>> 1, [first, last] = ranges[mid];
    if (code < first) high = mid;
    else if (code > last) low = mid + 1;
    else return ranges[mid];
  }
  return null;
}

export class DrawFrame {
  constructor(mainFrame, rootEl) {
    this.mainFrame = mainFrame;
    // gui
    this.mousePos = { x: -1, y: -1 };
    this.mouseMove = false;
    this.g = null;
    // drawing
    this.birdobj = null;
    this.ig2d = null;
    this.bufferedImage = null;
    // options
    this.numobjs = 200;
    this.grav = 0.7;
    this.max = 20.0;
    this.str = '.';
    this.col = new Color(0, 0, 0);
    this.bgcol = new Color(255, 254, 0);
    this.currentStyle = Font.BOLD;
    this.currentStyleString = 'bold';
    this.currentFont = 'Arial Black';
    this.quality = 1;
    this.format = 0;
    this.rootEl = rootEl;
    this.jbInit();
  }

  getWidth() { return this.width; }
  getHeight() { return this.height; }

  jbInit() {
    this.width = 1000; this.height = 800;
    const el = this.el = document.createElement('div');
    el.className = 'win drawwin';
    el.tabIndex = -1;
    el.style.left = '0px'; el.style.top = '0px';
    el.style.width = this.width + 'px'; el.style.height = this.height + 'px';
    el.innerHTML = '<canvas aria-label="Textová koláž"></canvas><div class="titlebar"><span class="title"></span><span class="tbtns"><button class="tb-min" aria-label="Minimize">&#8211;</button><button class="tb-max" aria-label="Maximize">&#9633;</button><button class="tb-close" aria-label="Close">&#10005;</button></span></div>';
    this.rootEl.appendChild(el);
    el.querySelector('.title').textContent = 'Vykreslovaci okno';
    this.canvas = el.querySelector('canvas');
    this.canvas.width = this.width; this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    // default close operation of a JFrame: HIDE
    el.querySelector('.tb-close').addEventListener('click', () => { this.hide(); });
    el.addEventListener('mousedown', () => this.toFront());
    // mouse listeners: mouseMoved is commented out in the original (adaptee.this_mouseMoved is not called)
    this.canvas.addEventListener('mousemove', () => { /* adaptee.this_mouseMoved(e); */ });
    this.canvas.addEventListener('click', (e) => this.this_mouseClicked(e));
    // user resize of the frame
    new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if ((w !== this.width || h !== this.height) && el.style.display !== 'none' && !el.classList.contains('minimized')) {
        this.width = w; this.height = h;
        this.canvas.width = w; this.canvas.height = h;
        this.repaint();
      }
    }).observe(el);

    this.bufferedImage = document.createElement('canvas');
    this.bufferedImage.width = this.width; this.bufferedImage.height = this.height;
    this.ig2d = this.bufferedImage.getContext('2d', { willReadFrequently: true });
    this.ig2dColor = 'white'; // Graphics2D color state of ig2d (BufferedImage default is white)

    this.initObjs(this.numobjs);
    this.visible = false;
  }

  toFront() { this.mainFrame.toFront(this.el); }
  show() { this.el.style.display = 'block'; this.visible = true; this.toFront(); this.repaint(); }
  hide() {
    this.el.style.display = 'none';
    this.visible = false;
    const main = this.mainFrame;
    if (main.activeWindow === this.el && main.el.style.display !== 'none') main.toFront();
  }

  // inicializace vykreslovanych objektu
  initObjs(num) {
    this.numobjs = num;
    this.birdobj = [];
    for (let i = 0; i < num; i++) {
      const o = new Array(6);
      o[0] = javaRandom() * this.getWidth(); // x-ova slozka pozice
      o[1] = javaRandom() * this.getHeight(); // y-ova slozka pozice
      o[2] = javaRandom() * 100.0; // uhel rotace objektu
      o[3] = javaRandom() * 100.0 - 50.0; // x-ova slozka vektoru rychlosti
      o[4] = javaRandom() * 100.0 - 50.0; // y-ova slozka vektoru rychlosti
      o[5] = javaRandom() * 100.0; // velikost objektu
      this.birdobj.push(o);
    }
  }

  // prekresleni okna (async like AWT's repaint(), coalesced)
  repaint() {
    if (this._pending) return;
    this._pending = true;
    requestAnimationFrame(() => { this._pending = false; if (this.visible) this.paint(); });
  }

  paint() {
    this.g = this.ctx;
    try { this.myPaint(this.ctx, false, this.mouseMove); }
    catch (e) { this.mainFrame.showException(e); }
    this.mouseMove = false;
  }

  cssFont(size) {
    const style = (this.currentStyle & Font.ITALIC ? 'italic ' : '') + (this.currentStyle & Font.BOLD ? 'bold ' : '');
    const logical = { Dialog: 'sans-serif', DialogInput: 'monospace', Monospaced: 'monospace', SansSerif: 'sans-serif', Serif: 'serif' };
    const fam = logical[this.currentFont] || ('"' + this.currentFont + '", "Dialog", sans-serif');
    return style + size + 'px ' + fam;
  }

  glyphFace() {
    const name=this.currentFont;
    const family=(name==='Arial Black'&&this.javaDefaultFallback)?'NotoSans':softwareFamilies.get(name);
    return faceName(family,this.currentStyle);
  }

  ensureGlyphRaster() {
    const face=this.glyphFace();
    if(face===null)return Promise.resolve(null);
    const text = this.mainFrame.jTextField1.value;
    const physical = bundledFontNames.includes(this.currentFont);
    const prior = this._glyphRun;
    if (prior?.face === face && prior.text === text && prior.physical === physical) return prior.ready;
    const run = this._glyphRun = { face, text, physical, raster: null, glyphs: null };
    run.ready = loadFace(face).then(async raster => {
      if (!raster) return null;
      let glyphs = raster.glyphs(text, physical);
      const ranges = physical ? null : logicalSlots[face];
      let fallback;
      if (!glyphs && ranges) {
        const names = new Map();
        for (const char of text) {
          const slot = logicalSlot(ranges, char.codePointAt(0));
          if (slot) names.set(slot[2], slot);
        }
        const alternates = new Map(await Promise.all(
          [...names].map(async ([name, slot]) => [name, await loadFace(name, slot[3], slot[4])])));
        fallback = code => alternates.get(logicalSlot(ranges, code)?.[2]);
        glyphs = raster.glyphs(text, false, fallback);
      }
      if (!glyphs) {
        const directional = await shapeDirectionalText(raster, text, fallback);
        run.runStarts = directional?.runStarts;
        glyphs = directional?.glyphs ?? await shapeCombiningMarks(raster, text);
      }
      run.raster = raster;
      run.glyphs = glyphs;
      if (this._glyphRun === run && glyphs) this.repaint();
      return raster;
    });
    return run.ready;
  }

  // vykresleni okna
  myPaint(g, toImage, recalc) {
    let colorR, colorG, colorB;
    const W = this.getWidth(), H = this.getHeight();

    // Graphics2D target. toImage: antialiased canvas; screen with quality==1: aliased (own raster buffer)
    const aliased = !(toImage || this.quality !== 1);
    const gg = toImage ? this.ig2d : this.ctx;
    let pixels = null, img = null;
    if (aliased) { img = new ImageData(W, H); pixels = img.data; }

    // nastaveni barvy pozadi (setColor(null) is ignored by Java2D -> keeps the previous colour)
    let curColor = toImage ? this.ig2dColor : 'black';
    if (this.bgcol !== null) curColor = this.bgcol;
    const rgbOf = (c) => c === 'white' ? [255, 255, 255] : c === 'black' ? [0, 0, 0] : [c.r, c.g, c.b];
    let bgRGB = rgbOf(curColor);
    // Swing previews blend onto the frame's panel. Native Save first clears its
    // opaque RGB backing image with the selected background's straight RGB.
    if (!toImage && curColor instanceof Color && curColor.a < 255) {
      const byte = (value) => Math.floor((value + 127) / 255);
      bgRGB = bgRGB.map(channel => byte(channel * curColor.a) + byte(238 * (255 - curColor.a)));
    }
    if (aliased) {
      for (let p = 0; p < pixels.length; p += 4) {
        pixels[p] = bgRGB[0]; pixels[p + 1] = bgRGB[1]; pixels[p + 2] = bgRGB[2]; pixels[p + 3] = 255;
      }
    }
    else { gg.setTransform(1, 0, 0, 1, 0, 0); gg.fillStyle = `rgb(${bgRGB[0]},${bgRGB[1]},${bgRGB[2]})`; gg.fillRect(0, 0, W, H); }
    if (toImage) this.ig2dColor = curColor;

    let scratch = null;
    const face = this.glyphFace();
    if (face !== null) this.ensureGlyphRaster();
    const { raster, glyphs, runStarts } = face === null ? {} : this._glyphRun;
    let software = null;
    const flush = () => {
      if (software) { gg.putImageData(software, 0, 0); software = null; }
    };
    const commit = () => { if (aliased) this.ctx.putImageData(img, 0, 0); else flush(); };

    // vypocet novych parametru objektu a jeho vykresleni
    for (let i = 0; i < this.numobjs; i++) {
      const obj = this.birdobj[i];

      const opp = this.mousePos.y - toInt(obj[1]);
      const adj = this.mousePos.x - toInt(obj[0]);
      const dist = Math.sqrt(opp * opp + adj * adj);

      if (!toImage && recalc) {
        obj[3] += this.grav * (adj / dist);
        obj[4] += this.grav * (opp / dist);
        if (obj[3] > this.max) obj[3] = this.max;
        else if (obj[3] < -this.max) obj[3] = -this.max;
        if (obj[4] > this.max) obj[4] = this.max;
        else if (obj[4] < -this.max) obj[4] = -this.max;
        obj[0] += obj[3] * .5;
        obj[1] += obj[4] * .5;
        obj[2] += 0.1; // rotace
      }

      // vypocet barvy objektu
      if (this.col === null) { commit(); throw new Error('java.lang.NullPointerException'); }
      let red = this.col.getRed();
      let blue = this.col.getBlue();
      let green = this.col.getGreen();
      red = (red > 255) ? 255 : red;
      blue = (blue > 255) ? 255 : blue;
      green = (green > 255) ? 255 : green;
      colorR = red; colorG = green; colorB = blue;

      const hsbvals = [0, 0, 0];
      RGBtoHSB(colorR, colorG, colorB, hsbvals);
      const color1 = Color.fromRGB(HSBtoRGB(hsbvals[0], hsbvals[1], hsbvals[2]));

      // nastaveni fontu: new Font(currentFont, currentStyle, (int)(obj[5]*100/dist)), rotated by obj[2] rad
      const size = toInt(obj[5] * 100 / dist);
      this.str = this.mainFrame.jTextField1.value;
      const x = toInt(obj[0]), y = toInt(obj[1]);
      if (size === 0 || this.str.length === 0) continue;
      // Zero pointer distance saturates Java's integer font size.
      // The x86 Java 8 scaler overflows its signed 26.6 size, which
      // FreeType clamps to one point. Java2D still takes the outline path.
      const outlineSize = size === saturatedFontSize ? 1 : size;
      if (glyphs && size <= 100) {
        const target = aliased ? img : (software ??= gg.getImageData(0, 0, gg.canvas.width, gg.canvas.height));
        raster.paint(target.data, target.width, target.height, glyphs, x, y, size, obj[2], aliased, color1, runStarts);
      } else {
        if (glyphs && outlineSize <= maximumFiniteSize) {
          const target = aliased ? img : (software ??= gg.getImageData(0, 0, gg.canvas.width, gg.canvas.height));
          if (raster.paintLarge(target.data, target.width, target.height, glyphs, x, y, outlineSize, obj[2], color1, aliased, runStarts))
            continue;
        }
        flush();
        const outline = glyphs && outlineSize <= maximumFiniteSize ? raster.outline(glyphs, outlineSize, obj[2] !== 0) : null;
        if (outline) {
          const target = aliased ? (scratch ??= this.getScratch(W, H)) : gg;
          target.setTransform(1, 0, 0, 1, 0, 0);
          if (aliased) target.clearRect(0, 0, W, H);
          // TextLayout applies its rotated baseline to the translated
          // outline. Unlike the bitmap glyph path, it rotates the origin.
          target.rotate(obj[2]);
          target.translate(x, y);
          target.fillStyle = `rgb(${color1.r},${color1.g},${color1.b})`;
          target.fill(outline);
          target.setTransform(1, 0, 0, 1, 0, 0);
          if (aliased) compositeAliased(pixels, W, target.getImageData(0, 0, W, H).data, W, H, 0, 0, color1);
        } else {
          if (aliased) scratch ??= this.getScratch(W, H);
          this.drawString(gg, scratch, pixels, W, H, aliased, color1, outlineSize, obj[2], this.str, x, y);
        }
      }
    }
    commit();
  }

  getScratch(W, H) {
    if (!this._scratch) { this._scratch = document.createElement('canvas'); this._sctx = this._scratch.getContext('2d', { willReadFrequently: true }); }
    if (this._scratch.width !== W || this._scratch.height !== H) { this._scratch.width = W; this._scratch.height = H; }
    return this._sctx;
  }

  // Graphics2D.drawString with a rotated font; origin = baseline-left at (x,y)
  drawString(gg, sctx, pixels, W, H, aliased, color, size, angle, str, x, y) {
    const font = this.cssFont(size);
    if (!aliased) {
      gg.setTransform(1, 0, 0, 1, x, y);
      gg.rotate(angle);
      gg.font = font;
      gg.textBaseline = 'alphabetic';
      gg.textAlign = 'left';
      gg.fontKerning = 'none';
      gg.fillStyle = `rgb(${color.r},${color.g},${color.b})`;
      gg.fillText(str, 0, 0);
      gg.setTransform(1, 0, 0, 1, 0, 0);
      return;
    }
    // shortcut: browser glyph coverage differs from Java2D hinting; replace if Java's font rasterizer becomes available.
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.font = font; sctx.textBaseline = 'alphabetic'; sctx.textAlign = 'left'; sctx.fontKerning = 'none';
    const metrics = sctx.measureText(str);
    const cs = Math.cos(angle), sn = Math.sin(angle);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of [[-metrics.actualBoundingBoxLeft, -metrics.actualBoundingBoxAscent],
      [metrics.actualBoundingBoxRight, -metrics.actualBoundingBoxAscent],
      [metrics.actualBoundingBoxRight, metrics.actualBoundingBoxDescent],
      [-metrics.actualBoundingBoxLeft, metrics.actualBoundingBoxDescent]]) {
      const rx = x + px * cs - py * sn, ry = y + px * sn + py * cs;
      x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry);
    }
    const bx0 = Math.max(0, Math.floor(x0) - 1), by0 = Math.max(0, Math.floor(y0) - 1);
    const bx1 = Math.min(W, Math.ceil(x1) + 1), by1 = Math.min(H, Math.ceil(y1) + 1);
    if (bx1 <= bx0 || by1 <= by0) return;
    const bw = bx1 - bx0, bh = by1 - by0;
    sctx.clearRect(bx0, by0, bw, bh);
    sctx.save();
    sctx.beginPath(); sctx.rect(bx0, by0, bw, bh); sctx.clip();
    sctx.setTransform(1, 0, 0, 1, x, y);
    sctx.rotate(angle);
    sctx.fillStyle = '#000';
    sctx.fillText(str, 0, 0);
    sctx.restore();
    const d = sctx.getImageData(bx0, by0, bw, bh).data;
    compositeAliased(pixels, W, d, bw, bh, bx0, by0, color);
  }

  // osetreni udalosti vyvolane pohybem mysi
  this_mouseMoved(e) {
    this.mousePos = { x: e.offsetX, y: e.offsetY };
    this.mouseMove = true;
    this.repaint();
  }

  // osetreni udalosti vyvolane kliknutim mysi
  this_mouseClicked(e) { this.repaint(); }
}
