import { PatternGenerator } from './PatternGenerator.js';
import { getExtension, parseIntJava, NumberFormatException } from './Utils.js';
import { FileFilterFC } from './FileFilterFC.js';
import { ImageFilterFC } from './ImageFilterFC.js';
import { render, svg, recorderPixels } from './Renderer.js';
import { bmp, tiff, gif, jpeg, download } from './ImageExport.js';
import { png } from './PngWriter.js';
import { chooseColor } from './ColorChooser.js';
import { MenuNavigation } from '../../../../_runtime/swing-menu.mjs';
import { pasteSwingField } from '../../../../_runtime/swing-field-paste.mjs';
import { swingFileList } from '../../../../_runtime/swing-file-list.mjs';
import { compileFileGlob, isFileGlob } from '../../../../_runtime/swing-file-glob.mjs';

export const limits = 'Veľkosť: 5-100<br>Stupne: 0-20<br>Otočenie: 0-360<br>Rozptyl pozície: 0-50<br>Rozptyl veľkosti: 0-50<br>Rozptyl farieb: 0-255<br>Hrúbka ťahu: 0-10';
const fields = { lineHeight: 'lineHeightField', polysInput: 'polysField', angle: 'angleField', randPos: 'randPosField', randSize: 'randSizeField', randStrokeColor: 'randStrokeColorField', strokeWeight: 'sWeightField', randFillColor: 'randFillColorField' };
const windowsFileNames = /^Win/i.test(globalThis.navigator?.platform ?? '');
const slashes = name => windowsFileNames ? name.replaceAll('\\', '/') : name;
const directoryOf = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const basename = path => path.slice(path.lastIndexOf('/') + 1);
const sessionPath = (name, folder, withinDestination) => {
  const path = slashes(name);
  if (withinDestination && (path.startsWith('/') || windowsFileNames && /^[a-z]:/i.test(path))) return null;
  const parts = path.startsWith('/') || !folder ? [] : folder.split('/');
  for (const part of path.split('/')) {
    if (part === '..') {
      if (withinDestination && !parts.length) return null;
      parts.pop();
    }
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
};
async function folderAt(root,path,create=false) {
  if (path) for (const part of path.split('/')) root = await root.getDirectoryHandle(part,{create});
  return root;
}
async function lookupEntry(lookup) {
  try { return await lookup(); }
  catch (error) {
    if (!['NotFoundError','TypeMismatchError','TypeError'].includes(error.name)) throw error;
  }
}
async function folderEntries(folder) {
  const entries = [];
  for await (const entry of folder.values()) entries.push(entry);
  return entries;
}
export class PatternGeneratorMainWindow {
  constructor() {
    this.patterngenerator = null;
    this.canvas = document.getElementById('drawing');
    this.messages = [];
    this.knownFiles = new Map();
    this.folders = new Set(['']);
    this.pendingActions = Promise.resolve();
    this.initComponents();
  }
  element(id) { return document.getElementById(id); }
  setColor(id, [r, g, b, alpha = 255]) { const button = this.element(id); button.dataset.color = [r, g, b].join(' '); button.dataset.alpha = alpha; button.style.background = `rgba(${r},${g},${b},${alpha / 255})`; }
  getColor(id) { return this.element(id).dataset.color.split(' ').map(Number); }
  guard(action) {
    return async (...args) => {
      try { await action(...args); }
      catch (e) { this.errorMessage(e.message, 'Exception'); }
    };
  }
  enqueue(action) {
    // Swing handles the file read before the next Draw/Random/Save action.
    this.pendingActions = this.pendingActions.then(this.guard(action));
    return this.pendingActions;
  }
  initComponents() {
    for (const id of ['strokeColorButton', 'fillColorButton', 'backgroundColorButton']) {
      this.setColor(id, this.getColor(id));
      this.element(id).onclick = () => chooseColor(id === 'strokeColorButton' ? [0, 0, 0] : [...this.getColor(id), Number(this.element(id).dataset.alpha)], c => this.setColor(id, c));
    }
    const events = { drawButton: () => this.enqueue(() => this.showPatternGenerator()), randomButton: () => this.enqueue(() => this.randomButtonActionPerformed()),
      saveImageButton: () => this.enqueue(() => this.saveImageButtonActionPerformed()), saveParametresButton: () => this.enqueue(() => this.saveParametresButtonActionPerformed()),
      loadParametresButton: () => this.loadParametresButtonActionPerformed(), contentsMenuItem: () => this.contentsMenuItemActionPerformed(), aboutMenuItem: () => this.aboutMenuItemActionPerformed() };
    for (const [id, action] of Object.entries(events)) this.element(id).onclick = this.guard(action);
    new MenuNavigation(document.querySelector('#window nav'),{pressToOpen:true});
    const first = this.element('lineHeightField');
    const last = this.element('drawButton');
    const workspace = this.element('MainPanel');
    workspace.addEventListener('paste', pasteSwingField);
    workspace.addEventListener('keydown', event => {
      if (event.isComposing || event.defaultPrevented) return;
      if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) {
        // Swing's workspace has no default button. Space activates the focused button.
        event.preventDefault();
      }
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
      const start = event.shiftKey ? first : last;
      if (event.target !== start) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    });
    const message = this.element('messageDialog');
    const messageOK = this.element('messageOK');
    const dismissMessage = () => {
      if (message.contains(document.activeElement)) document.activeElement.blur();
      message.close();
      if (!this.messages.length) {
        this.messageFocus?.focus({ preventScroll: true });
        this.messageFocus = null;
      }
    };
    messageOK.onclick = dismissMessage;
    message.addEventListener('cancel', event => {
      event.preventDefault();
      dismissMessage();
    });
    message.addEventListener('close', () => this.nextMessage());
    message.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      messageOK.focus();
    });
    const filename = this.element('fileName');
    const listing = this.element('saveFiles');
    const rowsPerColumn = 6;
    listing.style.setProperty('--file-rows', rowsPerColumn);
    this.saveFiles = swingFileList(listing, {
      rowsPerColumn,
      onSelect: file => { filename.value = file.text; },
      onApprove: () => this.element('fileSave').click(),
      onParent: () => this.element('fileUp').click(),
    });
    filename.onfocus = () => this.saveFiles.clearSelection();
    this.element('fileBrowse').onclick = () => this.element('openFile').click();
    this.element('openFile').onchange = e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const chooser = this.element('saveDialog');
      if (chooser.open && chooser.dataset.mode === 'open') chooser.close();
      this.rememberFile(file.name,file);
      this.enqueue(() => this.readParametres(file.name,file));
    };
  }
  showPatternGenerator() {
    const params = { polysInput: this.element('polysField').value };
    let error = false;
    for (const key of Object.keys(fields)) if (key !== 'polysInput') params[key] = 0;
    try { for (const [key, id] of Object.entries(fields)) if (key !== 'polysInput') params[key] = parseIntJava(this.element(id).value); }
    catch (e) { if (!(e instanceof NumberFormatException)) throw e; error = true; }
    const p = params;
    p.withStroke = this.element('withStrokeCheckBox').checked; p.withFill = this.element('withFillCheckBox').checked;
    p.strokeColor = this.getColor('strokeColorButton'); p.fillColor = this.getColor('fillColorButton'); p.backColor = this.getColor('backgroundColorButton');
    if (p.lineHeight > 4 && p.lineHeight <= 100 && p.angle >= 0 && p.angle <= 360 && p.randPos >= 0 && p.randPos <= 50 && p.randSize >= 0 && p.randSize <= 50 && p.randStrokeColor >= 0 && p.strokeWeight >= 0 && p.strokeWeight <= 10 && p.randStrokeColor <= 255 && p.randFillColor >= 0 && p.randFillColor <= 255 && !error) {
      if (this.patterngenerator === null) this.patterngenerator = new PatternGenerator(params, this);
      else { Object.assign(this.patterngenerator, params); this.patterngenerator.polyWidth = p.lineHeight; }
      render(this.canvas, this.patterngenerator.draw());
    } else this.errorMessage('Chybný formát vstupných parametrov.<br>' + limits, 'Chybné parametre', true);
  }
  ensureGenerator() {
    if (this.patterngenerator === null) {
      this.patterngenerator = new PatternGenerator({}, this);
      this.patterngenerator.setup(); render(this.canvas, this.patterngenerator.scene);
    }
  }
  loadParametresButtonActionPerformed() {
    this.ensureGenerator();
    this.fileDialog('parametre.txt', new FileFilterFC(), (name,file) =>
      this.enqueue(() => this.readParametres(name,file)), 'open');
  }
  async readParametres(name,file) {
    const title = 'Chyba pri načítaní parametrov';
    const unreadable = 'Zadaný súbor neexistuje, alebo z neho nemožno čítať.';
    if (file === undefined) { this.errorMessage(unreadable,title); return; }
    if (getExtension(name.slice(name.lastIndexOf('/')+1)) !== 'txt') {
      this.errorMessage('Parametre možno načítať len z textového súboru (*.txt).', title);
      return;
    }
    let text;
    try {
      const source = file?.kind === 'file' ? await file.getFile() : file;
      text = typeof source === 'string' ? source : await source.text();
    }
    catch { this.errorMessage(unreadable,title); return; }
    this.patterngenerator.loadParametres(text);
  }
  knownPath(path, entries) {
    if (entries.has(path)) return path;
    if (windowsFileNames) {
      const folded = path.toLowerCase();
      return [...entries.keys()].find(entry => entry.toLowerCase() === folded);
    }
  }
  rememberFile(path, file) {
    this.knownFiles.set(path,file);
    for (let folder = directoryOf(path); !this.folders.has(folder); folder = directoryOf(folder)) {
      this.folders.add(folder);
    }
  }
  async saveFile(data, path, type, destination) {
    const name = basename(path);
    let source = data;
    if (destination) {
      try {
        const folder = await folderAt(destination,directoryOf(path),true);
        source = await folder.getFileHandle(name,{create:true});
        await new Blob([data],{type}).stream().pipeTo(await source.createWritable());
      } catch {
        this.errorMessage('Do súboru nemožno zapisovať.', 'Chyba pri ukladaní');
        return false;
      }
    } else download(data,name,type);
    this.rememberFile(path,getExtension(name)==='txt'?source:null);
    return true;
  }
  fileDialog(name, filter, action, mode = 'save') {
    const dialog = this.element('saveDialog');
    const filename = this.element('fileName');
    const format = this.element('fileFilter');
    const listing = this.element('saveFiles');
    const loading = mode === 'open';
    const folderInput = this.element('openFolder');
    const browseFolder = this.element('fileBrowseFolder');
    const up = this.element('fileUp');
    const form = dialog.querySelector('form');
    let folder = '';
    let localRoot, localEntries = [];
    let busy = false;
    const active = () => dialog.open && form.onsubmit === submit;
    const run = action => this.guard(async () => {
      if (busy) return;
      busy = true;
      try { await action(); }
      finally { busy = false; }
    });
    this.element('fileDestination').hidden = typeof window.showDirectoryPicker !== 'function';
    const choose = this.element('fileChooseDestination');
    const useSession = this.element('fileUseDownloads');
    choose.textContent = loading ? 'Open local folder...' : 'Choose save folder...';
    useSession.textContent = loading ? 'Use session files' : 'Use downloads';
    const showLocation = () => {
      this.element('fileDestinationName').value = localRoot?.name ?? (loading ? 'Session files' : 'Downloads');
      useSession.hidden = !localRoot;
    };
    showLocation();
    dialog.dataset.mode = mode;
    this.element('saveTitle').textContent = this.element('fileSave').textContent = loading ? 'Open' : 'Save';
    this.element('fileBrowse').hidden = !loading;
    browseFolder.hidden = !loading || !('webkitdirectory' in folderInput);
    const fontMeter = document.createElement('canvas').getContext('2d');
    const standard = new Option(filter.getDescription(), 'format');
    const wildcard = new Option('', 'glob');
    let matches;
    const refresh = () => {
      const accept = format.value === 'glob' ? matches : file => filter.accept(file);
      const sort = (a,b) => a.text.localeCompare(b.text, undefined, { sensitivity: 'base' });
      const visible = name => windowsFileNames || !name.startsWith('.');
      const sessionNames = paths => [...paths].filter(path => path && directoryOf(path) === folder).map(basename);
      const names = (kind,paths) => localRoot
        ? localEntries.filter(entry => entry.kind === kind).map(entry => entry.name)
        : sessionNames(paths);
      const directories = names('directory',this.folders).filter(visible)
        .map(text => ({text, className:'file-folder'})).sort(sort);
      const files = names('file',this.knownFiles.keys()).filter(name => visible(name) && accept(name))
        .map(text => ({text})).sort(sort);
      const entries = [...directories,...files];
      this.element('fileLocation').hidden = !localRoot && this.folders.size === 1;
      this.element('currentFolder').value = '/' + folder;
      up.disabled = !folder;
      const {fontWeight, fontSize, fontFamily} = getComputedStyle(listing);
      fontMeter.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const longest = entries.reduce((width, entry) => {
        const icon = entry.className ? 16 : 0;
        return Math.max(width, fontMeter.measureText(entry.text).width + icon);
      }, 0);
      listing.style.setProperty('--file-column-width', `${Math.ceil(longest) + 22}px`);
      listing.scrollLeft = 0;
      this.saveFiles.replace(entries);
    };
    const resetFilter = () => {
      const wasFiltered = format.value === 'glob';
      wildcard.remove();
      format.value = 'format';
      if (wasFiltered) refresh();
    };
    const navigate = (path,entries=[]) => {
      folder = path;
      localEntries = entries;
      resetFilter();
      refresh();
      filename.focus();
    };
    choose.onclick = run(async () => {
      try {
        const root = await window.showDirectoryPicker(loading
          ? {id:'pattern-generator-input',mode:'read'} : {id:'pattern-generator-output',mode:'readwrite'});
        const entries = await folderEntries(root);
        if (!active()) return;
        localRoot = root;
        showLocation();
        navigate('',entries);
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
        if (active()) filename.focus();
      }
    });
    const detach = () => {
      localRoot = undefined;
      showLocation();
      navigate('');
    };
    useSession.onclick = () => { if (!busy) detach(); };
    up.onclick = run(async () => {
      const path = directoryOf(folder);
      const entries = localRoot ? await folderEntries(await folderAt(localRoot,path)) : [];
      if (active()) navigate(path,entries);
    });
    browseFolder.onclick = () => folderInput.click();
    folderInput.onchange = () => {
      for (const file of folderInput.files) {
        if (file.webkitRelativePath) this.rememberFile(file.webkitRelativePath,file);
      }
      folderInput.value = '';
      if (localRoot) detach();
      else { refresh(); filename.focus(); }
    };
    filename.value = name;
    format.replaceChildren(standard);
    format.onchange = refresh;
    refresh();
    this.element('fileCancel').onclick = () => dialog.close();
    const approve = run(async () => {
      // Swing bases approval on the right-trimmed name and retains the draft on rejection.
      const chosen = filename.value.replace(/[\x00-\x20]+$/, '');
      if (!chosen) { resetFilter(); filename.focus(); return; }
      const path = sessionPath(chosen,folder,Boolean(localRoot));
      if (path === null) {
        if (loading) return action(chosen,undefined);
        this.errorMessage('Do súboru nemožno zapisovať.', 'Chyba pri ukladaní');
        return;
      }
      const parentPath = directoryOf(path);
      const parent = localRoot ? await lookupEntry(() => folderAt(localRoot,parentPath)) : undefined;
      const diskDirectory = localRoot && (!path ? localRoot :
        parent && await lookupEntry(() => parent.getDirectoryHandle(basename(path))));
      const directory = localRoot ? (diskDirectory ? path : undefined) : this.knownPath(path,this.folders);
      if (directory !== undefined) {
        const entries = diskDirectory ? await folderEntries(diskDirectory) : [];
        if (active()) navigate(directory,entries);
        return;
      }
      const sessionFile = localRoot ? undefined : this.knownPath(path,this.knownFiles);
      const file = localRoot ? parent && await lookupEntry(() => parent.getFileHandle(basename(path)))
        : this.knownFiles.get(sessionFile);
      const found = localRoot ? file !== undefined : sessionFile !== undefined;
      if (!found && isFileGlob(path, windowsFileNames)) {
        const target = localRoot ? (parent ? parentPath : undefined) : this.knownPath(parentPath,this.folders);
        const pattern = basename(path);
        const match = compileFileGlob(pattern, windowsFileNames);
        if (match) {
          const entries = parent ? await folderEntries(parent) : [];
          if (!active()) return;
          if (target !== undefined) folder = target;
          if (localRoot && parent) localEntries = entries;
          matches = target === undefined ? () => false : match;
          wildcard.textContent = pattern;
          format.add(wildcard);
          format.value = 'glob';
          refresh();
          filename.focus();
          return;
        }
      }
      if (!active()) return;
      resetFilter();
      dialog.close();
      const approved = sessionFile ?? path;
      if (loading) return action(approved,file);
      const write = (data,type,name=approved) => this.saveFile(data,name,type,localRoot);
      return this.enqueue(() => action(approved,write));
    });
    const submit = event => { event.preventDefault(); return approve(); };
    form.onsubmit = submit;
    dialog.showModal();
    // Swing selects the full suggested filename for immediate replacement.
    filename.focus();
    filename.select();
  }
  saveParametresButtonActionPerformed() {
    if (this.patterngenerator === null) { this.errorMessage('Pred uložením parametrov je nutné vygenerovať obraz.', 'Chyba pri ukladaní parametrov'); return; }
    this.fileDialog('parametre.txt', new FileFilterFC(), (name,write) => {
      if (getExtension(name) === 'txt') return write(this.patterngenerator.saveParametres(), 'text/plain;charset=utf-8');
      else this.errorMessage('Parametre je potrebné ukladať do textového súboru (*.txt).', 'Chyba pri ukladaní parametrov');
    });
  }
  saveImageButtonActionPerformed() {
    if (this.patterngenerator === null) { this.errorMessage('Najprv je nutné generovať obraz, potom je možné ho uložiť.', 'Chyba pri ukladaní obrazu'); return; }
    this.fileDialog('pattern.tiff', new ImageFilterFC(), async (name,write) => {
      const ext = getExtension(name), generator = this.patterngenerator;
      if (ext === null) {
        if (await write(tiff(recorderPixels(generator.svgfile), 600, 600), 'image/tiff', name + '.tiff')) {
          render(this.canvas, generator.draw());
        }
      } else if (new ImageFilterFC().accept(name)) {
        if (ext === 'svg') return write(svg(generator.svgfile), 'image/svg+xml');
        else {
          const pixels = this.canvas.getContext('2d').getImageData(0, 0, 600, 600).data;
          if (ext === 'tiff' || ext === 'tif') return write(tiff(pixels, 600, 600), 'image/tiff');
          if (!['jpg', 'jpeg', 'png', 'gif', 'bmp', 'JPG', 'JPEG', 'PNG', 'GIF', 'BMP'].includes(name.slice(name.lastIndexOf('.') + 1))) return write(tiff(pixels, 600, 600), 'image/tiff', name + '.tif');
          if (ext === 'bmp') return write(bmp(pixels, 600, 600), 'image/bmp');
          if (ext === 'gif') return write(gif(pixels, 600, 600), 'image/gif');
          if (ext === 'png') return write(png(pixels, 600, 600), 'image/png');
          return write(jpeg(pixels, 600, 600), 'image/jpeg');
        }
      } else this.errorMessage('Nepovolený formát súboru (*.svg, .tiff, *.jpg, *.png, *.gif, *.bmp).', 'Chyba pri ukladaní obrazu');
    });
  }
  contentsMenuItemActionPerformed() { this.errorMessage('<br>Program vytvorila <i>Lucia Tokárová</i><br> v rámci predmetu <i>Výtvarná informatika</i>.<br>', 'O Programe', true); }
  aboutMenuItemActionPerformed() { this.errorMessage('Obmedzenia vkladaných parametrov:<br>' + limits + '<br>Parametre v panely Polygón možno generovať náhodne stlačením tlačidla <i>Náhodne</i>.<br>Tlačidlo <i>Vykreslenie</i> zobrazí vzor zodpovedajúci zadaným parametrom.', 'Popis ovládania', true); }
  randomButtonActionPerformed() { this.ensureGenerator(); this.patterngenerator.randomParametres(); }
  setAngleField(v) { this.element('angleField').value = v; }
  setBackgroundColorButton(...c) { this.setColor('backgroundColorButton', c); }
  setFillColorButton(...c) { this.setColor('fillColorButton', c); }
  setLineHeightField(v) { this.element('lineHeightField').value = v; }
  setPolysField(v) { this.element('polysField').value = v; }
  setRandFillColorField(v) { this.element('randFillColorField').value = v; }
  setRandPosField(v) { this.element('randPosField').value = v; }
  setRandSizeField(v) { this.element('randSizeField').value = v; }
  setRandStrokeColorField(v) { this.element('randStrokeColorField').value = v; }
  setSWeightField(v) { this.element('sWeightField').value = v; }
  setStrokeColorButton(...c) { this.setColor('strokeColorButton', c); }
  setWithFillCheckBox(v) { this.element('withFillCheckBox').checked = v; }
  setWithStrokeCheckBox(v) { this.element('withStrokeCheckBox').checked = v; }
  errorMessage(message, title, html = false) { this.messages.push({ message, title, html }); if (!this.element('messageDialog').open) this.nextMessage(); }
  nextMessage() {
    const dialog = this.element('messageDialog');
    if (dialog.open) return;
    const entry = this.messages.shift(); if (!entry) return;
    this.messageFocus ??= document.activeElement;
    this.element('messageTitle').textContent = entry.title;
    this.element('messageText')[entry.html ? 'innerHTML' : 'textContent'] = entry.message;
    dialog.showModal();
  }
}
if (typeof document !== 'undefined') new PatternGeneratorMainWindow();
