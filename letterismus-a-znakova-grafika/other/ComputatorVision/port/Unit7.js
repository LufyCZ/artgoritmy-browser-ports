import { bindTrackbar, div, zmenaodstinu, pomer, blit, cssColor } from './runtime.js';
export const prumer = (c1, c2) => pomer(c1, c2, 1, 1);
export function zmena(background, textcolor, typ, odstin, hloubka) {
  const face = zmenaodstinu(background, odstin);
  let d3light, highlight, shadow, darkshadow, arrow, track;
  if (typ === 1) {
    d3light = zmenaodstinu(face, hloubka); highlight = zmenaodstinu(face, div(hloubka + 128, 2));
    shadow = zmenaodstinu(face, div(383 - hloubka, 2)); darkshadow = zmenaodstinu(face, 255 - hloubka);
    arrow = textcolor; track = prumer(background, face);
  }
  if (typ === 2) {
    d3light = prumer(face, textcolor); highlight = zmenaodstinu(face, div(hloubka + 128, 2));
    shadow = zmenaodstinu(face, div(383 - hloubka, 2)); darkshadow = d3light;
    arrow = d3light; track = prumer(prumer(background, face), face);
  }
  if (typ === 3) {
    d3light = zmenaodstinu(face, 255 - hloubka); highlight = zmenaodstinu(face, hloubka);
    shadow = zmenaodstinu(face, 255 - hloubka); darkshadow = zmenaodstinu(face, hloubka);
    arrow = textcolor; track = prumer(background, face);
  }
  return { background, textcolor, track, face, highlight, d3light, darkshadow, shadow, arrow };
}
export function line(bitmap, x1, y1, x2, y2, color) {
  const dx = Math.abs(x2 - x1), sx = x1 < x2 ? 1 : -1, dy = -Math.abs(y2 - y1), sy = y1 < y2 ? 1 : -1;
  let err = dx + dy;
  // GDI LineTo excludes the final point.
  while (x1 !== x2 || y1 !== y2) {
    if (x1 >= 0 && y1 >= 0 && x1 < bitmap.width && y1 < bitmap.height) bitmap.pixels[y1 * bitmap.width + x1] = color;
    const e = 2 * err; if (e >= dy) { err += dy; x1 += sx; } if (e <= dx) { err += dx; y1 += sy; }
  }
}
export function prekresliobrazek(c) {
  const bitmap = { width: 80, height: 240, pixels: new Uint32Array(80 * 240).fill(c.background) };
  const draw = (x1, y1, x2, y2, color) => line(bitmap, x1, y1, x2, y2, color);
  draw(80, 0, 80, 240, 0); draw(0, 1, 75, 1, 0);
  draw(0, 0, 76, 0, 8421504); draw(79, 0, 79, 240, 8421504);
  draw(77, 0, 77, 240, 12632256); draw(78, 0, 78, 240, 12632256);
  draw(75, 1, 75, 238, 12632256); draw(0, 238, 75, 238, 12632256);
  draw(76, 0, 76, 240, 16777215); draw(0, 239, 76, 239, 16777215);
  for (let i = 59; i <= 74; i++) draw(i, 2, i, 238, c.track);
  function iko(x1, y1, x2, y2) {
    for (let i = x1; i <= x2; i++) draw(i, y1, i, y2, c.face);
    draw(x2 - 1, y1, x1, y1, c.d3light); draw(x1, y1, x1, y2, c.d3light);
    draw(x1, y2, x2, y2, c.darkshadow); draw(x2, y2, x2, y1 - 1, c.darkshadow);
    draw(x1 + 1, y2 - 1, x2 - 1, y2 - 1, c.shadow); draw(x2 - 1, y2 - 1, x2 - 1, y1, c.shadow);
    draw(x2 - 2, y1 + 1, x1 + 1, y1 + 1, c.highlight); draw(x1 + 1, y1 + 1, x1 + 1, y2 - 1, c.highlight);
  }
  iko(59, 2, 74, 17); iko(59, 30, 74, 110); iko(59, 222, 74, 237);
  for (let y = 0; y < 4; y++) for (let x = 3 - y; x <= 3 + y; x++) {
    bitmap.pixels[(8 + y) * 80 + 63 + x] = c.arrow;
    bitmap.pixels[(231 - y) * 80 + 63 + x] = c.arrow;
  }
  return bitmap;
}
export function FormScrollbar(app) {
  const form = app.form('Scrollbar', 420, 303, 'Edit scrollbar');
  let background = app.s.SBbackground, textcolor = app.s.SBtextcolor, typ = app.s.SBtyp, colors;
  const group = (caption, x, y, w, h) => {
    const f = app.control(form, 'fieldset', '', '', x, y, w, h), l = document.createElement('legend'); l.textContent = caption; f.append(l); return f;
  };
  const preview = group('Preview', 192, 8, 113, 289), depth = group('Depth', 96, 8, 90, 289), shade = group('Colour shade', 8, 8, 83, 289), style = group('Style', 312, 8, 105, 169);
  const canvas = app.control(preview, 'canvas', 'nahled', '', 16, 32, 80, 240);
  for (const [parent, text, x, y] of [[depth, 'raised', 16, 28], [depth, 'lowered', 6, 260], [depth, 'flat', 32, 140], [shade, 'light', 8, 28], [shade, 'dark', 8, 260]]) app.control(parent, 'label', '', text, x, y, 42, 13);
  const range = (parent, id, x, value) => {
    const r = app.control(parent, 'input', id, '', x, 24, 40, 256); r.type = 'range'; r.min = 0; r.max = 255; r.step = 1; r.value = value;
    r.className = 'vertical'; r.setAttribute('aria-label', id === 'odstin' ? 'Colour shade' : 'Depth');
    r.setAttribute('aria-orientation', 'vertical');
    bindTrackbar(r, { line: 1, page: 5, vertical: true });
    return r;
  };
  const hloubka = range(depth, 'hloubka', 48, app.s.SBhloubkaminpos), odstin = range(shade, 'odstin', 40, app.s.SBodstinminpos);
  function redraw() {
    colors = zmena(background, textcolor, typ, +odstin.value, +hloubka.value); blit(canvas, prekresliobrazek(colors));
    // Fonts are platform-dependent; threshold glyph masks to keep GDI's aliased text.
    const mask = document.createElement('canvas'); mask.width = 56; mask.height = 100;
    const ctx = mask.getContext('2d'); ctx.font = '14.6666666667px "Courier New", monospace'; ctx.textBaseline = 'top'; ctx.fillStyle = 'black';
    for (const y of [20, 35, 50, 65]) ctx.fillText('xxxx', 3, y);
    const data = ctx.getImageData(0, 0, 56, 100), target = canvas.getContext('2d'); target.fillStyle = cssColor(textcolor);
    for (let y = 0; y < 100; y++) for (let x = 0; x < 56; x++) if (data.data[(y * 56 + x) * 4 + 3] >= 128) target.fillRect(x, y, 1, 1);
  }
  hloubka.oninput = redraw; odstin.oninput = redraw;
  for (const [text, value, y] of [['Classical', 1, 24], ['Soft', 2, 48], ['Bordered', 3, 72]]) {
    const label = app.control(style, 'label', '', '', 16, y, 80, 17); label.classList.add('check');
    const input = document.createElement('input'); input.type = 'radio'; input.name = 'scrollstyle'; input.value = value; input.checked = value === typ; label.append(input, text);
    input.onchange = () => { if (input.checked) { typ = value; redraw(); } };
  }
  form.onshow = () => {
    if (background !== app.s.barvaPozadi || textcolor !== app.s.barvaTextu) { background = app.s.barvaPozadi; textcolor = app.s.barvaTextu; redraw(); }
  };
  app.control(form, 'button', '', 'Cancel', 312, 240, 105, 25).onclick = () => app.hide('Scrollbar');
  const ok = app.control(form, 'button', 'ScrollbarOK', 'OK', 312, 272, 105, 25);
  ok.onclick = () => {
    for (const [name, value] of Object.entries(colors)) app.s['SB' + name] = value;
    app.s.SBtyp = typ; app.s.SBhloubkaminpos = +hloubka.value; app.s.SBodstinminpos = +odstin.value; app.hide('Scrollbar');
  };
  form.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } });
  redraw(); return form;
}
