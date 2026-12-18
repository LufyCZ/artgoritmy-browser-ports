import { decodeVclJpeg } from './jpeg.mjs';
import { blit, decodeOpenBMP } from './runtime.js';
import { ResizeBmp } from './Unit5.js';

const filters = [
  ['Bitmaps (*.bmp)', /\.bmp$/i],
  ['Jpeg (*.jpg)', /\.jpg$/i],
  ['All files', /\.(bmp|jpg)$/i],
];
const files = new Map();
const sortByName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
let lastFilter = 0;
let lastFilename = '';
const displayName = filename => filename.replace(/\.[^.]+$/, '');

function showFullPicture(bitmap) {
  const dialog = document.createElement('dialog');
  dialog.className = 'tool-window full-picture-dialog';
  dialog.setAttribute('aria-label', 'Preview');
  dialog.innerHTML = `
    <header>Preview<button type="button" class="close" aria-label="Close Preview">×</button></header>
    <div><canvas aria-label="Full-size picture"></canvas></div>`;
  const close = dialog.querySelector('button');
  blit(dialog.querySelector('canvas'), bitmap);
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  close.focus();
}

export function choosePicture(input) {
  const dialog = document.createElement('dialog');
  dialog.className = 'tool-window open-picture-dialog';
  dialog.setAttribute('aria-label', 'Open');
  dialog.innerHTML = `
    <header>Open</header>
    <form>
      <div class="picture-chooser-body">
        <div class="picture-chooser-files">
          <select aria-label="Files" size="7"></select>
          <label>File name: <input type="text" autocomplete="off"></label>
          <label>Files of type: <select></select></label>
        </div>
        <div class="picture-chooser-preview">
          <button type="button" class="preview-picture" aria-label="Preview" title="Preview" disabled></button>
          <div class="picture-preview-pane" role="group" aria-label="Picture preview">
            <span>(None)</span><canvas aria-label="Selected picture" hidden></canvas>
          </div>
        </div>
      </div>
      <div class="message-buttons">
        <button type="button">Browse...</button>
        <button type="submit">Open</button>
        <button type="button">Cancel</button>
      </div>
    </form>`;
  const [list, types] = dialog.querySelectorAll('select');
  const name = dialog.querySelector('input');
  const [enlarge, browse, , cancel] = dialog.querySelectorAll('button');
  const canvas = dialog.querySelector('canvas');
  const pane = canvas.parentElement;
  const empty = pane.querySelector('span');
  const home = input.parentNode;
  const next = input.nextSibling;
  for (const [label] of filters) types.add(new Option(label));
  types.selectedIndex = lastFilter;
  let draftFile = lastFilename, previewBitmap = null, previewRevision = 0;
  name.value = displayName(lastFilename);
  function showFiles(selected = list.value) {
    const [, pattern] = filters[types.selectedIndex];
    const names = [...files.values()].map(file => file.name).filter(name => pattern.test(name));
    names.sort(sortByName.compare);
    list.replaceChildren(...names.map(name => new Option(name)));
    list.value = selected;
  }
  async function showPreview(file) {
    const revision = ++previewRevision;
    previewBitmap = null;
    enlarge.disabled = true;
    canvas.hidden = true;
    empty.hidden = false;
    try {
      const buffer = await file.arrayBuffer();
      const bitmap = /\.jpg$/i.test(file.name) ? await decodeVclJpeg(buffer) : decodeOpenBMP(buffer);
      if (revision !== previewRevision || !dialog.open) return;
      const maxWidth = pane.clientWidth, maxHeight = pane.clientHeight;
      const { width, height } = bitmap;
      const fits = width <= maxWidth && height <= maxHeight;
      const scaledWidth = Math.min(maxWidth, Math.max(1, Math.floor(width * maxHeight / height)));
      const scaledHeight = Math.min(maxHeight, Math.max(1, Math.floor(height * maxWidth / width)));
      const picture = fits ? bitmap : ResizeBmp(bitmap, scaledWidth, scaledHeight);
      blit(canvas, picture);
      canvas.style.left = (fits ? Math.floor((maxWidth - picture.width) / 2) : 0) + 'px';
      canvas.style.top = (fits ? Math.floor((maxHeight - picture.height) / 2) : 0) + 'px';
      previewBitmap = bitmap;
      empty.hidden = true;
      canvas.hidden = false;
      enlarge.disabled = false;
    } catch {
      // The original preview shows (None) for an unreadable image.
    }
  }
  function stage() {
    const chosen = Array.from(input.files);
    for (const file of chosen) files.set(file.name.toLowerCase(), file);
    if (chosen.length === 1) {
      draftFile = chosen[0].name;
      name.value = displayName(draftFile);
      showFiles(draftFile);
      if (list.value) showPreview(chosen[0]);
    } else {
      showFiles();
    }
    input.value = '';
    name.focus();
    name.select();
  }
  return new Promise(resolve => {
    function finish(selection) {
      input.removeEventListener('change', stage);
      home.insertBefore(input, next);
      dialog.close();
      dialog.remove();
      resolve(selection);
    }
    function accept() {
      const typed = name.value.trim();
      if (!typed) return;
      const basename = draftFile || typed.replace(/^"([^"]+)"$/, '$1').split(/[\\/]/).at(-1);
      if (!basename) return;
      const file = files.get(basename.toLowerCase());
      lastFilter = types.selectedIndex;
      lastFilename = file?.name ?? basename;
      finish({ file, name: lastFilename });
    }
    dialog.querySelector('form').onsubmit = event => { event.preventDefault(); accept(); };
    types.onchange = () => showFiles();
    list.onchange = () => {
      if (!list.value) return;
      draftFile = list.value;
      name.value = displayName(draftFile);
      showPreview(files.get(draftFile.toLowerCase()));
    };
    list.ondblclick = () => { if (list.value) accept(); };
    name.oninput = () => { draftFile = ''; };
    enlarge.onclick = () => { if (previewBitmap) showFullPicture(previewBitmap); };
    cancel.onclick = () => finish(null);
    dialog.oncancel = event => { event.preventDefault(); finish(null); };
    browse.onclick = () => input.click();
    input.value = '';
    input.addEventListener('change', stage);
    dialog.append(input);
    document.body.append(dialog);
    showFiles();
    dialog.showModal();
    name.focus();
    name.select();
  });
}
