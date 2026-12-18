import { div, encodeBMP } from './runtime.js';
const noBitmapPixels = bitmap => bitmap.nonBitmap || !bitmap.width || !bitmap.height;
// Win32 COLORONCOLOR samples the centre on both logical axes.
export const stretchSample = (at, source, dest) => Math.floor((2 * at + 1) * source / (2 * dest));
export function stretchMonoRange(at, source, dest) {
  const last = stretchSample(at, source, dest);
  // BLACKONWHITE consumes through the selected centre, then starts the next
  // output pixel at the next source sample. Pixels beyond the last centre drop.
  return [source <= dest ? last : at === 0 ? 0 : stretchSample(at - 1, source, dest) + 1, last];
}
export function ResizeBmp(bitmap, wid, hei) {
  const pixels = new Uint32Array(wid * hei);
  if (noBitmapPixels(bitmap)) {
    // TPicture.Bitmap also replaces a non-bitmap graphic with an empty bitmap.
    // Stretching it leaves the newly allocated temporary canvas white.
    pixels.fill(0xffffff);
    return { width: wid, height: hei, pixels };
  }
  if (bitmap.monochrome) {
    const columns = Array.from({ length: wid }, (_, x) => stretchMonoRange(x, bitmap.width, wid));
    for (let y = 0; y < hei; y++) {
      const [top, bottom] = stretchMonoRange(y, bitmap.height, hei);
      for (let x = 0; x < wid; x++) {
        const [left, right] = columns[x];
        let value = 0xffffff;
        for (let sy = top; sy <= bottom; sy++) {
          for (let sx = left; sx <= right; sx++) value &= bitmap.pixels[sy * bitmap.width + sx];
        }
        pixels[y * wid + x] = value;
      }
    }
    return { width: wid, height: hei, pixels };
  }
  const bgrx = bitmap.bgrx ? new Uint8Array(pixels.length) : undefined;
  for (let y = 0; y < hei; y++) {
    const row = stretchSample(y, bitmap.height, hei) * bitmap.width;
    for (let x = 0; x < wid; x++) {
      const source = row + stretchSample(x, bitmap.width, wid), dest = y * wid + x;
      pixels[dest] = bitmap.pixels[source];
      if (bgrx) bgrx[dest] = bitmap.bgrx[source];
    }
  }
  return bgrx ? { width: wid, height: hei, pixels, bgrx } : { width: wid, height: hei, pixels };
}

function spinInteger(text) {
  const m = /^[\x09-\x0d ]*([+-]?)(?:((?:\$|0?x)[\da-f]+)|(\d+))$/i.exec(text);
  if (!m) return 0;
  const negative = m[1] === '-';
  let value = m[2] ? Number.parseInt(m[2].replace(/^(?:\$|0?x)/i, ''), 16) : Number(m[3]);
  if (!Number.isInteger(value) || value > (m[2] ? 0xffffffff : negative ? 0x80000000 : 0x7fffffff)) return 0;
  if (negative) value = -value;
  return value | 0;
}

export function FormAtributes(app) {
  const form = app.form('Atributes', 304, 118, 'Atributes');
  app.control(form, 'label', '', 'Width', 48, 8, 28, 13); app.control(form, 'label', '', 'Height', 176, 8, 31, 13);
  app.control(form, 'label', '', 'Image:', 8, 26, 32, 13); app.control(form, 'label', '', 'HTML:', 8, 60, 33, 13);
  const edits = {};
  const from = id => spinInteger(edits[id].input.value);
  const clamp = (id, value) => Math.max(0, Math.min(edits[id].max, value));
  const reflect = id => edits[id].input.setAttribute('aria-valuenow', from(id));
  function setValue(id, value) {
    const input = edits[id].input, next = String(clamp(id, value));
    if (input.value === next) return;
    input.value = next;
    changed(id);
  }
  function changed(id) {
    reflect(id);
    const axis = id.endsWith('Width') ? 'Width' : 'Height';
    if (id.startsWith('SImage')) setValue('SHTML' + axis, Math.imul(from(id), 7));
    else setValue('SImage' + axis, div(from(id), 7));
  }
  for (const [id, x, y, max, step] of [['SImageWidth', 48, 24, 300, 1], ['SImageHeight', 176, 24, 500, 1], ['SHTMLWidth', 48, 56, 2100, 7], ['SHTMLHeight', 176, 56, 3500, 7]]) {
    const box = app.control(form, 'div', '', '', x, y, 121, 22);
    box.className = 'attributes-spin';
    const input = app.control(box, 'input', id, '', 0, 0, 121, 22);
    input.type = 'text'; input.inputMode = 'numeric'; input.value = '0';
    input.setAttribute('role', 'spinbutton');
    input.setAttribute('aria-valuemin', '0');
    input.setAttribute('aria-valuemax', max);
    const label = id.slice(1);
    input.setAttribute('aria-label', label);
    edits[id] = {input, max};
    reflect(id);
    input.oninput = () => changed(id);
    input.onblur = () => {
      if (from(id) !== clamp(id, from(id))) setValue(id, from(id));
    };
    input.addEventListener('beforeinput', event => {
      if (event.inputType === 'insertText' && event.data && !/^[0-9+-]+$/.test(event.data)) event.preventDefault();
    });
    const stepBy = by => setValue(id, from(id) + by * step);
    input.onkeydown = event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      stepBy(event.key === 'ArrowUp' ? 1 : -1);
    };
    for (const [offset, by] of [[3, 1], [11, -1]]) {
      const arrow = app.control(box, 'button', '', '', 106, offset, 13, 8);
      arrow.tabIndex = -1;
      arrow.setAttribute('aria-label', label + (by === 1 ? ' up' : ' down'));
      arrow.dataset.direction = by === 1 ? 'up' : 'down';
      arrow.onmousedown = event => { event.preventDefault(); input.focus(); };
      arrow.onclick = () => stepBy(by);
    }
  }
  form.onshow = () => {
    setValue('SImageHeight', app.s.before.height);
    setValue('SImageWidth', app.s.before.width);
  };
  app.control(form, 'button', '', 'Cancel', 144, 88, 75, 25).onclick = () => app.hide('Atributes');
  app.control(form, 'button', 'AtributesOK', 'OK', 224, 88, 75, 25).onclick = app.guard(() => {
    // ResizeBmp deliberately catches allocation/drawing failures in Unit5.pas.
    let resized;
    const emptySource = noBitmapPixels(app.s.before);
    try { resized = ResizeBmp(app.s.before, from('SImageWidth'), from('SImageHeight')); } catch { app.hide('Atributes'); return; }
    app.s.before = resized;
    const bmp = resized.width && resized.height ? encodeBMP(resized, { bits: 32, highByte: emptySource ? 255 : 0 }) : new Uint8Array();
    app.persist('data/temp.bmp', bmp);
    app.zmena(); app.hide('Atributes');
  });
  return form;
}
