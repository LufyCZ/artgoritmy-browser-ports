// Port of Form1.cs (+ Form1.Designer.cs layout, built in index.html/style.css)
import { Words } from './Words.js';
import { bindWordText } from './WordText.js';
import { encodePNG } from './png.js';
import { decodeBitmap } from './BitmapImport.js';
import { BmpZeroMaskError } from './BmpImport.js';
import { fitPreview, previewPixels } from './Preview.js';
import { fontFamilies } from './FontFamilies.js';
import { bindFontPicker } from './FontPicker.js';
import { bindUpDown } from '../../../../_runtime/winforms-updown.mjs';
import { premultiply, reciprocalAlpha, straight } from './Alpha.js';
import { drawArialStamp, loadArialStamps } from './ArialStamps.js';

const $ = id => document.getElementById(id);
const DPI = 96;
const SUBPIXELS = 3;
let selectedFont, fontSizeVal, bgAlphaVal, wordText;

// Bitmap = { width, height, data: Uint8Array RGBA, non-premultiplied (like Format32bppArgb) }
function newBitmap(w, h) { return { width: w, height: h, data: new Uint8Array(w * h * 4) }; }

let img = null, defImg = null, defSize = { Width: 0, Height: 0 }, words = null;
let cancelPending = false, busy = false;

export function msgBox(text, title, icon) {
  const box = $('msgbox');
  return new Promise(res => {
    $('mbTitle').textContent = title; $('mbText').textContent = text;
    $('mbIcon').className = 'icon ' + icon;
    box.addEventListener('close', () => { box.hidden = true; res(); }, { once: true });
    box.hidden = false;
    box.showModal();
  });
}

function wrapTabOrder(panel) {
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
    const stops = [...panel.querySelectorAll('button,input,textarea')].filter(el => el.tabIndex >= 0 && !el.disabled);
    const index = stops.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    // Let focus transfer without Chromium selecting the whole numeric edit.
    stops[(index + (event.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  });
}

function init() {
  selectedFont = bindFontPicker($('cbFonts'), $('fontArrow'), $('fontList'), fontFamilies);
  fontSizeVal = bindUpDown($('nudFontSize').parentElement, 1, 100, 14).integer;
  bgAlphaVal = bindUpDown($('nudBgAlpha').parentElement, 0, 255, 60).integer;
  wordText = bindWordText($('edWords'));
  wrapTabOrder($('panel1'));
  const message = $('msgbox');
  message.addEventListener('pointerdown', event => {
    if (event.target !== $('mbOk')) event.preventDefault();
  });
  message.addEventListener('keydown', event => {
    if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) event.preventDefault();
  });
  const field = $('saveName');
  field.addEventListener('input', () => field.setCustomValidity(''));
  $('saveDialog').querySelector('form').addEventListener('submit', event => {
    if (event.submitter === $('saveCancel')) return;
    const name = field.value.trim();
    if (!name || /[<>:"/\\|?*\x00-\x1f]/.test(name) || !name.replace(/\.+$/, '')) {
      event.preventDefault();
      field.setCustomValidity('Neplatný název souboru.');
      field.reportValidity();
    }
  });
  ShowProgress(false, 0);
  $('btnOpenFile').onclick = btnOpenFile_Click;
  $('btnResample').onclick = btnResample_Click;
  $('btnSave').onclick = btnSave_Click;
  $('tsStop').onclick = tsStop_Click;
  $('chbBold').onchange = () => $('chbBold').parentNode.style.background = $('chbBold').checked ? '#cce4f7' : '#e1e1e1';
  window.addEventListener('resize', Form1_Resize);
  $('file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    await loadFile(f);
  };
}

function btnOpenFile_Click() { $('file').click(); }

async function loadFile(file) {
  let a;
  try { a = await decodeBitmap(file); }
  catch (error) {
    const message = error instanceof BmpZeroMaskError ? error.message : 'Parameter is not valid.';
    await msgBox(message, 'Wordizer', 'error');
    return;
  }
  img = a;
  defSize = { Width: img.width, Height: img.height };
  defImg = { width: a.width, height: a.height, data: (a.processingData ?? a.data).slice() };
  ReloadBackground();
}

function ReloadBackground() {
  if (!img) return;
  const pan = $('panImg');
  const [width, height] = fitPreview(img.width, img.height, pan.offsetWidth, pan.offsetHeight);
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  c.getContext('2d').putImageData(new ImageData(previewPixels(img, width, height), width, height), 0, 0);
  pan.querySelector('canvas')?.remove();
  pan.appendChild(c);
  centerPreview(pan);
}

function centerPreview(pan) {
  const c = pan.querySelector('canvas');
  if (!c) return;
  c.style.left = Math.max(0, Math.trunc((pan.clientWidth - c.width) / 2)) + 'px';
  c.style.top = Math.max(0, Math.trunc((pan.clientHeight - c.height) / 2)) + 'px';
}

function Form1_Resize() { ReloadBackground(); }

async function btnResample_Click() {
  if (img != null) {
    const family = selectedFont(), bold = $('chbBold').checked;
    const metrics = bold && family?.length === 3 ? family[2] : family?.[1];
    if (!metrics) {
      await msgBox('Zvolený formát písma není podporován, zvolte jiný formát', 'Chyba', 'error');
      return;
    }
    const f = makeFont(family[0], fontSizeVal(), bold, metrics);
    words = new Words(wordText());
    ShowProgress(true, 0);
    bgw_RunWorkerAsync(f);
  } else {
    await msgBox('Nejprve je třeba načíst obrázek!', 'Chyba', 'error');
  }
}

// System.Drawing.Font emulation (size in points, GraphicsUnit.Point)
function makeFont(family, size, bold, [em, cellAscent, lineSpacing]) {
  const emPx = Math.fround(size * DPI / 72);
  const css = (bold ? 'bold ' : '') + emPx + 'px "' + family + '"';
  return { family, bold, SizeInPoints: size, emPx, css,
    ascent: emPx * cellAscent / em, Height: Math.ceil(emPx * lineSpacing / em) };
}


async function ResampleImageAsync(f) {
  const arial = f.family === 'Arial' ? await loadArialStamps(f.SizeInPoints) : null;
  if (cancelPending) return null;
  const x = Math.trunc(f.SizeInPoints);
  const y = f.Height;
  const image = newBitmap(defSize.Width, defSize.Height);
  const cnt = (Math.trunc(image.height / y) + 1) * (Math.trunc(image.width / x) + 1) * 2;
  let prog = 0;
  let last = performance.now();
  const alpha = bgAlphaVal();
  const nj = Math.trunc(image.height / y) + 1, ni = Math.trunc(image.width / x) + 1;

  async function tick() {
    prog++;
    ReportProgress(Math.trunc((prog / cnt) * 100));
    if (performance.now() - last > 16) { await new Promise(r => setTimeout(r, 0)); last = performance.now(); }
    return cancelPending;
  }

  for (let j = 0; j < nj; j++) {
    for (let i = 0; i < ni; i++) {
      const c = GetPixelColor(i, j, x, y);
      SetPixelColor(image, i, j, x, y, [alpha, c[1], c[2], c[3]]);
      if (await tick()) return null;
    }
  }

  const M = Math.ceil(f.emPx), W = 3 * M + y, H = 3 * M + y;
  const sc = document.createElement('canvas'); sc.width = W * SUBPIXELS; sc.height = H;
  const sg = sc.getContext('2d', { willReadFrequently: true });
  sg.scale(SUBPIXELS, 1);
  for (let j = 0; j < nj; j++) {
    for (let i = 0; i < ni; i++) {
      const col = GetPixelColor(i, j, x, y);
      const letter = words.NextLetter;
      if (!arial || !drawArialStamp(image, arial, letter, f.bold, col, i * x, j * y))
        DrawString(image, sg, W, H, M, letter, f, col, i * x, j * y);
      if (await tick()) return null;
    }
  }
  return image;
}

// Graphics.DrawString(letter, f, brush, x, y) with default StringFormat: top-left anchored,
// text origin offset by em/6 (GDI+ left padding), baseline at y + cell ascent.
function DrawString(image, sg, W, H, M, s, f, col, px, py) {
  sg.clearRect(0, 0, W, H);
  sg.font = f.css; sg.textBaseline = 'alphabetic'; sg.fillStyle = '#fff';
  sg.fillText(s, M + f.emPx / 6, M + f.ascent);
  const d = sg.getImageData(0, 0, W * SUBPIXELS, H).data;
  const ox = px - M, oy = py - M;
  const sr = col[1], sgc = col[2], sb = col[3];
  for (let yy = 0; yy < H; yy++) {
    const iy = oy + yy; if (iy < 0 || iy >= image.height) continue;
    for (let xx = 0; xx < W; xx++) {
      const sample = (yy * W + xx) * SUBPIXELS * 4 + 3;
      if (!(d[sample] || d[sample + 4] || d[sample + 8])) continue;
      const ix = ox + xx; if (ix < 0 || ix >= image.width) continue;
      const o = (iy * image.width + ix) * 4, D = image.data;
      // GDI+ writes an opaque ClearType pixel wherever any subpixel is covered.
      // The untouched channels retain the premultiplied destination colour.
      const da = D[o + 3] / 255;
      D[o] = mix(sr, Math.round(D[o] * da), d[sample]);
      D[o + 1] = mix(sgc, Math.round(D[o + 1] * da), d[sample + 4]);
      D[o + 2] = mix(sb, Math.round(D[o + 2] * da), d[sample + 8]);
      D[o + 3] = 255;
    }
  }
}

function mix(src, dst, coverage) {
  return Math.round((src * coverage + dst * (255 - coverage)) / 255);
}

// returns [a, r, g, b]
function GetPixelColor(x, y, width, height) {
  let r = 0, g = 0, b = 0;
  const D = defImg.data;
  for (let j = y * height; j < y * height + height; j++) {
    for (let i = x * width; i < x * width + width; i++) {
      if (i < defImg.width && j < defImg.height) {
        const o = (j * defImg.width + i) * 4;
        r += D[o]; g += D[o + 1]; b += D[o + 2];
      }
    }
  }
  return [255, Math.trunc(r / (width * height)), Math.trunc(g / (width * height)), Math.trunc(b / (width * height))];
}

function SetPixelColor(bm, x, y, width, height, c) {
  for (let j = y * height; j < y * height + height; j++) {
    for (let i = x * width; i < x * width + width; i++) {
      if (i < defImg.width && j < defImg.height) {
        const o = (j * bm.width + i) * 4;
        bm.data[o] = c[1]; bm.data[o + 1] = c[2]; bm.data[o + 2] = c[3]; bm.data[o + 3] = c[0];
      }
    }
  }
}

function chooseSaveName() {
  const dialog = $('saveDialog'), field = $('saveName');
  dialog.returnValue = '';
  field.setCustomValidity('');
  field.value = '';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'save') return resolve(null);
    const name = field.value.trim();
    resolve(name.includes('.') && !name.endsWith('.') ? name : name + '.png');
  }, { once: true }));
}

async function btnSave_Click() {
  const filename = await chooseSaveName();
  if (filename === null) return;
  if (img == null) { await msgBox('Object reference not set to an instance of an object.', 'Wordizer', 'error'); return; }
  // SaveFileDialog filter: "PNG obrázek (*.png)|*.png"
  const blob = img.originalFormat ?? encodePNG(img.width, img.height, img.data, img);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  await msgBox('Uloženo', 'Uloženo', 'info');
}

function tsStop_Click() { cancelPending = true; }  // bgw.CancelAsync()

function ShowProgress(show, val) {
  $('tsProgress').value = val > 100 ? 100 : val;
  $('panel1').classList.toggle('disabled', show);
  for (const el of $('panel1').querySelectorAll('input,button,textarea')) el.disabled = show;
  const relayout = $('statusStrip1').hidden === show;
  $('statusStrip1').hidden = !show;
  $('tsPracuji').textContent = 'Pracuji... (' + val + '% hotovo)';
  if (!show) { /* nothing */ }
  document.body.classList.toggle('showStrip', show);
  if (relayout) centerPreview($('panImg'));
}

function ReportProgress(p) { ShowProgress(true, p); }  // bgw_ProgressChanged

async function bgw_RunWorkerAsync(f) {
  cancelPending = false; busy = true;
  let result = null, error = null;
  try { result = await ResampleImageAsync(f); } catch (ex) { error = ex; }   // bgw_DoWork
  busy = false;
  await bgw_RunWorkerCompleted(result, error);
}

async function bgw_RunWorkerCompleted(result, error) {
  ShowProgress(false, 0);
  if (error) {   // accessing e.Result rethrows -> unhandled exception dialog in the original
    await msgBox(error.message, 'Wordizer', 'error');
    ReloadBackground();
    return;
  }
  if (result != null) {
    // The native completion handler draws the worker bitmap onto a fresh transparent
    // bitmap. Its premultiply/unpremultiply conversion quantizes partial-alpha RGB.
    const data = result.data;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 255) continue;
      const reciprocal = reciprocalAlpha(alpha);
      for (let c = 0; c < 3; c++)
        data[i + c] = straight(premultiply(data[i + c], alpha), reciprocal);
    }
    img = result;
  }
  ReloadBackground();
}

init();
