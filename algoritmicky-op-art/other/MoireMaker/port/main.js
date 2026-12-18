import { mainWindow, colorNames, functionNames, loadParams, saveParams, decimalAsDouble } from './mainWindow.js';
import {zoomViewport} from './zoom.js';
import {moireSaveDraft,moireSaveTarget} from './save-name.js';
import { Decimal, czechNumberFormat, doubleParse, numberFormat } from '../../../../_runtime/winforms-decimal.mjs';
import { encodeBMP } from './cv.js';
import { aboutWindow } from './aboutWindow.js';
import { bindNumericMenu } from './numeric-menu.js';
import { bindDisplayScrollbars } from './display-scrollbars.js';
import { bindWinFormsCombo } from '../../../../_runtime/winforms-combo.mjs';
import { bindSpinnerButton } from '../../../../_runtime/winforms-updown.mjs';
import { bindWin32Memo } from '../../../../_runtime/win32-memo.mjs';
import { bindRangeTrackPaging } from '../../../../_runtime/swing-track.mjs';
import { hasWindowsSaveSuffix, windowsFileExtension } from '../../../../_runtime/windows-save-filename.mjs';

const $ = id => document.getElementById(id);
const currentNumberFormat = numberFormat(navigator.language);
const windowModel = new mainWindow();
const zoomInput = $('zoomTB');
function focusZoom() {
  zoomInput.focus();
  zoomInput.select();
}
const numbers = [...document.querySelectorAll('.number')];
const values = new Map();
const editedNumbers = new WeakSet();
const numberEditors = new WeakMap();
let closed = false;
function messageBox(text, title = 'MoireMaker') {
  $('messageTitle').textContent = title;
  $('messageText').textContent = text;
  if (!$('messageBox').open) $('messageBox').showModal();
}
function fillCombo(id, names) {
  for (const name of names) $(id).add(new Option(name));
}
fillCombo('colorPaleteCombo', colorNames);
fillCombo('functionCombo', functionNames);
fillCombo('function2Combo', functionNames);
aboutWindow($('aboutWindow'));

function displayNumber(box) {
  const value = values.get(box.dataset.field), input = box.querySelector('input');
  const display = value.toFixed(+box.dataset.places, currentNumberFormat);
  // Keep the EDIT control's undo record when validation preserves the text.
  if(input.value!==display){
    numberEditors.get(input).reset(display);
    input.setSelectionRange(0,0);
  }
  editedNumbers.delete(input);
  input.setAttribute('aria-valuemin', box.dataset.min);
  input.setAttribute('aria-valuemax', box.dataset.max);
  input.setAttribute('aria-valuenow', decimalAsDouble(value));
}
function setNumber(box, value) {
  const min = Decimal.fromInt(+box.dataset.min), max = Decimal.fromInt(+box.dataset.max);
  if (Decimal.cmp(value, min) < 0) value = min;
  if (Decimal.cmp(value, max) > 0) value = max;
  // NumericUpDown.Value ignores numerically equal assignments. Decimal
  // equality ignores scale, so the control keeps the prior trailing zeros.
  const previous = values.get(box.dataset.field);
  if (previous !== undefined && Decimal.cmp(previous, value) === 0) value = previous;
  values.set(box.dataset.field, value);
  windowModel.parameters[box.dataset.field] = /^(x|y)(Min|Max)$/.test(box.dataset.field) ? decimalAsDouble(value) : value;
  displayNumber(box);
}
function commitNumber(box) {
  const input = box.querySelector('input');
  if (!editedNumbers.has(input)) return;
  const value = Decimal.parse(input.value, currentNumberFormat);
  if (value !== null) setNumber(box, value);
  else displayNumber(box);
}
function functionCB_CheckedChanged() {
  const enabled = $('functionCB').checked;
  windowModel.parameters.multiImage = enabled;
  for (const id of ['functionTB','function2Combo','aditive2','multiplicative2']) {
    $(id).disabled = !enabled;
    const box = $(id).closest('.number');
    if (box) for (const button of box.querySelectorAll('button')) button.disabled = !enabled;
  }
}
function updateControls() {
  const p = windowModel.parameters;
  for (const box of numbers) {
    const value = p[box.dataset.field];
    setNumber(box, value instanceof Decimal ? value : Decimal.fromInt(value));
  }
  $('colorPaleteCombo').selectedIndex = p.colorMap;
  $('functionCombo').selectedIndex = p.function1;
  $('function2Combo').selectedIndex = p.function2;
  $('functionCB').checked = p.multiImage;
  $('functionTB').value = p.functionTB;
  functionCB_CheckedChanged();
}
function bindWinFormsWheel(target, input, step) {
  let wheelSteps = 0;
  target.addEventListener('wheel', event => {
    // Both WinForms numeric edits and the blend track accept Ctrl-wheel.
    if (input.disabled || event.shiftKey || event.altKey || event.metaKey || event.buttons) return;
    // The measured WinForms controls apply three increments per notch.
    // Chromium reports an ordinary vertical notch as 120 CSS pixels.
    const unit = event.deltaMode === 1 ? 1 : event.deltaMode === 2 ? 3 : 1 / 40;
    const delta = -event.deltaY * unit;
    if (!delta || !Number.isFinite(delta)) return;
    event.preventDefault();
    wheelSteps += delta;
    const whole = Math.trunc(wheelSteps);
    if (!whole) return;
    wheelSteps -= whole;
    step(whole);
  }, {passive:false});
}
function bindDropdownWheel(target, count, selection, select, isOpen) {
  target.addEventListener('wheel', event => {
    const mode = event.deltaMode;
    if (target.disabled || isOpen() || event.deltaX || !event.deltaY ||
        event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.buttons) return;
    event.preventDefault();
    const detent = mode === WheelEvent.DOM_DELTA_LINE ? 3 : mode === WheelEvent.DOM_DELTA_PAGE ? 1 : 120;
    // The closed WinForms combo drops fractional detents per wheel message.
    const steps = Math.trunc(event.deltaY / detent);
    if (steps) select(Math.min(count - 1, Math.max(0, selection() + steps)));
  }, {passive:false});
}
const numericWords=new Intl.Segmenter(navigator.language,{granularity:'word'});
function moveNumberCaret(input,direction,byWord,extend) {
  const start=input.selectionStart,end=input.selectionEnd;
  const backward=input.selectionDirection==='backward';
  const caret=extend?(backward?start:end):direction<0?start:end;
  const anchor=backward?end:start;
  let next=caret+direction;
  if(byWord){
    const words=Array.from(numericWords.segment(input.value)).filter(word=>word.isWordLike);
    next=direction<0?(words.findLast(word=>word.index<caret)?.index??0):
      (words.find(word=>word.index>caret)?.index??input.value.length);
  }
  next=Math.max(0,Math.min(input.value.length,next));
  if(extend)input.setSelectionRange(Math.min(anchor,next),Math.max(anchor,next),next<anchor?'backward':'forward');
  else input.setSelectionRange(next,next);
}
for (const box of numbers) {
  const input = box.querySelector('input');
  numberEditors.set(input,bindWin32Memo(input,{onChange:()=>editedNumbers.add(input)}));
  input.addEventListener('blur', () => commitNumber(box));
  const step = amount => {
    commitNumber(box);
    setNumber(box, values.get(box.dataset.field).add(Decimal.fromInt(amount)));
  };
  bindWinFormsWheel(box, input, step);
  input.addEventListener('keydown', event => {
    if(event.isComposing||event.altKey||event.metaKey)return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const up=event.key==='ArrowUp';
      // The WinForms spinner handles bare arrows. Modified arrows go
      // through the single-line editor as backward and forward moves.
      if(event.ctrlKey||event.shiftKey)moveNumberCaret(input,up?-1:1,event.ctrlKey,event.shiftKey);
      else step(up?1:-1);
    }else if(event.key==='Enter'){
      commitNumber(box);
    }else if(!event.ctrlKey&&event.key.length===1){
      const {decimal,group,minus}=currentNumberFormat;
      if(!/^\p{Nd}$/u.test(event.key)&&![decimal,group,minus].includes(event.key))event.preventDefault();
    }
  });
  for (const button of box.querySelectorAll('button')) bindSpinnerButton(button, input, step);
}
bindNumericMenu($('numericMenu'),numberEditors);
$('colorPaleteCombo').onchange = () => windowModel.parameters.colorMap = $('colorPaleteCombo').selectedIndex;
$('functionCombo').onchange = () => windowModel.parameters.function1 = $('functionCombo').selectedIndex;
$('function2Combo').onchange = () => windowModel.parameters.function2 = $('function2Combo').selectedIndex;
const supportsOpenSelector = CSS.supports('selector(:open)');
for (const id of ['colorPaleteCombo','functionCombo','function2Combo']) {
  const control = $(id);
  bindDropdownWheel(control, control.options.length, () => control.selectedIndex, index => {
    if (control.selectedIndex === index) return;
    control.selectedIndex = index;
    control.dispatchEvent(new Event('input',{bubbles:true}));
    control.dispatchEvent(new Event('change',{bubbles:true}));
  }, () => supportsOpenSelector && control.matches(':open'));
}
const blend = bindRangeTrackPaging($('functionTB'), {trackStep:5, holdDelay:500, repeatDelay:500});
blend.oninput = () => windowModel.parameters.functionTB = blend.valueAsNumber;
function stepBlend(delta) {
  const previous = blend.valueAsNumber;
  blend.valueAsNumber += delta;
  if (blend.valueAsNumber !== previous) blend.dispatchEvent(new Event('input',{bubbles:true}));
}
const blendKeys = {ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1,
  PageUp:-5, PageDown:5, Home:-100, End:100};
blend.addEventListener('keydown', event => {
  if (!Object.hasOwn(blendKeys, event.key) || event.altKey || event.metaKey) return;
  event.preventDefault();
  stepBlend(blendKeys[event.key]);
});
bindWinFormsWheel(blend, blend, stepBlend);
$('functionCB').onchange = functionCB_CheckedChanged;

const displayPanel = $('displayPanel');
const bitmapSurface = $('bitmapSurface');
const displayScrollbars = bindDisplayScrollbars(displayPanel,$('horizontalImageScrollbar'),
  $('verticalImageScrollbar'),$('imageScrollCorner'));
let scaledView = false;
let lastViewport = null;
function onPaintPanel(scrolled) {
  const image = windowModel.previewMode ? windowModel.previewImage : windowModel.mainImage;
  const index = $('zoomTB').value.indexOf(' %');
  if (index < 0) throw new Error('Length cannot be less than zero.\nParameter name: length');
  const coef = doubleParse($('zoomTB').value.slice(0, index), currentNumberFormat);
  if (coef === null) throw new Error('Input string was not in a correct format.');
  const canvas = $('bitmap');
  const width = Math.max(0, Math.trunc(image.width*coef/100));
  const height = Math.max(0, Math.trunc(image.height*coef/100));
  displayScrollbars.layout(width,height);
  scaledView = width !== image.width || height !== image.height;
  bitmapSurface.classList.toggle('scaled', scaledView);
  bitmapSurface.style.width = width + 'px';
  bitmapSurface.style.height = height + 'px';
  if (scaledView) {
    const left = Math.floor(displayPanel.scrollLeft), top = Math.floor(displayPanel.scrollTop);
    canvas.width = Math.max(0, Math.min(displayPanel.clientWidth, width - left));
    canvas.height = Math.max(0, Math.min(displayPanel.clientHeight, height - top));
    if (!canvas.width || !canvas.height) {
      lastViewport = null;
      return;
    }
    const context = canvas.getContext('2d');
    const rect = context.createImageData(canvas.width, canvas.height);
    const previous = scrolled && lastViewport?.image === image &&
      lastViewport.width === width && lastViewport.height === height ? lastViewport : null;
    zoomViewport(image, width, height, left, top, rect, previous);
    lastViewport = {image, width, height, left, top, rect};
    context.putImageData(rect, 0, 0);
    return;
  }
  lastViewport = null;
  canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext('2d');
  const bitmap = context.createImageData(image.width, image.height);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const s = y*image.widthStep+x*3, d = (y*image.width+x)*4;
      bitmap.data[d] = image.imageData[s+2]; bitmap.data[d+1] = image.imageData[s+1];
      bitmap.data[d+2] = image.imageData[s]; bitmap.data[d+3] = 255;
    }
  }
  context.putImageData(bitmap, 0, 0);
}
function paint(scrolled) {
  try { onPaintPanel(scrolled === true); }
  catch (error) { messageBox(error.message, 'Unhandled Exception'); }
  displayScrollbars.sync();
}
const zoomPresets = [10, 25, 33, 50, 75, 100, 200, 300, 400, 500].map(level => level + ' %');
const zoomControl = bindWinFormsCombo(zoomInput, $('zoomArrow'), $('zooms'), zoomPresets, {
    initial: 5, notifyUnselectedOnBlur: true, listHomeEnd: false, editablePopup: true,
    onSelect: () => paint(),
});
bindDropdownWheel($('zoomCombo'), zoomPresets.length, () => zoomControl.index, zoomControl.select,
  () => zoomInput.getAttribute('aria-expanded') === 'true');
displayPanel.addEventListener('scroll', () => {
  if (scaledView) paint(true);
  else displayScrollbars.sync();
});
window.addEventListener('resize', paint);
async function render(previewMode) {
  if (windowModel.renderRunning) return;
  for (const box of numbers) commitNumber(box);
  windowModel.previewMode = previewMode;
  windowModel.renderRunning = true;
  const renderButtons = [$('previewBtn'), $('renberBTN')];
  const stopButton = $('stopBtn');
  const moveFocus = renderButtons.includes(document.activeElement);
  for (const button of renderButtons) button.disabled = true;
  if (moveFocus) focusZoom();
  stopButton.disabled = false;
  try {
    const computation = windowModel.computePattern();
    let row;
    do {
      const until = performance.now()+8;
      do {
        row = computation.next();
        if (row.done) break;
        $('progressBar').value = row.value;
      } while (performance.now() < until && !windowModel.stopRender);
      paint();
      if (!row.done) await new Promise(resolve => setTimeout(resolve, 0));
    } while (!row.done);
  } catch (error) {
    messageBox(error.message, 'Unhandled Exception');
    windowModel.renderRunning = false;
  }
  $('progressBar').value = 0;
  for (const button of renderButtons) button.disabled = false;
  const stopHadFocus = document.activeElement === stopButton;
  stopButton.disabled = true;
  if (stopHadFocus) focusZoom();
}
$('renberBTN').onclick = () => render(false);
$('previewBtn').onclick = () => render(true);
$('stopBtn').onclick = () => windowModel.stopRender = true;

const storageKey = 'MoireMaker.parameters';
const bitmapStorageKey = 'MoireMaker.bitmapNames';
function savedFiles() { return JSON.parse(localStorage.getItem(storageKey) || '{}'); }
const manifest = await (await fetch(new URL('./manifest.json', import.meta.url))).json();
let fileMode = 'open';
let fileDialogOwner = null;
const dialogNames = {params:'', bitmap:''};
const localInputFiles = new Map();
const openEntries = new Map();
let lastOpenName = '';
const menuPanel = $('menuPanel');
const menus = [...menuPanel.querySelectorAll('details')];
let activeMenu = null;
let activeItem = null;
let altPending = false;
let menuPress = null;
let pointerItem = null;
let pointerHeading = null;
let ignoreMouseClick = false;
let suppressHeadingHover = false;
function showMenu(menu, open = false, item = null) {
  if (menu === activeMenu && item === activeItem && open === Boolean(menu?.open)) return;
  activeMenu?.removeAttribute('data-menu-current');
  activeItem?.removeAttribute('data-menu-current');
  activeMenu = menu;
  activeItem = item;
  if (open || menu !== pointerHeading) pointerHeading = null;
  activeMenu?.setAttribute('data-menu-current', '');
  activeItem?.setAttribute('data-menu-current', '');
  for (const candidate of menus) candidate.open = candidate === menu && open;
}
function closeMenus() {
  if (activeMenu) suppressHeadingHover = false;
  menuPress = null;
  pointerItem = null;
  showMenu(null);
}
function openDialog(mode) {
  closeMenus(); fileMode = mode;
  $('fileTitle').textContent = mode === 'open' ? 'Open MoireMaker Parameters File' : mode === 'params' ? 'Save MoireMaker Parameters File' : 'Save bitmap as...';
  $('fileOK').textContent = mode === 'open' ? 'Open' : 'Save';
  $('filterText').textContent = mode === 'bitmap' ? 'Windows Bitmap Files (*.bmp)' : 'MoireMaker Files (*.mmr)';
  $('openFiles').hidden = mode !== 'open';
  $('fileName').required = mode !== 'open';
  $('fileName').value = mode === 'open' ? moireSaveDraft(lastOpenName) : moireSaveDraft(dialogNames[mode],mode);
  $('openFileDialog').value = '';
  $('fileList').replaceChildren();
  if (mode === 'open') try {
    const saved = savedFiles();
    openEntries.clear();
    for (const name of manifest) openEntries.set(name.toLowerCase(),{name,source:'bundled'});
    for (const name of Object.keys(saved)) openEntries.set(name.toLowerCase(),{name,source:'saved'});
    for (const file of localInputFiles.values()) openEntries.set(file.name.toLowerCase(),{name:file.name,source:'chosen',file});
    for (const {name} of openEntries.values()) $('fileList').add(new Option(name,name));
    $('fileList').value = lastOpenName;
  } catch { messageBox("Couldn't open parameters file!", 'Open parameters file error!'); return; }
  fileDialogOwner = document.activeElement;
  $('fileDialog').showModal();
  $('fileName').focus();
}
function closeFileDialog() {
  $('fileDialog').close();
  const stopButton = $('stopBtn');
  if (fileDialogOwner === stopButton && stopButton.disabled) $('mainWindow').focus();
  fileDialogOwner = null;
  // The editable WinForms combo selects its text on regaining focus.
  if (document.activeElement === zoomInput) zoomInput.select();
}
$('fileCancel').onclick = closeFileDialog;
$('fileDialog').oncancel = event => {
  event.preventDefault();
  closeFileDialog();
};
$('fileList').onchange = () => { $('fileName').value = $('fileList').value; };
function applyParameters(text, format) {
  try {
    const parameters = loadParams(text, format);
    Object.assign(windowModel.parameters, parameters);
    updateControls();
  } catch (error) { messageBox(error.message, 'Reading parameters file error!'); }
}
async function openParameters({name,source,file}) {
  lastOpenName = name;
  closeFileDialog();
  let text, format = currentNumberFormat;
  try {
    if (source === 'saved') {
      const saved = savedFiles()[name];
      // Earlier port versions always wrote Czech-formatted strings.
      if (typeof saved === 'string') {
        text = saved;
        format = czechNumberFormat;
      } else text = saved.text;
    } else {
      if (source === 'bundled') {
        file = await fetch('app/img/'+encodeURIComponent(name));
        if (!file.ok) throw new Error();
      }
      const bytes = await file.arrayBuffer();
      try { text = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes); }
      catch { text = new TextDecoder('windows-1250').decode(bytes); }
    }
  } catch {
    if (source === 'chosen') messageBox('Error during reading parameter file!', 'Reading parameters file error!');
    else messageBox("Couldn't open parameters file!", 'Open parameters file error!');
    return;
  }
  applyParameters(text, format);
}
$('openFileDialog').onchange = () => {
  const file = $('openFileDialog').files[0];
  if (!file) return;
  localInputFiles.set(file.name.toLowerCase(),file);
  return openParameters({name:file.name,source:'chosen',file});
};
function download(name, bytes, type) {
  const url = URL.createObjectURL(new Blob([bytes], {type}));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function findOpenEntry(name) {
  const key = name.toLowerCase().replace(/([^.])\.$/, '$1');
  const exact = openEntries.get(key);
  const extension = windowsFileExtension(key);
  if (extension === '.mmr' || extension === '.txt' || hasWindowsSaveSuffix(extension)) return exact;
  const filtered = openEntries.get(key+'.mmr');
  // The dialog prefers the filter for bare names and an existing literal for dotted names.
  return key.includes('.') ? exact || filtered : filtered || exact;
}
$('fileForm').onsubmit = async event => {
  event.preventDefault();
  const draft = $('fileName').value.trim();
  const invalid = /[<>|]/.test(draft);
  if (fileMode === 'open') {
    if (!draft) return;
    const quoted = draft.startsWith('"') && draft.endsWith('"');
    const name = quoted ? draft.slice(1,-1) : draft;
    const entry = findOpenEntry(name);
    // Older browser builds may have stored a project under an invalid Windows name.
    if (entry) return openParameters(entry);
    if (invalid) messageBox(draft+'\nThe file name is not valid.', $('fileTitle').textContent);
    else messageBox(name+'\nFile not found.\nCheck the file name and try again.', 'Open MoireMaker Parameters File');
    return;
  }
  if (invalid) {
    messageBox(draft+'\nThe file name is not valid.', $('fileTitle').textContent);
    return;
  }
  const mode=fileMode;
  const target=moireSaveTarget(draft,mode,dialogNames[mode]);
  if(!target)return;
  try {
    const saved=savedFiles(), bitmaps=JSON.parse(localStorage.getItem(bitmapStorageKey)||'[]');
    const names=[...Object.keys(saved),...bitmaps,...Array.from(localInputFiles.values(),file=>file.name)];
    const existing=name=>names.find(key=>key.toLowerCase()===name.toLowerCase());
    const replacing=existing(target.promptTarget);
    if(replacing&&!await confirmOverwrite(replacing))return;
    const filename=existing(target.output)??target.output;
    if (mode === 'params') {
      for (const box of numbers) commitNumber(box);
      const parameters = {...windowModel.parameters};
      for (const [field,value] of values) parameters[field] = value;
      const text = saveParams(parameters, currentNumberFormat);
      localStorage.setItem(storageKey,JSON.stringify({...saved,[filename]:{text}}));
      if(bitmaps.includes(filename))
        localStorage.setItem(bitmapStorageKey,JSON.stringify(bitmaps.filter(name=>name!==filename)));
      download(filename,text,'application/octet-stream');
    } else {
      const bytes=encodeBMP(windowModel.previewMode?windowModel.previewImage:windowModel.mainImage);
      localStorage.setItem(bitmapStorageKey,JSON.stringify([...new Set([...bitmaps,filename])]));
      if(Object.hasOwn(saved,filename)){
        delete saved[filename];
        localStorage.setItem(storageKey,JSON.stringify(saved));
      }
      download(filename,bytes,'image/bmp');
    }
    // The newly written in-app name supersedes an earlier file selection,
    // without modifying the original disk file chosen by the user.
    localInputFiles.delete(filename.toLowerCase());
    dialogNames[mode]=target.picker;
    closeFileDialog();
  } catch (error) {
    if (error.name === 'SecurityError') messageBox("Couldn't open output file for writing!", 'Open output file for writing error!');
    else messageBox('Error during writing output file!', 'Writing output file error!');
  }
};
$('fileList').ondblclick = () => $('fileForm').requestSubmit();
function confirmOverwrite(name) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    const title = document.createElement('div'); title.className = 'title'; title.textContent = 'Confirm Save As';
    const text = document.createElement('p'); text.style.cssText = 'padding:12px;white-space:pre-line'; text.textContent = name+' already exists.\nDo you want to replace it?';
    const actions = document.createElement('div'); actions.className = 'dialogButtons'; actions.style.padding = '12px';
    for (const label of ['Yes','No']) {
      const button = document.createElement('button'); button.textContent = label;
      button.autofocus = label === 'No';
      button.onclick = () => { dialog.close(); dialog.remove(); resolve(label === 'Yes'); }; actions.append(button);
    }
    dialog.oncancel = event => { event.preventDefault(); dialog.close(); dialog.remove(); resolve(false); };
    dialog.append(title,text,actions); document.body.append(dialog); dialog.showModal();
  });
}
$('loadParams').onclick = () => openDialog('open');
$('saveParams').onclick = () => openDialog('params');
$('exportBitmap').onclick = () => openDialog('bitmap');
$('aboutMoireMaker').onclick = () => { closeMenus(); $('aboutWindow').showModal(); };
$('exitMBtn').onclick = () => {
  closeMenus();
  if ($('renberBTN').disabled) { messageBox('You must stop rendering for exit!', 'Error during exit!'); return; }
  closed = true; $('mainWindow').hidden = true;
};
window.addEventListener('beforeunload', event => {
  if (windowModel.renderRunning) { event.preventDefault(); event.returnValue = ''; }
});
const menuAvailable = () => !closed && !document.querySelector('dialog[open]');
const tabControls = [...$('mainWindow').querySelectorAll('input, select, .renderButton')];
const controlShortcuts = new Map([['o', 'loadParams'], ['s', 'saveParams'], ['e', 'exportBitmap']]);
document.addEventListener('keydown', event => {
  if (!menuAvailable() || event.isComposing || event.metaKey) return;
  if (event.key === 'Alt' && !event.ctrlKey && !event.shiftKey) {
    if (!event.repeat) altPending = true;
    return;
  }
  altPending = false;
  if (event.key === 'Tab' && !activeMenu && !event.ctrlKey && !event.altKey) {
    const enabled = tabControls.filter(control => !control.disabled);
    const index = enabled.indexOf(event.target);
    if (index < 0 && event.target !== $('mainWindow')) return;
    const step = event.shiftKey ? -1 : 1;
    const next = index < 0 ? enabled[event.shiftKey ? enabled.length-1 : 0]
      : enabled[(index + step + enabled.length) % enabled.length];
    // Native NumericUpDown keeps its edit caret on Tab instead of selecting
    // the field's entire text. The editable zoom combo selects its full text.
    event.preventDefault();
    if (next === zoomInput) focusZoom();
    else next.focus();
    return;
  }
  const key = event.key.toLowerCase();
  if (event.shiftKey) return;
  const action = event.ctrlKey && !event.altKey ? controlShortcuts.get(key)
    : event.altKey && !event.ctrlKey && key === 'x' ? 'exitMBtn'
    : !event.ctrlKey && !event.altKey && event.key === 'F1' ? 'aboutMoireMaker' : null;
  if (action) {
    $(action).click();
    // A file dialog opened with a shortcut leaves WinForms menu auto-expand
    // inactive the next time a pointer crosses between headings.
    if (controlShortcuts.has(key)) suppressHeadingHover = true;
  } else if (event.altKey && !event.ctrlKey) {
    const heading = menus.find(menu => menu.firstElementChild.textContent[0].toLowerCase() === key);
    if (!heading) return;
    suppressHeadingHover = false;
    showMenu(heading, true, heading.querySelector('button'));
  } else if (event.ctrlKey || event.altKey) {
    return;
  } else if (event.key === 'F10') {
    suppressHeadingHover = false;
    showMenu(activeMenu ? null : menus[0]);
  } else {
    const menu = activeMenu || event.target.closest('#menuPanel details');
    if (!menu) return;
    const items = [...menu.querySelectorAll('button')];
    switch (event.key) {
      case 'Escape':
        showMenu(menu.open ? menu : null);
        break;
      case 'ArrowDown':
      case 'ArrowUp': {
        const index = items.indexOf(activeItem);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const next = index < 0 ? 0 : (index + step + items.length) % items.length;
        showMenu(menu, true, items[next]);
        break;
      }
      case 'ArrowLeft':
      case 'ArrowRight': {
        const next = menus.find(candidate => candidate !== menu);
        showMenu(next, menu.open, menu.open ? next.querySelector('button') : null);
        break;
      }
      case 'Enter':
      case ' ':
        if (activeItem) activeItem.click();
        else showMenu(menu, true, items[0]);
        break;
      default:
        if (event.key !== 'Tab' || !activeMenu) return;
    }
  }
  event.preventDefault();
  event.stopPropagation();
}, true);
document.addEventListener('keyup', event => {
  if (event.key !== 'Alt') return;
  if (altPending && menuAvailable()) {
    suppressHeadingHover = false;
    showMenu(activeMenu ? null : menus[0]);
    if (scaledView) paint();
    event.preventDefault();
  }
  altPending = false;
});
window.addEventListener('blur', () => { altPending = false; closeMenus(); });
document.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse') ignoreMouseClick = false;
  if (!menuPanel.contains(event.target)) {
    closeMenus();
    return;
  }
  if (event.pointerType !== 'mouse' || event.button !== 0 || !menuAvailable()) return;
  if (!event.target.closest('summary, button')) return;
  const heading = event.target.closest('summary');
  menuPress = { pointerId: event.pointerId, opened: null };
  ignoreMouseClick = true;
  if (heading) {
    const menu = heading.parentElement;
    if (!menu.open) {
      menuPress.opened = menu;
      showMenu(menu, true);
    }
  }
  // WinForms leaves the focused editor and its selection in place.
  event.preventDefault();
});
document.addEventListener('pointerup', event => {
  if (event.button !== 0 || menuPress?.pointerId !== event.pointerId) return;
  const { opened } = menuPress;
  menuPress = null;
  if (!activeMenu?.open || !activeMenu.contains(event.target)) return;
  const item = event.target.closest('button');
  if (item) item.click();
  else if (event.target.closest('summary') && activeMenu !== opened) {
    pointerHeading = activeMenu;
    suppressHeadingHover = false;
    showMenu(activeMenu);
  }
});
document.addEventListener('pointercancel', event => {
  if (menuPress?.pointerId === event.pointerId) menuPress = null;
});
menuPanel.addEventListener('click', event => {
  if (event.pointerType === 'mouse' && ignoreMouseClick) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  const heading = event.target.closest('summary');
  if (!heading) return;
  event.preventDefault();
  if (event.pointerType !== 'mouse' || event.detail === 0) {
    const menu = heading.parentElement;
    showMenu(menu, !menu.open);
  }
}, true);
document.addEventListener('pointermove', event => {
  if (!activeMenu || event.pointerType !== 'mouse') return;
  const menu = menuPanel.contains(event.target) ? event.target.closest('details') : null;
  if (!activeMenu.open) {
    if (pointerHeading && menu !== pointerHeading) closeMenus();
    return;
  }
  const item = menu ? event.target.closest('button') : null;
  if (menu && menu !== activeMenu && suppressHeadingHover) {
    suppressHeadingHover = false;
    pointerHeading = menu;
    showMenu(menu);
  } else if (menu) showMenu(menu, true, item);
  else if (pointerItem && pointerItem === activeItem) showMenu(activeMenu, true);
  pointerItem = item;
});
updateControls(); paint();
if (document.activeElement === document.body) focusZoom();
