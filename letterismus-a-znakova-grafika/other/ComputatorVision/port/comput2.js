import { state as s, version, homepage, zmena, ButtonCreateClick } from './Unit1.js';
import { FormColours } from './Unit2.js';
import { FormCharacters, densityLines } from './Unit3.js';
import { FormLevels } from './Unit4.js';
import { FormAtributes } from './Unit5.js';
import { FormHTMLsettings } from './Unit6.js';
import { FormScrollbar } from './Unit7.js';
import { FormAbout } from './Unit8.js';
import { ansi, blit, decodeOpenBMP, encode1250, htmlbarva, memoLines } from './runtime.js';
import { decodeVclJpeg, encodeJpegBitmap } from './jpeg.mjs';
import { decodeVclIcon } from './icon.mjs';
import { decodeVclMetafile } from './metafile.mjs';
import { choosePicture } from './OpenPictureDialog.js';
import { bindWin32Memo } from '../../../../_runtime/win32-memo.mjs';
const $ = id => document.getElementById(id), forms = {}, buttons = new Map();
let zIndex = 10, busy = false, closed = false, lastSaveName = 'noname.htm';
function caption(text) { $('caption').textContent = text; document.title = text; }
function guard(fn) {
  return async (...args) => { try { return await fn(...args); } catch (e) { await message(e.message); } };
}
function control(parent, tag, id, text, x, y, w, h) {
  const el = document.createElement(tag); if (id) el.id = id; el.textContent = text;
  Object.assign(el.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  parent.append(el); return el;
}
function form(name, width, height, title, modal = false) {
  const outer = document.createElement(modal ? 'dialog' : 'section');
  outer.id = 'Form' + name; outer.className = 'tool-window'; outer.hidden = true;
  outer.setAttribute('aria-label', title); outer.setAttribute('role', 'dialog');
  outer.style.width = width + 6 + 'px';
  const offsets = { Colours: [314, 145], Characters: [209, 32], Levels: [189, 214], Atributes: [200, 133], HTMLsettings: [193, 110], Scrollbar: [212, 151], About: [256, 229] };
  const [x, y] = offsets[name]; outer.style.left = Math.max(0, Math.min(x, innerWidth - width - 6)) + 'px'; outer.style.top = Math.max(0, Math.min(y, innerHeight - height - 30)) + 'px';
  const head = document.createElement('header'); head.textContent = title;
  const close = document.createElement('button'); close.className = 'close'; close.textContent = '×'; close.setAttribute('aria-label', 'Close ' + title); close.onclick = () => hide(name); head.append(close);
  const content = document.createElement('div'); content.className = 'form-content'; content.style.width = width + 'px'; content.style.height = height + 'px';
  outer.append(head, content); $('forms').append(outer); forms[name] = { outer, content, modal };
  let drag;
  head.onpointerdown = e => { if (e.target === close) return; drag = [e.clientX - outer.offsetLeft, e.clientY - outer.offsetTop]; head.setPointerCapture(e.pointerId); };
  head.onpointermove = e => { if (drag) { outer.style.left = Math.max(0, e.clientX - drag[0]) + 'px'; outer.style.top = Math.max(0, e.clientY - drag[1]) + 'px'; } };
  head.onpointerup = () => { drag = null; };
  outer.onpointerdown = () => { outer.style.zIndex = ++zIndex; };
  outer.addEventListener('focusin', event => {
    if (name === 'Scrollbar' && content.contains(event.target)) forms[name].lastFocus = event.target;
    if (name === 'Characters' || name === 'Scrollbar') content.onshow?.();
  });
  // No form button has Cancel=True in the DFM: Escape is not a Close command.
  outer.addEventListener('cancel', e => { e.preventDefault(); });
  return content;
}
function show(name) {
  const f = forms[name]; f.outer.hidden = false; f.outer.style.zIndex = ++zIndex;
  f.content.onshow?.(); if (f.modal) f.outer.showModal();
  (f.lastFocus || f.content.querySelector('textarea, input, button') || f.outer).focus(); refresh();
}
function hide(name) { const f = forms[name]; if (f.modal && f.outer.open) f.outer.close(); f.outer.hidden = true; refresh(); }
function toggle(name) { if (forms[name].outer.hidden) show(name); else hide(name); }
function message(text, choices = ['OK'], title = 'Computatorvision') {
  return new Promise(resolve => {
    const d = document.createElement('dialog'); d.className = 'message tool-window'; d.setAttribute('aria-label', title);
    const h = document.createElement('header'); h.textContent = title;
    const p = document.createElement('p'); p.textContent = text;
    const row = document.createElement('div'); row.className = 'message-buttons';
    for (const choice of choices) { const b = document.createElement('button'); b.textContent = choice; b.onclick = () => { d.close(); d.remove(); resolve(choice); }; row.append(b); }
    d.append(h, p, row); d.oncancel = e => { e.preventDefault(); row.lastChild.click(); }; document.body.append(d); d.showModal(); row.firstChild.focus();
  });
}
function persist(name, bytes) {
  try {
    let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
    localStorage.setItem('ComputatorVision/' + name, btoa(binary));
  } catch (e) { throw new Error('Cannot create file "' + name + '". ' + e.message); }
}
function zmenaUI() {
  if (!s.before) return;
  s.after = zmena(s.before, s.barvaTextu, s.barvaPozadi, s.svetlost, s.kontrast, s);
  blit($('ImageBefore'), s.before); blit($('ImageAfter'), s.after); FormResize(); $('created').textContent = 'NOT created';
}
const app = { s, $, form, control, guard, show, hide, persist, refresh, zmena: guard(zmenaUI) };
FormColours(app); FormCharacters(app); FormLevels(app); FormAtributes(app); FormHTMLsettings(app); FormScrollbar(app); FormAbout(app);
function MemoChange() {
  s.ulozeno = false; caption('Computatorvision - ' + s.jmenoSouboru + '*');
  s.saveEnabled = true; s.saveAsEnabled = true; $('modified').textContent = 'MODIFIED'; refresh();
}
const htmlMemo = bindWin32Memo($('Memo'), {
  onChange(text) {
    s.Memo = ansi(text);
    MemoChange();
  },
});
$('Memo').onchange = () => {
  if ($('Memo').value !== s.Memo.replace(/\r\n|[\r\n]/g, '\n')) htmlMemo.reset(s.Memo);
};
function page(index) {
  ['Picture', 'Code', 'Preview'].forEach((name, i) => { $(name).hidden = i !== index; });
  document.querySelectorAll('[data-page]').forEach((el, i) => el.setAttribute('aria-selected', i === index ? 'true' : 'false')); FormResize();
}
function pickPage(index) {
  page(index);
  if (index === 0 && s.hasPicture && s.before.drawError) return message(s.before.drawError);
}
document.querySelectorAll('[data-page]').forEach(el => { el.onclick = () => pickPage(+el.dataset.page); });
$('PageControl1').onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const tabs = [...document.querySelectorAll('[data-page]')], index = tabs.findIndex(el => el.getAttribute('aria-selected') === 'true');
    const next = (index + (e.key === 'ArrowLeft' ? 2 : 1)) % 3; tabs[next].focus(); pickPage(next);
  }
};
function FormResize() {
  const box = $('ScrollBox'), width = box.clientWidth - 4, height = box.clientHeight - 4;
  if (width <= 0 || height <= 0) return;
  const iw = s.before?.width ?? 58, ih = s.before?.height ?? 69;
  const afterW = s.after?.width ?? 58, afterH = s.after?.height ?? 61;
  const bw = Math.max(Math.trunc(width / 2) - 15, iw + 30), bh = Math.max(height - 50, ih + 30);
  Object.assign($('BeforeBox').style, { left: '10px', top: '10px', width: bw + 'px', height: bh + 'px' });
  Object.assign($('AfterBox').style, { left: bw + 20 + 'px', top: '10px', width: Math.max(bw, afterW + 30) + 'px', height: bh + 'px' });
  Object.assign($('ProgressBar').style, { left: '10px', top: bh + 20 + 'px', width: width - 130 + 'px' });
  Object.assign($('ButtonCreate').style, { left: width - 110 + 'px', top: bh + 20 + 'px' });
  Object.assign($('ImageBefore').style, { left: Math.trunc((bw - iw) / 2) + 'px', top: Math.trunc((bh - ih) / 2) + 'px' });
  Object.assign($('ImageAfter').style, { left: Math.trunc((bw - afterW) / 2) + 'px', top: Math.trunc((bh - afterH) / 2) + 'px' });
}
new ResizeObserver(FormResize).observe($('Form1'));
function preview(html) {
  // Emulate IE's quirks colour syntax in the viewer only; save the original bytes.
  let view = html.replace(/((?:background|color|scrollbar-[\w-]+-color)\s*:\s*)([\da-f]{6})(\s*;)/gi, '$1#$2$3');
  const value = property => new RegExp('_?scrollbar-' + property + '-color:\\s*#?([\\da-f]{6})', 'i').exec(html)?.[1];
  if (value('face')) {
    const color = (prop, fallback) => '#' + (value(prop) || fallback);
    const style = '<style>html::-webkit-scrollbar{width:17px;height:17px}html::-webkit-scrollbar-track{background:' + color('track', 'FFFFFF') + '}html::-webkit-scrollbar-thumb,html::-webkit-scrollbar-button{background:' + color('face', 'C0C0C0') + ';border:2px solid;border-color:' + color('highlight', 'FFFFFF') + ' ' + color('darkshadow', '000000') + ' ' + color('darkshadow', '000000') + ' ' + color('highlight', 'FFFFFF') + '}html::-webkit-scrollbar-button:vertical:decrement{background:' + color('face', 'C0C0C0') + ';color:' + color('arrow', '000000') + '}</style>';
    view = view.replace(/<\/HEAD>/i, style + '</HEAD>');
  }
  $('WebBrowser').srcdoc = view;
}
async function emptyPreview() {
  const r = await fetch('app/data/empty.htm'); if (!r.ok) throw new Error('Cannot open file "data/empty.htm".');
  preview(new TextDecoder('windows-1250').decode(await r.arrayBuffer()));
}
function saveNameDraft(name) {
  return name.replace(/\.[^./\\]+$/, '');
}
function typedSaveName(value) {
  const text = value.trim(), quoted = /^"([^"]+)"$/.exec(text);
  const name = quoted ? quoted[1] : text;
  if (!name || /[<>:"|?*]/.test(name)) return null;
  return quoted || /\.[^./\\]+$/.test(name) ? name : name + '.htm';
}
function nativeSaveCase(name) {
  const prefix = 'ComputatorVision/', insensitive = name.toLowerCase();
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) {
      const saved = key.slice(prefix.length);
      if (saved.toLowerCase() === insensitive) return saved;
    }
  }
  return name;
}
function SaveDialog() {
  return new Promise(resolve => {
    const d = document.createElement('dialog'); d.className = 'tool-window save-dialog'; d.setAttribute('aria-label', 'Save As');
    const h = document.createElement('header'); h.textContent = 'Save As';
    const row = document.createElement('label'); row.textContent = 'File name: ';
    const displayedName = saveNameDraft(lastSaveName);
    const input = document.createElement('input'); input.value = displayedName; input.setAttribute('aria-label', 'File name'); row.append(input);
    let edited = false;
    input.addEventListener('input', () => { edited = true; });
    const type = document.createElement('p'); type.textContent = 'Save as type: HTML (*.htm)';
    const buttons = document.createElement('div'); buttons.className = 'message-buttons';
    const save = document.createElement('button'); save.textContent = 'Save';
    const cancel = document.createElement('button'); cancel.textContent = 'Cancel';
    const finish = value => { d.close(); d.remove(); resolve(value); };
    save.onclick = guard(async () => {
      const name = !edited && displayedName !== lastSaveName ? lastSaveName : typedSaveName(input.value);
      if (name === null) { await message('The file name is not valid.'); return; }
      // The Delphi dialog has no overwrite prompt and returns the
      // existing case when Windows resolves a matching filename.
      lastSaveName = nativeSaveCase(name); finish(lastSaveName);
    });
    cancel.onclick = () => finish(null); d.oncancel = e => { e.preventDefault(); cancel.click(); };
    input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } };
    buttons.append(save, cancel); d.append(h, row, type, buttons); document.body.append(d); d.showModal(); input.focus(); input.select();
  });
}
async function Sejfni(saveAs = false) {
  const name = saveAs || s.jmenoSouboru === 'noname.htm' ? await SaveDialog() : s.jmenoSouboru;
  if (!name) return;
  s.jmenoSouboru = name;
  const text = s.Memo, bytes = encode1250(text);
  caption('Computatorvision - ' + name); s.saveEnabled = false; $('modified').textContent = ''; refresh();
  persist(name, bytes); persist('data/temp.htm', bytes); preview(text); s.ulozeno = true;
  const filename = name.split(/[\\/]/).at(-1);
  // Keep the extensionless or custom filename chosen in the original dialog.
  const type = /\.html?$/i.test(filename) ? 'text/html;charset=windows-1250' : 'application/octet-stream';
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function unsaved() {
  if (!s.ulozeno && await message('File "' + s.jmenoSouboru + '" unsaved! - save?', ['Yes', 'No'], 'Confirm') === 'Yes') await Sejfni();
}
async function TBnewClick() {
  await unsaved();
  s.Memo = ''; htmlMemo.reset(''); MemoChange(); guard(emptyPreview)(); page(0); s.ulozeno = true;
  $('modified').textContent = ''; s.saveEnabled = false; s.saveAsEnabled = false; s.hasPicture = false;
  s.jmenoSouboru = 'noname.htm'; caption(version + ' - ' + s.jmenoSouboru);
  $('ImageBefore').hidden = true; $('ImageAfter').hidden = true; refresh();
}
async function TBopenClick() {
  await unsaved();
  const selection = await choosePicture($('OpenPictureDialog'));
  if (!selection) return;
  if (selection.file) await loadPicture(selection.file);
  else await message('Cannot open file ' + selection.name + '.', ['OK'], 'comput2');
}
$('OpenPictureDialog').onchange = guard(async () => {
  const input = $('OpenPictureDialog');
  if (!input.closest('dialog') && input.files[0]) await loadPicture(input.files[0]);
});
async function loadPicture(file) {
  const buffer = await file.arrayBuffer(), extension = file.name.slice(file.name.lastIndexOf('.'));
  const suffix = extension.toLowerCase(), convertJpeg = ['.jpg', '.JPG', '.Jpg'].includes(extension);
  let bitmap;
  if (suffix === '.jpg' || suffix === '.jpeg') {
    bitmap = await decodeVclJpeg(buffer);
    if(convertJpeg)persist('data/temp.bmp', encodeJpegBitmap(bitmap));
    else bitmap.nonBitmap = true;
  } else if (suffix === '.bmp') bitmap = decodeOpenBMP(buffer);
  else if (suffix === '.ico') bitmap = decodeVclIcon(buffer);
  else if (suffix === '.wmf' || suffix === '.emf') bitmap = await decodeVclMetafile(buffer, suffix);
  else throw new Error('Unknown picture file extension (' + extension + ')');
  s.before = bitmap; s.hasPicture = true; $('ImageBefore').hidden = false; $('ImageAfter').hidden = false;
  caption('Computatorvision - ' + s.jmenoSouboru); refresh();
  if(bitmap.nonBitmap) {
    s.after = bitmap;
    blit($('ImageBefore'), s.before); blit($('ImageAfter'), s.after); FormResize();
  }
  if (bitmap.drawError && !$('Picture').hidden) throw new Error(bitmap.drawError);
  zmenaUI();
}
async function Create() {
  if (!s.hasPicture || busy) return;
  busy = true; $('Form1').inert = true; $('forms').inert = true;
  const progress = $('ProgressBar'); progress.max = Math.max(1, s.before.height - 1);
  try {
    // TMemoStrings indexes visual lines, including word-wrapped density rows.
    const memo = $('Memo1'), hidden = forms.Characters.outer.hidden;
    // Hidden forms have no DOM metrics, but the VCL memo still has a window DC.
    let characters;
    try {
      if (hidden) { forms.Characters.outer.style.visibility = 'hidden'; forms.Characters.outer.hidden = false; }
      characters = densityLines(memo);
    } finally {
      if (hidden) { forms.Characters.outer.hidden = true; forms.Characters.outer.style.visibility = ''; }
    }
    const generator = ButtonCreateClick(s, characters);
    MemoChange(); let step = generator.next();
    while (!step.done) { progress.value = step.value; if (step.value % 32 === 0) await new Promise(resolve => requestAnimationFrame(resolve)); step = generator.next(); }
    progress.value = 0;
    persist('data/temp.htm', encode1250(s.Memo)); preview(s.Memo); $('created').textContent = 'created'; page(2);
  } finally { htmlMemo.reset(s.Memo); $('Form1').inert = false; $('forms').inert = false; busy = false; }
}
async function Exit1Click() {
  if (!s.ulozeno && await message('File "' + s.jmenoSouboru + '" unsaved - close Computatorvision?', ['Yes', 'No'], 'Confirm') !== 'Yes') return;
  closed = true; for (const name of Object.keys(forms)) hide(name); $('Form1').hidden = true;
}
window.addEventListener('beforeunload', e => { if (!s.ulozeno && !closed) { e.preventDefault(); e.returnValue = ''; } });
const actions = {
  New: TBnewClick, Open: TBopenClick, Save: () => Sejfni(), SaveAs: () => Sejfni(true), Exit: Exit1Click,
  Colours: () => toggle('Colours'), Levels: () => toggle('Levels'), Characters: () => toggle('Characters'), Atributes: () => toggle('Atributes'),
  HTMLsettings: () => toggle('HTMLsettings'), Scrollbar: () => toggle('Scrollbar'), Home: () => window.open('http://' + homepage, '_blank', 'noopener'), About: () => show('About'),
};
function enabled(name) {
  if (['Colours', 'Levels', 'Characters', 'Atributes'].includes(name)) return !!s.hasPicture;
  if (name === 'Save') return s.saveEnabled;
  if (name === 'SaveAs') return s.saveAsEnabled;
  if (name === 'Scrollbar') return s.slider;
  return true;
}
function register(name, button) {
  if (!buttons.has(name)) buttons.set(name, []); buttons.get(name).push(button);
  button.onclick = guard(async () => {
    if (!enabled(name) || busy) return;
    document.querySelectorAll('details[open]').forEach(el => { el.open = false; }); await actions[name]();
  });
}
function refresh() {
  for (const [name, list] of buttons) for (const b of list) {
    b.disabled = !enabled(name);
    if (forms[name]) { b.classList.toggle('checked', !forms[name].outer.hidden); if (b.closest('[role=toolbar]')) b.setAttribute('aria-pressed', forms[name].outer.hidden ? 'false' : 'true'); }
  }
  $('ButtonCreate').disabled = !s.hasPicture;
}
for (const [menu, items] of [
  ['File', [['New', 'New', 'Ctrl+N'], ['Open', 'Open', 'Ctrl+O'], ['Save', 'Save...', 'Ctrl+S'], ['SaveAs', 'Save as...'], null, ['Exit', 'Exit', 'Alt+F4']]],
  ['View', [['Colours', 'Colours'], ['Levels', 'Levels'], ['Characters', 'Characters'], null, ['Atributes', 'Atributes'], ['HTMLsettings', 'HTML settings'], ['Scrollbar', 'Edit scrollbar']]],
  ['About', [['Home', 'Home page '], ['About', 'About']]],
]) {
  const details = document.createElement('details'), summary = document.createElement('summary'); summary.textContent = menu; details.append(summary);
  const dropdown = document.createElement('div'); dropdown.className = 'dropdown';
  for (const item of items) {
    if (!item) { dropdown.append(document.createElement('hr')); continue; }
    const [name, label, shortcut] = item, b = document.createElement('button'); b.textContent = label; b.dataset.action = name;
    if (shortcut) { const k = document.createElement('span'); k.textContent = shortcut; b.append(k); }
    register(name, b); dropdown.append(b);
  }
  details.append(dropdown); $('MainMenu1').append(details);
  details.ontoggle = () => { if (details.open) document.querySelectorAll('details[open]').forEach(d => { if (d !== details) d.open = false; }); };
}
for (const [name, index, hint] of [
  [null], ['New', 1, 'New | New ASCII picture'], ['Open', 2, 'Open|Open picture'], ['Save', 3, 'Save|Save current ASCII picture'], [null],
  ['Colours', 4, 'Colours|Open colour settings panel'], ['Levels', 5, 'Levels|Open levels settings panel'], ['Characters', 6, 'Characters|Open charecters setting panel'], [null],
  ['Atributes', 7, 'Atributes|Open atributes setting panel'], ['HTMLsettings', 8, 'HTML settings|Open HTML settings panel'], ['Scrollbar', 9, 'Edit scrollbar|Open edit scrollbar panel'],
]) {
  if (!name) { const sep = document.createElement('span'); sep.className = 'separator'; $('ToolBar1').append(sep); continue; }
  const b = document.createElement('button'); b.id = 'TB' + name; b.title = hint; b.setAttribute('aria-label', hint.split('|')[0].trim());
  const icon = document.createElement('span'); icon.className = 'icon'; icon.style.backgroundPosition = -(index % 4) * 16 + 'px ' + -Math.trunc(index / 4) * 16 + 'px'; b.append(icon);
  b.onmouseenter = () => { $('hint').textContent = hint.split('|')[1]; }; b.onmouseleave = () => { $('hint').textContent = ''; };
  register(name, b); $('ToolBar1').append(b);
}
$('ButtonCreate').onclick = guard(Create);
document.addEventListener('pointerdown', e => { if (!e.target.closest('details')) document.querySelectorAll('details[open]').forEach(d => { d.open = false; }); });
$('MainMenu1').addEventListener('keydown', e => {
  const d = e.target.closest('details'); if (!d?.open || e.ctrlKey || e.altKey) return;
  const items = [...d.querySelectorAll('button:enabled')], index = items.indexOf(document.activeElement);
  if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (index + (e.key === 'ArrowUp' ? items.length - 1 : 1)) % items.length;
    items[next]?.focus();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault(); const menus = [...$('MainMenu1').children], next = (menus.indexOf(d) + (e.key === 'ArrowLeft' ? 2 : 1)) % 3;
    d.open = false; menus[next].open = true; menus[next].querySelector('button:enabled')?.focus();
  } else if (e.key === 'Escape') { e.preventDefault(); d.open = false; d.querySelector('summary').focus(); }
  else if (e.key.length === 1) {
    const key = e.key.toLowerCase(), item = items.find(b => (b.dataset.action === 'Exit' ? 'x' : b.textContent[0].toLowerCase()) === key);
    if (item) { e.preventDefault(); item.click(); }
  }
});
document.addEventListener('keydown', guard(async e => {
  if (busy || document.querySelector('dialog[open]')) return;
  if (e.ctrlKey && !e.altKey && ['n', 'o', 's'].includes(e.key.toLowerCase())) {
    e.preventDefault(); const name = { n: 'New', o: 'Open', s: 'Save' }[e.key.toLowerCase()]; if (enabled(name)) await actions[name]();
  }
  if (e.altKey && e.key === 'F4') { e.preventDefault(); await Exit1Click(); }
  if (e.ctrlKey && e.key === 'Tab') {
    e.preventDefault(); const index = [...document.querySelectorAll('[data-page]')].findIndex(el => el.getAttribute('aria-selected') === 'true'); page((index + (e.shiftKey ? 2 : 1)) % 3);
  }
  if (e.altKey && ['f', 'v', 'a'].includes(e.key.toLowerCase())) {
    e.preventDefault(); const index = { f: 0, v: 1, a: 2 }[e.key.toLowerCase()], d = $('MainMenu1').children[index]; d.open = !d.open;
    if (d.open) d.querySelector('button:enabled')?.focus();
  }
}));
refresh(); FormResize(); guard(emptyPreview)();
