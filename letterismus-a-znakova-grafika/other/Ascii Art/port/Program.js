// Program.cs entry point and WinForms event/file-dialog adapters.
import { Form1, trackValue } from './Form1.js';
import { InitializeComponent } from './Form1.Designer.js';
import { About } from './Form2.js';
import { Bitmap, Color, Font, FontFamilies, ConvertToInt32, zoomBitmap } from './gdi.js';
import { loadImage, saveImage, readParameterText, MissingJpegScanError } from './codecs.js';
import { bindTrackbar } from './trackbars.js';
import { bindFormFocus } from './form-focus.js';
import { chooseWin32Color } from '../../../../_runtime/win32-color-dialog.mjs';
InitializeComponent();
const form = new Form1(), $ = id => document.getElementById(id);
const formFocus = bindFormFocus($('window'));
const about = new About($('aboutDialog'));
const controls = {trackBar1:'label1', trackBar3:'label113', trackBar4:'label117', trackBar5:'label121'};
const filters = {
  image: ['Image Files(*.BMP;*.JPG;*.GIF;*.TIFF)', 'bmp files (*.bmp)', 'jpg files (*.jpg)', 'gif files (*.gif)', 'tiff files (*.tiff)', 'ALL files (*.*)'],
  save: ['Jpeg files (*.Jpeg)', 'bmp files (*.bmp)', 'emf files (*.emf)', 'exif files (*.exif)', 'gif files (*.gif)', 'icon files (*.icon)', 'MemoryBmp files (*.MemoryBmp)', 'tiff files (*.tiff)', 'Wmf files (*.Wmf)', 'Png files (*.Png)'],
  params: ['ASCII files (*.ASCII)', 'ALL files (*.*)']
};
const extensions = ['Jpg','bmp','emf','exif','gif','icon','MemoryBmp','tiff','Wmf','Png'];
const database = new Promise((resolve, reject) => {
  const request = indexedDB.open('ascii-art-vin2007', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('files');
  request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
});
async function stored(operation, name, value) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('files', operation == 'put' ? 'readwrite' : 'readonly');
    const store = transaction.objectStore('files'), request = operation == 'put' ? store.put(value, name) : operation == 'keys' ? store.getAllKeys() : store.get(name);
    transaction.oncomplete = () => resolve(request.result); transaction.onerror = () => reject(transaction.error);
  });
}
function modal(id) {
  const dialog = $(id); dialog.returnValue = ''; dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue == 'ok'), {once:true}));
}
function colorModal(title, body, buttons) {
  const dialog = document.createElement('dialog');
  dialog.id = 'colorDialog';
  dialog.setAttribute('aria-label', title);
  const heading = document.createElement('h2');
  heading.textContent = title;
  const footer = document.createElement('footer');
  dialog.finish = accept => dialog.close(accept ? 'ok' : 'cancel');
  for (const {text, value} of buttons) {
    const button = document.createElement('button');
    button.textContent = text;
    button.onclick = () => dialog.finish(value);
    footer.append(button);
  }
  dialog.append(heading, body, footer);
  document.body.append(dialog);
  const result = modal(dialog.id);
  footer.firstElementChild.focus();
  return result.finally(() => dialog.remove());
}
let messageQueue = Promise.resolve();
function message(text, title = 'ASCII ART', untitledLabel = 'Invalid number') {
  messageQueue = messageQueue.then(async () => {
    $('messageTitle').textContent = title;
    $('messageTitle').hidden = !title;
    $('messageDialog').setAttribute('aria-label', title || untitledLabel);
    $('messageText').textContent = text;
    await modal('messageDialog');
  });
  return messageQueue;
}
function safe(action, suffix = '', title = 'ASCII ART') {
  return async (...args) => { try { await action(...args); } catch (ex) { await message(ex.message + suffix, title, 'Image error'); } };
}
let animatedImage, animationTimer;
function trackAnimation(image) {
  const active = image?.playback && !image.disposed && !$('window').hidden ? image : null;
  if (active === animatedImage) return;
  clearTimeout(animationTimer);
  animatedImage = active;
  if (!active) return;
  const playback = active.playback;
  function schedule() {
    // WinForms ImageAnimator advances in 50 ms ticks. It wraps regardless
    // of the GIF's loop-count metadata.
    animationTimer = setTimeout(() => {
      if (form.Image !== active || active.disposed || $('window').hidden) return;
      try {
        const data = playback.advance();
        active.data = Bitmap.fromImageData({width:active.Width,height:active.Height,data}).data;
      } catch {
        active.playback = null;
        paint();
        return;
      }
      paint();
      schedule();
    }, Math.max(1,Math.ceil(playback.delay/5))*50);
  }
  schedule();
}
function paint() {
  trackAnimation(form.Image);
  const canvas = $('pictureBox1'), background = form.BackColor || new Color(171,171,171);
  canvas.style.backgroundColor = background.css();
  if (form.Image && !form.Image.disposed) {
    canvas.dataset.imageWidth = form.Image.Width; canvas.dataset.imageHeight = form.Image.Height;
    canvas.width = Math.max(1,canvas.clientWidth); canvas.height = Math.max(1,canvas.clientHeight);
    canvas.getContext('2d').drawImage(zoomBitmap(form.Image,canvas.width,canvas.height,background).toCanvas(),0,0);
  }
  $('stav').textContent = form.stav || '0%';
}
// The designer picks system swatch colors independently of the default render colors.
const swatches = {button4:Color.FromArgb(255,0,0,0), button9:Color.FromArgb(255,0,0,0)};
function colors(changed) {
  for (const [id, color] of [['button4',form.barvaa],['button9',form.barvaaa]]) {
    if (!changed || changed === id) swatches[id] = color;
    $(id).style.background = swatches[id].css();
    $(id).style.color = Color.eq(swatches[id], Color.Black) ? 'white' : 'black';
  }
}
function sync(labels = Object.keys(controls)) {
  for (const [slider, label] of Object.entries(controls)) {
    $(slider).value = form[slider].Value;
    if (labels.includes(slider)) {
      const value = slider == 'trackBar5' ? Math.trunc(form[slider].Value / 100) + '.' + Math.trunc(form[slider].Value % 100 / 10) : String(form[slider].Value);
      if ($(label).tagName == 'INPUT') $(label).value = value; else $(label).textContent = value;
    }
  }
  for (let i = 1; i <= 3; i++) $('checkBox'+i+'Input').checked = form['checkBox'+i].Checked;
  $('button4').style.visibility = form.checkBox1.Checked ? 'hidden' : 'visible';
  $('button9').style.visibility = form.checkBox3.Checked ? 'hidden' : 'visible';
  paint();
}
for (const [slider, label] of Object.entries(controls)) {
  bindTrackbar($(slider), slider == 'trackBar5' ? 1 : 5);
  $(slider).addEventListener('input', () => {
    form[slider].Value = Number($(slider).value);
    const value = slider == 'trackBar5' ? Math.trunc(form[slider].Value / 100) + '.' + Math.trunc(form[slider].Value % 100 / 10) : String(form[slider].Value);
    if ($(label).tagName == 'INPUT') $(label).value = value; else $(label).textContent = value;
  });
  if (slider != 'trackBar5') $(label).addEventListener('input', safe(async () => {
    const oldValue = form[slider].Value;
    try { form[slider].Value = trackValue(slider, ConvertToInt32($(label).value)); $(slider).value = form[slider].Value; }
    catch (ex) {
      await message(ex.message + ' CHYBA - ŠPATNÝ FORMÁT ČÍSLA. Číslo musí být ' + (slider == 'trackBar1' ? '1-100' : '0-255'), '');
      $(label).value = String(oldValue);
      $(label).setSelectionRange(0, 0);
    }
  }));
}
for (let i = 1; i <= 3; i++) $('checkBox'+i+'Input').addEventListener('change', () => {
  form['checkBox'+i].Checked = $('checkBox'+i+'Input').checked;
  if (i == 1) $('button4').style.visibility = $('button4').style.visibility == 'hidden' ? 'visible' : 'hidden';
  if (i == 3) $('button9').style.visibility = $('button9').style.visibility == 'hidden' ? 'visible' : 'hidden';
});
$('button6').onclick = () => { form.button6_Click(); sync(['trackBar5','trackBar3','trackBar4']); };
$('button1').onclick = () => { form.button1_Click_1(); colors(); sync(['trackBar1']); };
$('button7').onclick = safe(() => { form.button7_Click(); $('button2').disabled = true; $('button3').disabled = false; paint(); });
$('button3').onclick = safe(() => { form.button3_Click(); $('button2').disabled = false; formFocus.setDisabled($('button3'), true); paint(); });
$('button2').onclick = safe(() => { form.button2_Click(undefined, undefined, value => { $('stav').textContent = value; }); paint(); });
for (const [button, field] of [['button4','barvaa'],['button9','barvaaa']]) $(button).onclick = safe(async () => {
  // Both WinForms handlers create a fresh dialog with the default color and slots.
  const hex = await chooseWin32Color(colorModal);
  if (hex !== null) {
    form[field] = Color.FromArgb(255, parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16)); colors(button);
  }
}, ' CHYBA PŘI ZÍSKÁNÍ BARVY.');
for (const family of FontFamilies) $('fontFamily').add(new Option(family, family));
function sampleFont() {
  try {
    const style = Number($('fontStyle').value) | ($('fontStrikeout').checked ? 8 : 0) | ($('fontUnderline').checked ? 4 : 0);
    const font = new Font($('fontFamily').value, Number($('fontSize').value), style);
    $('fontSample').style.font = font.css(font.Size * 96 / 72);
    $('fontSample').style.textDecoration = (style & 4 ? 'underline ' : '') + (style & 8 ? 'line-through' : '');
  } catch { $('fontSample').style.font = '13px Arial'; }
}
$('fontDialog').oninput = sampleFont;
$('button5').onclick = safe(async () => {
  $('fontFamily').value = form.fontt.FontFamilyName; $('fontSize').value = form.fontt.Size;
  $('fontStyle').value = form.fontt.Style & 3; $('fontStrikeout').checked = Boolean(form.fontt.Style & 8); $('fontUnderline').checked = Boolean(form.fontt.Style & 4); sampleFont();
  if (await modal('fontDialog')) form.fontt = new Font($('fontFamily').value, Number($('fontSize').value), Number($('fontStyle').value) | ($('fontStrikeout').checked ? 8 : 0) | ($('fontUnderline').checked ? 4 : 0));
}, ' CHYBA PŘI NAČÍTÁNÍ FONTU.');
let selectedFile = null;
$('fileInput').onchange = () => {
  selectedFile = $('fileInput').files[0] || null; $('fileName').value = selectedFile?.name || '';
};
async function chooseFile(kind, saving) {
  $('fileTitle').textContent = saving ? 'Save As' : 'Open'; $('fileName').value = ''; $('fileInput').value = ''; selectedFile = null;
  $('openFiles').hidden = saving; $('fileType').replaceChildren();
  const list = kind == 'image' ? (saving ? filters.save : filters.image) : (saving ? filters.params.slice(0,1) : filters.params);
  list.forEach((text, i) => $('fileType').add(new Option(text, i)));
  $('fileOK').textContent = saving ? 'Save' : 'Open';
  $('fileInput').accept = kind == 'image' ? '.bmp,.jpg,.gif,.tiff' : '.ASCII';
  $('fileType').onchange = () => {
    const index = Number($('fileType').value);
    $('fileInput').accept = kind == 'image' ? ['.bmp,.jpg,.gif,.tiff','.bmp','.jpg','.gif','.tiff',''][index] : index ? '' : '.ASCII';
  };
  $('bundledFiles').replaceChildren();
  const names = kind == 'image' ? ['K1.Jpg','K4.Jpg'] : [];
  for (const name of await stored('keys')) if ((kind == 'image' ? !name.toUpperCase().endsWith('.ASCII') : name.toUpperCase().endsWith('.ASCII')) && !names.includes(name)) names.push(name);
  for (const name of names) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = name;
    button.onclick = () => { selectedFile = null; $('fileName').value = name; };
    button.ondblclick = () => { button.click(); $('fileDialog').close('ok'); }; $('bundledFiles').append(button);
  }
  if (!await modal('fileDialog')) return null;
  let name = $('fileName').value;
  if (!name) return null;
  if (saving && kind == 'params') {
    // The original filter ends with a space, so even a typed .ASCII receives another suffix.
    name += '.ASCII';
  } else if (saving && !name.includes('.')) {
    name += '.' + extensions[Number($('fileType').value)];
  }
  if (saving) return {name};
  if (selectedFile && selectedFile.name == name) { await stored('put', name, selectedFile); return {name, blob:selectedFile}; }
  return {name, blob:await resolveFile(name)};
}
async function resolveFile(name) {
  const file = await stored('get', name); if (file) return file;
  const base = name.split(/[\\/]/).pop();
  if (base !== name) {
    // Desktop settings store absolute paths; uploaded files are stored by basename.
    const imported = await stored('get', base);
    if (imported) return imported;
  }
  if (base == 'K1.Jpg' || base == 'K4.Jpg') {
    const response = await fetch('app/' + base); if (response.ok) return response.blob();
  }
  throw new Error('Parameter is not valid.');
}
async function download(name, blob) {
  await stored('put', name, blob);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const actions = {
  loadImage: safe(async () => {
    form.stav = '0%'; form.path = ''; form.path2 = ''; paint();
    const file = await chooseFile('image', false); if (!file) return;
    form.path2 = file.name;
    if (form.Image) form.Image.Dispose();
    try { form.Image = await loadImage(file.blob); }
    catch(error) {
      if(!form.Image||!(error instanceof MissingJpegScanError))throw error;
      // The Windows PictureBox clears the disposed display image after the
      // missing-scan repaint error. Source still holds the last good image.
      form.Image=null;
      paint();
      await message(error.message,'Microsoft .NET Framework');
      return;
    }
    if (form.Source) form.Source.Dispose(); form.Source = await loadImage(file.blob); form.path = file.name;
    $('button7').disabled = false; $('button3').disabled = false; formFocus.setDisabled($('button2'), true); paint();
  }, ' CHYBA NAČÍTÁNÍ OBRÁZKU.', ''),
  saveImage: safe(async () => {
    form.path = ''; const file = await chooseFile('image', true);
    if (file && form.Image) await download(file.name, await saveImage(form.Image, file.name));
  }, ' CHYBA UKLÁDÁNÍ OBRÁZKU.', ''),
  saveParameters: safe(async () => {
    form.path = ''; const file = await chooseFile('params', true);
    if (file) await download(file.name, new Blob([form.SaveParameters()], {type:'text/plain;charset=utf-8'}));
  }, ' CHYBA PŘI UKLÁDÁNÍ PARAMETRŮ.'),
  loadParameters: safe(async () => {
    form.path = ''; const file = await chooseFile('params', false); if (!file) return;
    try {
      await form.LoadParameters(readParameterText(await file.blob.arrayBuffer()), async name => {
        const image = await loadImage(await resolveFile(name));
        $('button7').disabled = false; $('button3').disabled = false; formFocus.setDisabled($('button2'), true);
        return image;
      }, async text => { sync([]); await message(text); });
      colors(); sync();
    } catch (ex) { sync([]); throw ex; }
  }, ' CHYBA NAČÍTÁNÍ PARAMETRŮ.'),
  panel1: () => formFocus.toggle($('panel1')),
  panel2: () => formFocus.toggle($('panel2')),
  panel3: () => formFocus.toggle($('panel3')),
  about: () => about.ShowDialog(),
  exit: () => { $('window').hidden = true; trackAnimation(null); document.title = ''; }
};
$('button8').onclick = actions.loadParameters; $('button10').onclick = actions.saveParameters;
document.querySelectorAll('[data-action]').forEach(button => button.onclick = () => {
  formFocus.returnToForm(); actions[button.dataset.action]();
});
document.querySelectorAll('details').forEach(menu => menu.ontoggle = () => {
  if (menu.open) document.querySelectorAll('details').forEach(other => { if (other != menu) other.open = false; });
});
document.addEventListener('pointerdown', event => { if (!event.target.closest('nav')) document.querySelectorAll('details').forEach(menu => menu.open = false); });
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  const action = event.ctrlKey ? {o:'loadImage',s:'saveImage',l:'loadParameters',k:'saveParameters',c:'panel1',a:'panel2',p:'panel3'}[event.key.toLowerCase()] : event.altKey ? {F1:'about',F4:'exit'}[event.key] : null;
  if (action) { event.preventDefault(); actions[action](); }
});
sync();

new ResizeObserver(() => paint()).observe($('pictureBox1'));
