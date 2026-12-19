import {legacyTextCell, prepareTextCell, textCellHasInk} from './textCell.mjs';
import {prepareClearType, paintClearType} from './clearType.mjs';
import {StrToInt, Round, clWindowText, colorString, colorValue, encodeBMP, decodeBMP, decodeAnsi, encodeAnsi} from './primitives.mjs';
import {TwndBinary} from './wndBinary.mjs';
import {TwndOutput} from './wndOutput.mjs';
import {saveProject, loadProject, projectText} from './project.mjs';
import {bindRangeTrackPaging} from '../../../../_runtime/swing-track.mjs';
import {bindWin32Memo} from '../../../../_runtime/win32-memo.mjs';

const desktop = document.querySelector('#desktop'), windows = {}, sourceImages = new Map();
const main = {}, fresh = {}, binary = new TwndBinary(), output = new TwndOutput();
const state = {name: '', source: '', comment: '', threshold: 127, inversion: false, step: 1, darkRatio: 100,
  size: 8, font: 'MS Sans Serif', color: clWindowText, bold: false, italic: false, useImage: false, background: '', fontChosen: false};
// The form's numeric fields and Panel2.Font can disagree after New Project.
const panelFont = {size: 8, bold: false, italic: false, underline: false, strikeout: false};
// TFontDialog owns a font separate from the panel/output font. Its
// accepted choice survives direct panel edits and project reloads.
const chosenFont = {family: 'MS Sans Serif', size: 8, style: 0, color: clWindowText, underline: false, strikeout: false};
let fontSharesDialog = false;
let source, binaryPreview, pictureTarget, layer = 1, outputCanvas, textMemo, generating = false;
const message = document.querySelector('#message');
function showError(error, caption = 'CaliGRAPH') {
  message.querySelector('.title').textContent = caption;
  message.querySelector('p').textContent = error.message ?? String(error);
  if (!message.open) message.showModal();
}
message.querySelector('button').onclick = () => message.close();
const guarded = fn => async (...args) => { try { await fn(...args); } catch (error) { showError(error); } };
const forms = await fetch('port/forms.json').then(r => { if (!r.ok) throw new Error('Resource forms not found'); return r.json(); });

function element(tag, parent, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  parent.append(e); return e;
}
function position(e, data) {
  Object.assign(e.style, {left: `${data.Left ?? 0}px`, top: `${data.Top ?? 0}px`, width: `${data.Width ?? 0}px`, height: `${data.Height ?? 0}px`});
}
function render(data, parent, registry, prefix) {
  let e, input;
  if (data.type === 'TPageControl') {
    e = element('div', parent, undefined, 'control'); position(e, data);
    const tabs = element('div', e, undefined, 'tabs'); tabs.setAttribute('role', 'tablist');
    const pages = data.children.map((sheet, i) => {
      const button = element('button', tabs, sheet.Caption); button.setAttribute('role', 'tab');
      const page = element('div', e, undefined, 'page'); page.setAttribute('role', 'tabpanel');
      page.id = `${prefix}.${sheet.name}`; button.setAttribute('aria-controls', page.id);
      for (const child of sheet.children) render(child, page, registry, prefix);
      return {button, page};
    });
    pages.forEach(({button}, i) => button.onclick = () => pages.forEach((p, j) => { p.page.hidden = i !== j; p.button.setAttribute('aria-selected', String(i === j)); }));
    pages[0].button.click(); return;
  }
  if (data.type === 'TGroupBox') {
    e = element('div', parent, undefined, 'control group'); element('span', e, data.Caption, 'caption');
    e.setAttribute('role', 'group'); e.setAttribute('aria-label', data.Caption);
    for (const child of data.children) render(child, e, registry, prefix);
  } else if (data.type === 'TLabeledEdit') {
    e = element('div', parent, undefined, `control labelled${data.LabelPosition === 'lpLeft' ? ' left' : ''}`);
    const label = element('label', e, data['EditLabel.Caption']);
    input = element('input', e); label.htmlFor = `${prefix}.${data.name}`;
  } else if (data.type === 'TButton') e = input = element('button', parent, data.Caption, 'control');
  else if (data.type === 'TLabel') e = element('span', parent, data.Caption, 'control');
  else if (data.type === 'TMemo') e = input = element('textarea', parent, '', 'control');
  else if (data.type === 'TEdit') e = input = element('input', parent, undefined, 'control');
  else if (data.type === 'TComboBox') { e = input = element('select', parent, undefined, 'control'); element('option', e, '-------------------------'); }
  else if (data.type === 'TTrackBar') {
    e = input = element('input', parent, undefined, 'control'); e.type = 'range'; e.min = data.Min ?? 0; e.max = data.Max ?? 10; e.step = 1; e.value = data.Position ?? 0;
  } else if (data.type === 'TCheckBox') {
    e = element('label', parent, undefined, 'control'); input = element('input', e); input.type = 'checkbox'; e.append(data.Caption);
  } else if (data.type === 'TPanel') e = element('div', parent, data.Caption, 'control panel');
  else if (data.type === 'TProgressBar') { e = input = element('progress', parent, undefined, 'control'); e.max = 100; e.value = 0; }
  else if (data.type === 'TStatusBar') e = element('div', parent, '', 'control panel');
  else return;
  position(e, data);
  const control = input || e; registry[data.name] = control;
  control.id = `${prefix}.${data.name}`; control.setAttribute('aria-label', data['EditLabel.Caption'] ?? data.Caption ?? data.name);
  if (data.Text !== undefined && data.type !== 'TTrackBar') control.value = data.Text;
  if (data.ReadOnly) control.readOnly = true;
  if (data.MaxLength) control.maxLength = data.MaxLength;
  if (data.Enabled === false) {
    if ('disabled' in control) control.disabled = true;
    else control.classList.add('disabled');
  }
}
function makeWindow(data, name, registry, modal = false) {
  const outer = element(modal ? 'dialog' : 'section', modal ? document.body : desktop, undefined, 'window');
  outer.id = name; outer.setAttribute('aria-label', data.Caption);
  if (!modal) {
    Object.assign(outer.style, {left: `${Math.max(0, data.Left - 164)}px`, top: `${Math.max(0, data.Top - 80)}px`, zIndex: name === 'wndMain' ? '100' : String(++layer)});
    outer.hidden = name !== 'wndMain';
  }
  const title = element('div', outer, data.Caption, 'title'), close = element('button', title, '×', 'close'); close.setAttribute('aria-label', 'Close');
  close.onclick = () => name === 'wndMain' ? exit() : modal ? outer.close() : outer.hidden = true;
  const client = element('div', outer, undefined, 'client');
  const width = data.ClientWidth ?? data.Width - 8, height = data.ClientHeight ?? data.Height - 27;
  Object.assign(client.style, {width: `${width}px`, height: `${height}px`});
  if (name === 'wndMain') { const menu = makeMenu(data.children.find(c => c.type === 'TMainMenu')); title.after(menu); }
  if (registry) for (const child of data.children) render(child, client, registry, name);
  windows[name] = {outer, client, title};
  outer.addEventListener('pointerdown', () => { if (name !== 'wndMain') outer.style.zIndex = ++layer; });
  if (!modal) title.onpointerdown = event => {
    if (event.target === close) return;
    const left = outer.offsetLeft, top = outer.offsetTop, x = event.clientX, y = event.clientY;
    title.setPointerCapture(event.pointerId);
    title.onpointermove = e => { outer.style.left = `${Math.max(0, left + e.clientX - x)}px`; outer.style.top = `${Math.max(0, top + e.clientY - y)}px`; };
    title.onpointerup = () => { title.onpointermove = null; };
  };
  return client;
}
const shortcutNames = {16462: 'Ctrl+N', 16467: 'Ctrl+S', 16460: 'Ctrl+L', 49235: 'Ctrl+Alt+S', 16472: 'Ctrl+X', 116: 'F5', 117: 'F6', 118: 'F7', 119: 'F8'};
function makeMenu(data) {
  const menu = document.createElement('nav'); menu.className = 'menu'; menu.setAttribute('aria-label', 'Main menu');
  for (const group of data.children) {
    const details = element('details', menu), summary = element('summary', details, group.Caption), items = element('div', details, undefined, 'items');
    summary.onclick = () => menu.querySelectorAll('details').forEach(d => { if (d !== details) d.open = false; });
    for (const item of group.children) {
      if (item.Caption === '-') { element('hr', items); continue; }
      const button = element('button', items, item.Caption); main[item.name] = button;
      button.id = `wndMain.${item.name}`; button.disabled = item.Enabled === false;
      if (item.ShortCut) element('span', button, shortcutNames[item.ShortCut], 'key');
      button.onclick = guarded(() => { details.open = false; return handlers[item.OnClick]?.(); });
    }
  }
  return menu;
}
makeWindow(forms.wndMain, 'wndMain', main);
makeWindow(forms.wndNew, 'wndNew', fresh, true);
const newProjectDialog = windows.wndNew.outer;
const newProjectTabs = forms.wndNew.children.filter(data => Number.isInteger(data.TabOrder))
  .sort((a, b) => a.TabOrder - b.TabOrder).map(data => fresh[data.name]);
let newProjectFocus = newProjectTabs[0];
function focusNewProjectControl(control) {
  control.focus();
  if (control instanceof HTMLInputElement) control.select();
}
newProjectDialog.querySelector('.title .close').tabIndex = -1;
newProjectDialog.addEventListener('focusin', event => {
  if (newProjectTabs.includes(event.target)) newProjectFocus = event.target;
});
newProjectDialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
  event.preventDefault();
  const index = newProjectTabs.indexOf(newProjectFocus);
  const next = (index + (event.shiftKey ? -1 : 1) + newProjectTabs.length) % newProjectTabs.length;
  focusNewProjectControl(newProjectTabs[next]);
});
newProjectDialog.addEventListener('cancel', event => event.preventDefault());
for (const name of ['wndSource', 'wndBinary', 'wndOutput', 'wndText', 'wndAbout']) {
  const client = makeWindow(forms[name], name);
  if (name === 'wndText') { client.classList.add('text-client'); textMemo = element('textarea', client); textMemo.id = 'textMemo'; textMemo.setAttribute('aria-label', 'Text'); }
  else { client.classList.add('image-client'); const canvas = element('canvas', client); canvas.id = `${name}Canvas`; canvas.width = parseInt(client.style.width); canvas.height = parseInt(client.style.height); if (name === 'wndOutput') outputCanvas = canvas; }
}
const memoEditor = bindWin32Memo(textMemo);
function blit(canvas, image) {
  canvas.width = image.width; canvas.height = image.height;
  canvas.getContext('2d').putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
}
function displayPicture(name, image) {
  const client = windows[name].client;
  client.style.backgroundColor = image.nonBitmap ? '#f0f0f0' : '';
  blit(client.querySelector('canvas'), image);
}
function resizeWindow(name, {width, height, nonBitmap}) {
  // The executable assigns outer Width/Height = image + (6, 24), not
  // ClientWidth/ClientHeight. At 96 DPI these are the captured Win32 insets.
  const [dx, dy] = name === 'wndText' ? [10, 15] : [0, 5];
  const minWidth = nonBitmap && (name === 'wndSource' || name === 'wndBinary') ? 130 : 1;
  const w = Math.max(minWidth, width - dx), h = Math.max(1, height - dy);
  Object.assign(windows[name].client.style, {width: `${w}px`, height: `${h}px`});
  if (name === 'wndBinary') binary.viewport = {width: w, height: h};
}
function show(name) { const w = windows[name]; w.outer.hidden = !w.outer.hidden; if (!w.outer.hidden) w.outer.style.zIndex = ++layer; }
function drawBinary() {
  if (binaryPreview) displayPicture('wndBinary', binaryPreview);
  else if (binary.image) displayPicture('wndBinary', binary.composite());
}
function fontCSS() {
  const generic = /Courier/i.test(state.font) ? 'monospace' : /Palatino|Times/i.test(state.font) ? 'serif' : 'sans-serif';
  return `${panelFont.italic ? 'italic ' : ''}${panelFont.bold ? 'bold ' : ''}${Round(panelFont.size * 96 / 72)}px "${state.font.replaceAll('"', '')}", ${generic}`;
}
function preview() { main.Panel2.style.font = fontCSS(); main.Panel2.style.color = colorString(state.color); main.Panel2.style.textDecoration = `${panelFont.underline ? 'underline ' : ''}${panelFont.strikeout ? 'line-through' : ''}`; }
function enableProject() {
  for (const [name, control] of Object.entries(main)) {
    if (['CheckBox2', 'Button7', 'LabeledEdit8', 'SaveOutput1'].includes(name)) continue;
    if ('disabled' in control) control.disabled = false;
    control.classList.remove('disabled');
  }
  main.CheckBox2.disabled = true;
  main.Panel2.classList.add('disabled');
}
function refreshZones(rebuild = true) {
  if (rebuild) {
    main.ComboBox1.replaceChildren(); element('option', main.ComboBox1, '--------------------------------');
    binary.zones.forEach((_, i) => element('option', main.ComboBox1, `Zone ${i + 1}`));
  }
  main.ComboBox1.selectedIndex = 0;
}
async function whileLoadingPicture(action) {
  const wasBusy = generating;
  generating = desktop.inert = windows.wndNew.outer.inert = true;
  try { return await action(); }
  finally {
    generating = desktop.inert = windows.wndNew.outer.inert = wasBusy;
  }
}
function threshold() {
  return whileLoadingPicture(async () => {
    let image = sourceImages.get(state.source);
    if (!image && fresh.file?.name === state.source) image = await readPicture(fresh.file);
    if (!image) {
      const bytes = await storedSource(state.source);
      if (!bytes) throw new Error(`Cannot open file "${state.source}". The system cannot find the file specified`);
      image = await decodePicture(state.source, bytes); sourceImages.set(state.source, image);
    }
    if (image.nonBitmap) {
      binaryPreview = image; drawBinary();
      throw new Error('Can only modify an image if it contains a bitmap.');
    }
    let lastFrame = performance.now();
    for (const progress of binary.thresholdChunks(image, state.threshold, state.inversion)) {
      main.ProgressBar1.value = progress;
      if (performance.now() - lastFrame > 25) { await new Promise(requestAnimationFrame); lastFrame = performance.now(); }
    }
    binaryPreview = undefined; drawBinary();
  });
}
const db = new Promise((resolve, reject) => {
  const request = indexedDB.open('CaliGRAPH', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('images');
  request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
});
async function storedImage(name, bytes) {
  const database = await db;
  return new Promise((resolve, reject) => {
    const tx = database.transaction('images', bytes ? 'readwrite' : 'readonly'), store = tx.objectStore('images');
    const request = bytes ? store.put(bytes, name) : store.get(name);
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
async function storedSource(path) {
  const bytes = await storedImage(path);
  const filename = path.split(/[\\/]/).at(-1);
  // The CGP retains its Windows path, but uploaded files are stored by name.
  return bytes ?? (filename !== path ? storedImage(filename) : undefined);
}
const rasterTypes = new Map([['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg']]);
async function decodePicture(name, bytes, bitmapOnly = false) {
  const extension = name.split('.').at(-1).toLowerCase();
  if (extension === 'bmp') return decodeBMP(bytes);
  const type = rasterTypes.get(extension);
  if (type) {
    const bitmap = await createImageBitmap(new Blob([bytes], {type}));
    try {
      const {width, height} = bitmap;
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, width, height);
    } finally { bitmap.close(); }
  }
  if (!['ico', 'wmf', 'emf'].includes(extension)) throw new Error(`Unknown picture file extension (.${extension})`);
  if (bitmapOnly) throw new Error('Can only modify an image if it contains a bitmap');
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  let picture;
  if (extension === 'ico') {
    const {decodeVclIcon} = await import('../../ComputatorVision/port/icon.mjs');
    picture = decodeVclIcon(buffer);
  } else {
    const {decodeVclMetafile} = await import('../../ComputatorVision/port/metafile.mjs');
    picture = await decodeVclMetafile(buffer, `.${extension}`);
  }
  if (picture.drawError) throw new Error(picture.drawError);
  const {width, height, pixels} = picture;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i++) {
    const color = pixels[i], p = i * 4;
    data[p] = color & 255;
    data[p + 1] = color >>> 8 & 255;
    data[p + 2] = color >>> 16 & 255;
    data[p + 3] = 255;
  }
  return {width, height, data, nonBitmap: true};
}
async function readPicture(file, {keepRejected = false, bitmapOnly = false} = {}) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Keep the selected file available for Set/Invert even if decoding fails.
  if (keepRejected) {
    await storedImage(file.name, bytes);
    sourceImages.delete(file.name);
  }
  const image = await decodePicture(file.name, bytes, bitmapOnly);
  if (!keepRejected) await storedImage(file.name, bytes);
  sourceImages.set(file.name, image); return image;
}
function pickPicture(target) { pictureTarget = target; document.querySelector('#pictureFile').value = ''; document.querySelector('#pictureFile').click(); }
document.querySelector('#pictureFile').onchange = guarded(async event => {
  const file = event.target.files[0]; if (!file) return;
  if (pictureTarget === 'new') {
    // New Project's picker only records a filename; decoding happens on OK.
    fresh.Edit1.value = file.name; fresh.file = file; state.source = file.name; return;
  }
  if (pictureTarget === 'source') {
    // Button4Click commits the path before TPicture.LoadFromFile. A rejected
    // source leaves the displayed raster and window sizes unchanged.
    state.source = file.name; main.LabeledEdit2.value = state.source;
    await whileLoadingPicture(async () => {
      source = await readPicture(file, {keepRejected: true});
      displayPicture('wndSource', source);
      resizeWindow('wndSource', source);
      resizeWindow('wndBinary', source);
      await threshold();
    });
  } else { await readPicture(file, {bitmapOnly: true}); state.background = file.name; main.LabeledEdit8.value = file.name; }
});
function numeric(control, min, max, empty, changed, dashZero = false) {
  control.oninput = guarded(() => {
    if (control.value === '' && empty !== null) control.value = String(empty);
    if (dashZero && control.value === '-') control.value = '0';
    const n = Math.max(min, Math.min(max, StrToInt(control.value)));
    if (n !== StrToInt(control.value)) control.value = String(n);
    changed(n);
  });
}
function bindBinaryTrackbar(input, changed) {
  const pageStep = 2;
  const steps = new Map([
    ['ArrowLeft', -1], ['ArrowUp', -1], ['ArrowRight', 1], ['ArrowDown', 1],
    ['PageUp', -pageStep], ['PageDown', pageStep],
    ['Home', Number(input.min) - Number(input.max)], ['End', Number(input.max) - Number(input.min)],
  ]);
  const move = delta => {
    const previous = input.value;
    input.value = Number(previous) + delta;
    if (input.value !== previous) input.dispatchEvent(new Event('input', {bubbles: true}));
  };
  input.oninput = changed;
  bindRangeTrackPaging(input, {trackStep: pageStep});
  input.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !steps.has(event.key)) return;
    event.preventDefault();
    move(steps.get(event.key));
  });
  let wheelDelta = 0;
  input.addEventListener('wheel', event => {
    if (!event.deltaY || document.activeElement !== input || input.disabled || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey || event.buttons) return;
    event.preventDefault();
    const units = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 40
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 120 : 1;
    wheelDelta += event.deltaY * units;
    const notches = Math.trunc(wheelDelta / 120);
    wheelDelta -= notches * 120;
    if (notches) move(notches);
  }, {passive: false});
}
numeric(main.Edit1, -90, 90, 0, n => { main.TrackBar1.value = n; if (main.ComboBox1.selectedIndex > 0) binary.angles[main.ComboBox1.selectedIndex - 1] = n; });
numeric(main.Edit2, 0, 255, null, n => { state.threshold = n; main.TrackBar2.value = n; }, true);
numeric(main.LabeledEdit4, 1, 50, 1, n => state.step = n);
numeric(main.LabeledEdit5, 0, 100, 1, n => state.darkRatio = n);
numeric(main.LabeledEdit6, 1, 72, 1, n => { state.size = panelFont.size = n; preview(); });
bindBinaryTrackbar(main.TrackBar1, () => {
  main.Edit1.value = main.TrackBar1.value;
  if (main.ComboBox1.selectedIndex > 0) binary.angles[main.ComboBox1.selectedIndex - 1] = +main.TrackBar1.value;
});
bindBinaryTrackbar(main.TrackBar2, () => {
  state.threshold = +main.TrackBar2.value;
  main.Edit2.value = main.TrackBar2.value;
});
main.ComboBox1.onchange = () => {
  binary.selected = main.ComboBox1.selectedIndex; binary.showZones(binary.selected); drawBinary();
  main.Edit1.value = main.TrackBar1.value = binary.selected ? binary.angles[binary.selected - 1] : 90;
};
for (const [name, field, bit, other] of [['CheckBox3', 'bold', 1, 2], ['CheckBox4', 'italic', 2, 1]]) main[name].onchange = () => {
  state[field] = main[name].checked;
  const oldStyle = (panelFont.bold ? 1 : 0) | (panelFont.italic ? 2 : 0) | (panelFont.underline ? 4 : 0) | (panelFont.strikeout ? 8 : 0);
  const style = state[field] ? oldStyle === other ? 3 : bit : oldStyle === 3 ? other : 0;
  Object.assign(panelFont, {bold: !!(style & 1), italic: !!(style & 2), underline: false, strikeout: false}); preview();
};
const binaryCanvas = document.querySelector('#wndBinaryCanvas');
const coordinates = e => { const rect = binaryCanvas.getBoundingClientRect(); return {x: Math.trunc(e.clientX - rect.left), y: Math.trunc(e.clientY - rect.top)}; };
let binaryPointer = null, binaryButtons = 0;
binaryCanvas.oncontextmenu = e => e.preventDefault();
function pressZone(e) {
  const {x, y} = coordinates(e), changed = binary.mouseDown(x, y);
  main.ComboBox1.selectedIndex = 0;
  const zone = binary.vertexZone || binary.moving;
  main.LabeledEdit3.value = binary.moving || '';
  main.Edit1.value = main.TrackBar1.value = zone ? binary.angles[zone - 1] : 90;
  if (changed) { refreshZones(); output.dirty = true; }
  drawBinary();
}
function releaseZone() {
  binary.mouseUp();
  main.LabeledEdit3.value = '';
  main.Edit1.value = main.TrackBar1.value = 90;
  drawBinary();
}
function updateZoneButtons(e) {
  // Pointer Events deliver intermediate mouse buttons as changes in the
  // mask, while the original runs its down or up handler for every button.
  const added = e.buttons & ~binaryButtons;
  const released = binaryButtons & ~e.buttons;
  binaryButtons = e.buttons;
  for (let bits = released; bits; bits &= bits - 1) releaseZone();
  for (let bits = added; bits; bits &= bits - 1) pressZone(e);
  return added || released;
}
binaryCanvas.onpointerdown = guarded(e => {
  if (!source || generating || binaryPointer !== null) return;
  binaryPointer = e.pointerId;
  binaryCanvas.setPointerCapture(e.pointerId);
  updateZoneButtons(e);
});
binaryCanvas.onpointermove = guarded(e => {
  if (!source || generating) return;
  if (binaryPointer === e.pointerId && updateZoneButtons(e)) return;
  const {x, y} = coordinates(e);
  if (binary.mouseMove(x, y)) { output.dirty = true; main.LabeledEdit3.value = binary.vertexZone || binary.moving; drawBinary(); }
});
// A secondary mouse-up can end Chromium's capture before the final release.
window.addEventListener('pointerup', guarded(e => {
  if (binaryPointer !== e.pointerId) return;
  updateZoneButtons(e);
  binaryPointer = null;
}), true);
window.addEventListener('pointercancel', guarded(e => {
  if (binaryPointer !== e.pointerId) return;
  binaryPointer = null;
  binaryButtons = 0;
  releaseZone();
}), true);
function download(bytes, filename, type) {
  const url = URL.createObjectURL(new Blob([bytes], {type})), a = document.createElement('a');
  a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
let outputTextCells;
async function generate() {
  generating = true; desktop.inert = true;
  try {
    await prepareTextCell(state.font, panelFont.size);
    const textColor = colorString(state.color);
    const clearType = await prepareClearType(state.font, panelFont, textColor);
    main.SaveOutput1.disabled = false;
    outputCanvas.width = parseInt(windows.wndOutput.client.style.width); outputCanvas.height = parseInt(windows.wndOutput.client.style.height);
    const ctx = outputCanvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
    ctx.font = fontCSS(); ctx.textBaseline = 'alphabetic';
    const width = outputCanvas.width, height = outputCanvas.height;
    outputTextCells = {width, height, flags: new Uint8Array(width * height).fill(255)};
    const metrics = new Map();
    function extent(c) {
      if (!metrics.has(c)) {
        const patch = clearType?.(c);
        if (patch) {
          metrics.set(c, patch);
          return patch;
        }
        const m = ctx.measureText(c), ascent = Round(m.fontBoundingBoxAscent ?? panelFont.size * 1.1), descent = Round(m.fontBoundingBoxDescent ?? panelFont.size * .3);
        const fallback = {w: c === '\0' ? 0 : Round(m.width), h: ascent + descent, ascent};
        metrics.set(c, legacyTextCell(state.font, panelFont, c, fallback));
      }
      return metrics.get(c);
    }
    function textOut(c, x, y, w, h) {
      const cell = extent(c);
      if (cell.pixels) {
        if (!cell.pixels.length) return;
        const originX = x + cell.dx, originY = y + cell.dy;
        const patch = ctx.getImageData(originX, originY, cell.width, cell.pixels.length / cell.width);
        paintClearType(cell, patch, outputTextCells.flags, 0, 0, originX, originY, width, height);
        ctx.putImageData(patch, originX, originY);
        return;
      }
      const {ascent, rows, paintWidth = w} = cell;
      ctx.fillStyle = 'white'; ctx.fillRect(x, y, paintWidth, h); ctx.fillStyle = textColor;
      if (x < width && y < height) {
        for (let row = y; row < Math.min(y + h, height); row++)
          outputTextCells.flags.fill(0, row * width + x, row * width + Math.min(x + paintWidth, width));
      }
      if (rows) {
        for (let row = 0; row < rows.length; row++)
          for (let col = 0; col < paintWidth; col++)
            if (textCellHasInk(rows[row], col)) ctx.fillRect(x + col, y + row, 1, 1);
        return;
      }
      ctx.fillText(c, x, y + ascent);
      if (panelFont.underline) ctx.fillRect(x, y + extent(c).ascent + 1, w, 1);
      if (panelFont.strikeout) ctx.fillRect(x, y + Round(h / 2), w, 1);
    }
    let lastFrame = performance.now();
    for (const progress of output.generate(binary, memoEditor.read(), StrToInt(main.LabeledEdit4.value), StrToInt(main.LabeledEdit5.value), () => StrToInt(main.LabeledEdit7.value), extent, textOut, outputCanvas)) {
      main.ProgressBar1.value = Math.max(0, Math.min(100, progress));
      if (performance.now() - lastFrame > 25) { await new Promise(requestAnimationFrame); lastFrame = performance.now(); }
    }
  } finally { generating = false; desktop.inert = false; }
}
function exit() { for (const {outer} of Object.values(windows)) outer.hidden = true; }
const projectPrefix = 'CaliGRAPH/';
function storedProjects() {
  return Object.keys(localStorage).filter(key => key.startsWith(projectPrefix) && /\.cgp$/i.test(key))
    .map(key => key.slice(projectPrefix.length));
}
function storedProjectName(filename) {
  const names = storedProjects(), folded = filename.toLowerCase();
  return names.find(name => name === filename) ?? names.find(name => name.toLowerCase() === folded);
}
const projectLoadDialog = document.querySelector('#loadDialog');
const projectLoadField = projectLoadDialog.querySelector('[name=filename]');
const projectLoadList = projectLoadDialog.querySelector('[name=projects]');
let previousProjectName = '';
const outputSaveDialog = document.querySelector('#saveDialog');
const outputSaveField = outputSaveDialog.querySelector('[name=filename]');
const outputSaveType = outputSaveDialog.querySelector('select');
let previousOutputName = '';
const handlers = {
  NewProject1Click: () => {
    const control = newProjectFocus;
    newProjectDialog.showModal();
    focusNewProjectControl(control);
  },
  SaveProject1Click: () => {
    const bytes = saveProject(state, binary, memoEditor.read(), main.LabeledEdit7.value);
    localStorage.setItem(projectPrefix + state.name + '.cgp', decodeAnsi(bytes));
    download(bytes, `${state.name}.cgp`, 'application/octet-stream'); showError('Project was successfuly saved...', 'Saving');
  },
  LoadProject1Click: () => {
    projectLoadList.replaceChildren();
    for (const name of storedProjects()) element('option', projectLoadList, name);
    projectLoadField.value = previousProjectName.replace(/\.cgp$/i, '');
    projectLoadDialog.returnValue = '';
    projectLoadDialog.showModal();
    projectLoadField.focus();
  },
  SaveOutput1Click: () => {
    // The reference Windows chooser hides the tested registered suffixes.
    outputSaveField.value = previousOutputName.replace(/^(.+)\.(?:bmp|png|jpe?g)$/i, '$1');
    outputSaveType.selectedIndex = 0;
    outputSaveDialog.returnValue = '';
    outputSaveDialog.showModal();
  },
  Exit1Click: exit,
  Sourceimage1Click: () => show('wndSource'), Binaryimage1Click: () => show('wndBinary'),
  Output1Click: () => show('wndText'), Output2Click: () => show('wndOutput'), About1Click: () => show('wndAbout'),
  Button1Click: () => {
    if (!main.ComboBox1.selectedIndex) return;
    binary.deleteSelected(main.ComboBox1.selectedIndex); main.ComboBox1.remove(main.ComboBox1.options.length - 1); main.ComboBox1.selectedIndex = 0; drawBinary();
  },
  Button2Click: () => { binary.showZones(main.ComboBox1.selectedIndex); drawBinary(); },
  Button3Click: () => { binary.hideZones(); drawBinary(); },
  Button4Click: () => pickPicture('source'), Button5Click: threshold,
  Button6Click: () => { state.inversion = !state.inversion; return threshold(); },
  Button7Click: () => pickPicture('background'),
  Button8Click: () => {
    const dialog = document.querySelector('#fontDialog');
    const f = dialog.querySelector('form').elements;
    f.family.value = chosenFont.family;
    f.size.value = chosenFont.size;
    f.style.selectedIndex = chosenFont.style;
    f.color.value = colorString(chosenFont.color);
    f.underline.checked = chosenFont.underline;
    f.strikeout.checked = chosenFont.strikeout;
    dialog.returnValue = ''; dialog.showModal();
  },
  Button9Click: () => document.querySelector('#fontColor').click(), Button10Click: generate,
};
for (const data of forms.wndMain.children) wire(data);
function wire(data) {
  if (data.OnClick && main[data.name] && data.type !== 'TMenuItem') main[data.name].onclick = guarded(() => handlers[data.OnClick]?.());
  data.children.forEach(wire);
}
fresh.Button1.onclick = () => pickPicture('new');
fresh.Button3.onclick = () => newProjectDialog.close();
fresh.Button2.onclick = guarded(async () => {
  if (!fresh.LabeledEdit1.value || !fresh.Edit1.value) return;
  state.name = fresh.LabeledEdit1.value; state.comment = fresh.Edit2.value;
  state.source = fresh.Edit1.value;
  main.LabeledEdit1.value = state.name; main.LabeledEdit2.value = state.source; main.Memo1.value = state.comment;
  Object.assign(state, {step: 1, darkRatio: 100, useImage: false, bold: false, italic: false, size: 8});
  enableProject();
  source = await readPicture(fresh.file);
  displayPicture('wndSource', source);
  for (const name of ['wndSource', 'wndBinary', 'wndText', 'wndOutput']) resizeWindow(name, source);
  await threshold(); newProjectDialog.close();
});
async function openProject(bytes, filename) {
  const project = loadProject(bytes);
  if (project.validation !== undefined) { main.LabeledEdit1.value = project.validation; return; }
  // 0046d2d1 opens <project.name>.cgp for text, rather than the selected INI file.
  const textName = project.state.name + '.cgp';
  if (filename.toLowerCase() !== textName.toLowerCase()) {
    const storedName = storedProjectName(textName);
    const textFile = storedName === undefined ? null : localStorage.getItem(projectPrefix + storedName);
    if (textFile === null) throw new Error('File not found');
    project.text = projectText(encodeAnsi(textFile));
  }
  Object.assign(state, project.state); Object.assign(panelFont, {size: state.size, bold: state.bold, italic: state.italic, underline: false, strikeout: false});
  fontSharesDialog = false;
  binary.zones = project.zones; binary.angles = project.angles;
  enableProject();
  main.LabeledEdit1.value = state.name; main.LabeledEdit2.value = state.source; main.Memo1.value = state.comment;
  main.TrackBar2.value = main.Edit2.value = state.threshold;
  main.LabeledEdit4.value = Math.max(1, Math.min(50, state.step)); main.LabeledEdit5.value = Math.max(0, Math.min(100, state.darkRatio));
  main.LabeledEdit6.value = state.size = panelFont.size = Math.max(1, Math.min(72, state.size)); main.LabeledEdit7.value = project.zoneFill;
  main.CheckBox3.checked = state.bold; main.CheckBox4.checked = state.italic; main.LabeledEdit8.value = state.background;
  memoEditor.reset(project.text); textMemo.setSelectionRange(0, 0); refreshZones(); preview();
  await whileLoadingPicture(async () => {
    const imageBytes = await storedSource(state.source);
    if (!imageBytes) throw new Error(`Cannot open file "${state.source}". The system cannot find the file specified`);
    source = await decodePicture(state.source, imageBytes);
    sourceImages.set(state.source, source);
    displayPicture('wndSource', source);
    for (const name of ['wndSource', 'wndBinary', 'wndText', 'wndOutput']) resizeWindow(name, source);
    await threshold();
  });
}
document.querySelector('#projectFile').onchange = guarded(async event => {
  const file = event.target.files[0];
  if (!file) return;
  previousProjectName = file.name;
  await openProject(new Uint8Array(await file.arrayBuffer()), file.name);
});
projectLoadList.onchange = () => { projectLoadField.value = projectLoadList.value; };
document.querySelector('#browseProject').onclick = () => {
  projectLoadDialog.close('cancel'); const input = document.querySelector('#projectFile'); input.value = ''; input.click();
};
projectLoadDialog.querySelector('form').addEventListener('submit', guarded(async event => {
  if (event.submitter?.value !== 'ok') return;
  event.preventDefault();
  const typed = projectLoadField.value.trim();
  if (!typed) { projectLoadField.focus(); return; }
  const requested = typed.replace(/^"([^"]+)"$/, '$1');
  const filename = storedProjectName(requested);
  const saved = filename === undefined ? null : localStorage.getItem(projectPrefix + filename);
  if (saved === null) {
    showError(`${requested}\r\nFile not found.\r\nCheck the file name and try again.`, 'Open');
    message.addEventListener('close', () => projectLoadField.focus(), {once: true});
    return;
  }
  previousProjectName = filename;
  projectLoadDialog.close('ok');
  await openProject(encodeAnsi(saved), filename);
}));
document.querySelector('#fontDialog').addEventListener('close', guarded(() => {
  const dialog = document.querySelector('#fontDialog'); if (dialog.returnValue !== 'ok') return;
  const f = dialog.querySelector('form').elements;
  const {family, size, style, color, underline, strikeout} = Object.assign(chosenFont, {
    family: f.family.value, size: Math.max(1, Math.min(72, StrToInt(f.size.value))), style: f.style.selectedIndex,
    color: f.color.value === colorString(chosenFont.color) ? chosenFont.color : colorValue(f.color.value),
    underline: f.underline.checked, strikeout: f.strikeout.checked
  });
  const effects = underline || strikeout, bold = [1, 3].includes(style), italic = [2, 3].includes(style);
  Object.assign(state, {font: family, size, bold: !effects && bold, italic: !effects && italic, color, fontChosen: true});
  Object.assign(panelFont, {size, bold, italic, underline, strikeout});
  fontSharesDialog = true;
  main.LabeledEdit6.value = state.size; main.CheckBox3.checked = state.bold; main.CheckBox4.checked = state.italic; preview();
}));
document.querySelector('#fontColor').onchange = guarded(e => {
  state.color = colorValue(e.target.value); preview();
  // Button9Click dereferences FFont (nil until Choose font or Load Project).
  if (!state.fontChosen) throw new Error('Access violation');
  if (fontSharesDialog) chosenFont.color = state.color;
});
const outputName = () => outputSaveField.value.replace(/[. ]+$/, '');
outputSaveDialog.querySelector('form').addEventListener('submit', event => {
  if (event.submitter?.value !== 'ok' || outputName()) return;
  event.preventDefault();
  outputSaveField.focus();
});
outputSaveDialog.addEventListener('close', guarded(async () => {
  if (outputSaveDialog.returnValue !== 'ok') return;
  let filename = outputName(); if (!filename) return;
  const extension = filename.match(/\.([^.]+)$/)?.[1].toLowerCase();
  const format = outputSaveType.value || extension;
  const type = rasterTypes.get(format);
  if (type && rasterTypes.get(extension) !== type)
    filename = filename.replace(/\.(?:bmp|dib|ico|wmf|emf|png|jpe?g)$/i, '') + '.' + format;
  previousOutputName = filename;
  if (main.CheckBox2.checked) return;
  if (type) {
    const blob = await new Promise(resolve => outputCanvas.toBlob(resolve, type, 0.95));
    if (blob?.type !== type) throw new Error('Unable to encode ' + filename);
    download(blob, filename, type);
    return;
  }
  const ctx = outputCanvas.getContext('2d');
  const {width, height} = outputCanvas;
  const {data} = ctx.getImageData(0, 0, width, height);
  if (outputTextCells?.width === width && outputTextCells.height === height)
    for (let i = 0; i < outputTextCells.flags.length; i++) data[i * 4 + 3] = outputTextCells.flags[i];
  // The legacy filters retain the native bitmap bytes and filename behavior.
  download(encodeBMP({width, height, data}, 32), filename, 'application/octet-stream');
}));
document.addEventListener('keydown', guarded(event => {
  if (document.querySelector('dialog[open]') || generating) return;
  let name;
  if (event.ctrlKey) name = {n: 'NewProject1', l: 'LoadProject1', s: event.altKey ? 'SaveOutput1' : 'SaveProject1', x: 'Exit1'}[event.key.toLowerCase()];
  else name = {F5: 'Sourceimage1', F6: 'Binaryimage1', F7: 'Output1', F8: 'Output2'}[event.key];
  if (name) { event.preventDefault(); if (!main[name].disabled) main[name].click(); }
}));
preview();
try {
  const [about, splash] = await Promise.all(['about.bmp', 'splash.bmp'].map(async path => decodeBMP(new Uint8Array(await fetch(`app/${path}`).then(r => { if (!r.ok) throw new Error(`Cannot open file "${path}"`); return r.arrayBuffer(); })))));
  blit(document.querySelector('#wndAboutCanvas'), about);
  const splashWindow = element('div', document.body); splashWindow.id = 'splash';
  splashWindow.style.width = `${splash.width}px`; splashWindow.style.height = `${splash.height}px`;
  const canvas = element('canvas', splashWindow); blit(canvas, splash); windows.wndMain.outer.hidden = true;
  let alpha = 5; splashWindow.style.opacity = alpha / 255;
  const timer = setInterval(() => { if (alpha < 246) alpha += 10; splashWindow.style.opacity = alpha / 255; }, 50);
  setTimeout(() => { clearInterval(timer); splashWindow.remove(); windows.wndMain.outer.hidden = false; }, 3000);
} catch (error) { showError(error); }
