import { AppModel } from './AppModel.js';
import { PreviewUpdater, finalPreviewWidth, finalPreviewHeight } from './PreviewUpdater.js';
import { Renderer } from './Renderer.js';
import { GradientEditor } from './GradientEditor.js';
import { gradientSwatch } from './GradientSwatch.js';
import { sliderBehavior } from './Sliders.js';
import { parseDouble, parseInt32, formatFixed } from './Numeric.js';
import { decodeConfigText } from './ImageInfo.js';
import { drawBitmap, encodeImage, download } from './Encoders.js';
import { resolveSaveName } from './SaveName.js';

const $ = id => document.getElementById(id);
const model = new AppModel();
const renderer = new Renderer();
const paintGradient = gradientSwatch($('gradient'));
const readFailure = 'Nepodařilo se přečíst soubor. Pravděpodobně jde o špatný formát dat.';
const writeFailure = 'Nepodařilo se zapsat soubor.';
function message(text, title = 'PPKSMNVATSN') {
  $('messageTitle').textContent = title; $('messageText').textContent = text;
  if (!$('messageDialog').open) $('messageDialog').showModal();
}
function crash(error) { message(`${error.name}\n\n${error.message}`); }
function applicationError(text, caption, error) { message(`${text}\n\nChyba:\n\n${error.message}`, caption); }
const updater = new PreviewUpdater(bitmap => drawBitmap($('preview'), bitmap), busy => { $('busy').style.visibility = busy ? 'visible' : 'hidden'; }, crash);
function renderRequested() { try { updater.UpdateRequested(model.CreateCurrentImageInfo()); } catch (error) { crash(error); } }
function fitPreview() {
  const canvas = $('preview'), container = canvas.parentElement;
  // Fit the completed image size once so the intermediate bitmaps sharpen in place.
  const scale = Math.max(0, Math.min(1, (container.clientWidth - 2) / finalPreviewWidth,
    (container.clientHeight - 6) / finalPreviewHeight));
  canvas.style.width = `${finalPreviewWidth * scale}px`; canvas.style.height = `${finalPreviewHeight * scale}px`;
}
new ResizeObserver(fitPreview).observe($('preview').parentElement);
function invalid(input, error) {
  input.classList.toggle('invalid', !!error);
  input.setAttribute('aria-invalid', error ? 'true' : 'false');
  input.title = error || '';
}
function syncRadius() {
  const enabled = model.CoordinateSystem === 'CircularInversion';
  document.querySelectorAll('.radius input').forEach(input => { input.disabled = !enabled; });
}
function syncSlider(input, value) {
  // WPF RangeBase displays its zero default for a non-finite binding value.
  input.value = String(Number.isFinite(value) ? value : 0);
}
function formatBound(value) {
  if (value === Infinity) return '∞';
  if (value === -Infinity) return '-∞';
  return formatFixed(value);
}
function syncConfig() {
  $('expression').value = model.ExpressionString;
  document.querySelectorAll('[data-key]').forEach(input => { input.value = formatBound(model[input.dataset.key]); invalid(input, null); });
  document.querySelectorAll('[data-slider]').forEach(input => syncSlider(input, model[input.dataset.slider]));
  document.querySelectorAll('[name=coordinates]').forEach(input => { input.checked = input.value === model.CoordinateSystem; });
  paintGradient(model.Gradient); syncRadius();
}
$('expression').addEventListener('input', () => {
  try {
    const changed = model.SetExpression($('expression').value);
    const error = model.validationErrors.ExpressionString;
    $('expression').classList.toggle('invalid', !!error); $('expression').setAttribute('aria-invalid', error ? 'true' : 'false');
    if (error) $('expression').title = error;
    else $('expression').title = expressionHelp;
    if (changed) renderRequested();
  } catch (error) { crash(error); }
});
const expressionHelp = $('expression').title;
for (const input of document.querySelectorAll('[data-key]')) {
  input.addEventListener('input', () => {
    try {
      // The main WPF bindings parse NumberStyles.Any with en-US symbols.
      const value = parseDouble(input.value, true, '$', '∞'), key = input.dataset.key;
      invalid(input, null);
      const formatted = formatBound(value);
      if (formatted !== input.value) {
        const {selectionStart, selectionEnd, selectionDirection} = input;
        input.value = formatted;
        input.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
      }
      if (model[key] === value || Number.isNaN(model[key]) && Number.isNaN(value)) return;
      model[key] = value;
      const slider = document.querySelector(`[data-slider=${key}]`); if (slider) syncSlider(slider, value);
      renderRequested();
    } catch (error) { invalid(input, error.message); }
  });
}
for (const input of document.querySelectorAll('[data-slider]')) {
  input.addEventListener('input', () => {
    const key = input.dataset.slider, value = Number(input.value);
    if (model[key] === value) return;
    model[key] = value;
    const text = document.querySelector(`[data-key=${key}]`); text.value = formatBound(value); invalid(text, null); renderRequested();
  });
  sliderBehavior(input, input.dataset.slider === 'CircleRadius' ? .1 : 1, .1);
}
for (const radio of document.querySelectorAll('[name=coordinates]')) radio.addEventListener('change', () => { if (radio.checked) { model.CoordinateSystem = radio.value; syncRadius(); renderRequested(); } });
function syncSizes() {
  const match = [...$('sizes').options].findIndex(option => {
    const parts = option.text.split(' '); return parts.length > 2 && parts[0] === $('width').value && parts[2] === $('height').value;
  });
  $('sizes').selectedIndex = match < 0 ? 9 : match;
}
$('sizes').addEventListener('change', () => {
  const parts = $('sizes').value.split(' ');
  if (parts.length > 2) {
    model.Width = parseInt32(parts[0]); model.Height = parseInt32(parts[2]);
    $('width').value = parts[0]; $('height').value = parts[2];
    for (const input of document.querySelectorAll('[data-size]')) { model.validationErrors[input.dataset.size] = null; invalid(input, null); }
  }
});
for (const input of document.querySelectorAll('[data-size]')) {
  input.addEventListener('input', syncSizes);
  const commit = () => {
    try {
      const key = input.dataset.size, value = parseInt32(input.value);
      if (model[key] !== value) { model[key] = value; model.validationErrors[key] = value <= 0 ? 'Negative!' : null; }
      invalid(input, model.validationErrors[key]);
      if (!model.validationErrors[key]) {
        input.value = String(value);
        syncSizes();
      }
    } catch (error) { invalid(input, error.message); }
  };
  input.addEventListener('change', commit); input.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); });
}
$('quality').addEventListener('input', () => { model.AAQuality = Number($('quality').value); $('samples').textContent = model.AAQuality * model.AAQuality; });
sliderBehavior($('quality'), 1, .1, true);
const gradientEditor = new GradientEditor(stops => { model.Gradient = stops; paintGradient(stops); renderRequested(); }, sliderBehavior);
$('gradient').onclick = () => gradientEditor.Open(model.Gradient);
$('about').onclick = () => $('aboutDialog').showModal();
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => $(button.dataset.close).close();
for (const id of ['gradientDialog', 'aboutDialog', 'progressDialog', 'replaceDialog']) $(id).addEventListener('cancel', e => e.preventDefault());
$('fileMenu').onclick = () => { $('fileItems').hidden = !$('fileItems').hidden; $('fileMenu').setAttribute('aria-expanded', String(!$('fileItems').hidden)); };
document.addEventListener('click', e => { if (!e.target.closest('.menu')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
function closeMenu() { $('fileItems').hidden = true; $('fileMenu').setAttribute('aria-expanded', 'false'); }

let fileMode = 'open', bundledPath = null;
const savedNames = new Set();
function confirmReplacement(filename) {
  const dialog = $('replaceDialog');
  $('replaceText').textContent = `Soubor „${filename}“ již existuje. Chcete jej nahradit?`;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
    dialog.showModal();
  });
}
function fileDialog(mode) {
  closeMenu(); fileMode = mode; bundledPath = null;
  $('fileTitle').textContent = mode === 'open' ? 'Otevřít' : 'Uložit jako';
  $('openFiles').hidden = mode !== 'open'; $('filename').value = '';
  $('fileOK').textContent = mode === 'open' ? 'Otevřít' : 'Uložit'; $('fileOK').disabled = true;
  $('fileType').replaceChildren();
  const types = mode === 'export' ? ['PNG (*.png)', 'TIFF (*.tiff)', 'JPEG (*.jpg)'] : ['Text File (*.txt)'];
  for (const text of types) { const option = document.createElement('option'); option.textContent = text; $('fileType').append(option); }
  document.querySelectorAll('#bundledFiles button').forEach(button => button.setAttribute('aria-selected', 'false'));
  $('fileDialog').showModal();
  $('filename').focus();
}
$('openConfig').onclick = () => fileDialog('open'); $('saveConfig').onclick = () => fileDialog('save');
$('export').onclick = () => {
  if (model.validationErrors.Width || model.validationErrors.Height) message('Neplatná velikost obrázku!', '');
  else fileDialog('export');
};
$('filename').addEventListener('input', () => {
  const name = $('filename').value;
  bundledPath = manifest.find(path => path.split('/').pop() === name) || null;
  $('fileOK').disabled = !name.trim();
});
$('filename').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || $('fileOK').disabled) return;
  // Closing the modal restores the launcher button's focus. Consume Enter
  // here so its default action cannot immediately open the picker again.
  e.preventDefault();
  $('fileOK').click();
});
$('browse').onclick = () => { $('configFile').value = ''; $('configFile').click(); };
function loadConfig(text) {
  try {
    model.LoadConfig(text); syncConfig();
    $('expression').classList.toggle('invalid', !!model.validationErrors.ExpressionString);
    renderRequested();
  } catch (error) {
    if (['InvalidOperationException','IOException','ArgumentNullException','ArgumentException','ArgumentOutOfRangeException','FormatException','OverflowException','IndexOutOfRangeException'].includes(error.name)) applicationError(readFailure, 'Chyba čtení souboru!', error);
    else crash(error);
  }
}
$('configFile').addEventListener('change', async () => {
  const file = $('configFile').files[0]; if (!file) return;
  $('fileDialog').close();
  try { loadConfig(decodeConfigText(await file.arrayBuffer())); } catch (error) { applicationError(readFailure, 'Chyba čtení souboru!', error); }
});
let manifest = [];
try {
  const response = await fetch('port/manifest.json'); if (!response.ok) throw new Error(response.statusText);
  manifest = await response.json();
  for (const path of manifest) {
    const button = document.createElement('button'); button.textContent = path.split('/').pop(); button.setAttribute('role', 'option'); button.setAttribute('aria-selected', 'false');
    button.onclick = () => {
      bundledPath = path; $('filename').value = button.textContent; $('fileOK').disabled = false;
      document.querySelectorAll('#bundledFiles button').forEach(item => item.setAttribute('aria-selected', String(item === button)));
    };
    button.ondblclick = () => { button.click(); $('fileOK').click(); }; $('bundledFiles').append(button);
  }
} catch (error) { applicationError(readFailure, 'Chyba čtení souboru!', error); }
$('fileOK').onclick = async () => {
  const mode = fileMode, name = $('filename').value.trim(), index = $('fileType').selectedIndex + 1;
  if (mode === 'open') {
    if (!bundledPath) { message(`Soubor ${name} nebyl nalezen.`, 'Otevřít'); return; }
    const path = bundledPath; $('fileDialog').close();
    try { const response = await fetch(`app/${path}`); if (!response.ok) throw new Error(response.statusText); loadConfig(decodeConfigText(await response.arrayBuffer())); }
    catch (error) { applicationError(readFailure, 'Chyba čtení souboru!', error); }
  } else {
    const suffix = mode === 'save' ? '.txt' : ['.png', '.tiff', '.jpg'][index - 1];
    const filename = resolveSaveName(name, suffix);
    if (!filename) return;
    const savedName = filename.toLowerCase();
    if (savedNames.has(savedName) && !(await confirmReplacement(filename))) {
      const input = $('filename');
      input.focus();
      input.select();
      return;
    }
    $('fileDialog').close();
    try {
      if (mode === 'save') {
        const config = model.CreateCurrentImageInfo().toString() + '\r\n';
        download(new Blob([config], { type: 'text/plain;charset=utf-8' }), filename);
        savedNames.add(savedName);
      } else {
        model.CreateCurrentImageInfo();
        const info = model.CreateCurrentImageInfo();
        $('progress').value = 0; $('progressDialog').showModal();
        const bitmap = await renderer.Render(info, model.AAQuality, value => { $('progress').value = value; });
        if ($('progressDialog').open) $('progressDialog').close();
        if (bitmap) {
          const blob = await encodeImage(bitmap, index);
          download(blob, filename);
          savedNames.add(savedName);
        }
      }
    } catch (error) {
      if ($('progressDialog').open) $('progressDialog').close();
      if (mode === 'save' || error.name === 'IOException') applicationError(writeFailure, 'Chyba zápisu souboru!', error);
      else crash(error);
    }
  }
};
$('cancelRender').onclick = () => { renderer.Cancel(); $('progressDialog').close(); };
window.addEventListener('error', event => { event.preventDefault(); crash(event.error || new Error(event.message)); });
window.addEventListener('unhandledrejection', event => { event.preventDefault(); crash(event.reason); });
for (const input of document.querySelectorAll('[data-size]')) input.value = String(model[input.dataset.size]);
syncSizes();
syncConfig();
renderRequested();
