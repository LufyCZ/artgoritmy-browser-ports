import { compileFileGlob, isFileGlob } from '../../../../_runtime/swing-file-glob.mjs';
import { compareFileDetails, renderFileDetails } from '../../../../_runtime/swing-file-details.mjs';
import { swingFileList } from '../../../../_runtime/swing-file-list.mjs';

const windowsFileNames = /^Win/i.test(globalThis.navigator?.platform ?? '');
const rowsPerColumn = 6;
const images = name => /\.(jpg|png|gif|bmp)$/i.test(name);
const leaf = path => path.slice(path.lastIndexOf('/') + 1);
const parent = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const join = (folder, name) => folder ? folder + '/' + name : name;
const compare = (a,b) => a.localeCompare(b, undefined, { sensitivity: 'base' });
const visible = name => windowsFileNames || !name.startsWith('.');

function resolvePath(folder, draft) {
  const path = windowsFileNames ? draft.replaceAll('\\', '/') : draft;
  const parts = path.startsWith('/') ? [] : folder.split('/').filter(Boolean);
  for (const component of path.split('/')) {
    if (component === '..') parts.pop();
    else if (component && component !== '.') parts.push(component);
  }
  return parts.join('/');
}

export class ImageFiles {
  files = new Map();
  folders = new Set(['']);
  sources = new WeakMap();

  existing(paths, path) {
    if (paths.has(path)) return path;
    if (windowsFileNames) {
      const lower = path.toLowerCase();
      return [...paths.keys()].find(candidate => candidate.toLowerCase() === lower);
    }
  }

  folder(path) { return this.existing(this.folders, path); }
  file(path) { return this.existing(this.files, path); }

  stage(path, file, source) {
    for (let folder = parent(path); folder && !this.folders.has(folder); folder = parent(folder))
      this.folders.add(folder);
    this.files.set(this.file(path) ?? path, file);
    if (source) this.sources.set(file,source);
  }

  rename(path, destination) {
    const prefix = path + '/';
    for (const folder of [...this.folders]) {
      if (folder === path || folder.startsWith(prefix)) {
        this.folders.delete(folder);
        this.folders.add(destination + folder.slice(path.length));
      }
    }
    for (const [name, file] of [...this.files]) {
      if (name === path || name.startsWith(prefix)) {
        this.files.delete(name);
        this.files.set(destination + name.slice(path.length), file);
      }
    }
  }

  createFolder(folder) {
    const base = windowsFileNames ? 'New Folder' : 'NewFolder';
    let path = join(folder, base);
    for (let n = 1; this.folder(path) !== undefined || this.file(path) !== undefined; n++)
      path = join(folder, windowsFileNames ? `${base} (${n+1})` : `${base}.${n}`);
    this.folders.add(path);
    return path;
  }
}

export class ImageFileChooser {
  constructor(dialog, files, showMessage) {
    this.dialog = dialog;
    this.files = files;
    this.showMessage = showMessage;
    this.form = dialog.querySelector('form');
    this.name = this.form.querySelector('[data-filename]');
    this.format = this.form.querySelector('[data-format]');
    this.directory = this.form.querySelector('[data-directory]');
    this.up = this.form.querySelector('[data-parent]');
    this.approve = this.form.querySelector('[data-approve]');
    this.glob = new Option('', 'glob');
    this.fileList = this.form.querySelector('[data-files]');
    this.fileList.style.setProperty('--file-rows',rowsPerColumn);
    this.fontMeter = document.createElement('canvas').getContext('2d');
    this.columns = this.form.querySelector('.chooser-columns');
    this.views = this.form.querySelectorAll('[data-view]');
    this.list = swingFileList(this.fileList, {
      renderOption: (option,entry) => {
        if (this.view === 'details') renderFileDetails(option,entry);
        else option.textContent = entry.text;
      },
      onSelect: entry => {
        this.selection = entry;
        if (!entry.folder) this.name.value = entry.text;
      },
      onApprove: () => this.form.requestSubmit(this.approve),
      onParent: () => this.navigate(parent(this.current))
    });
    this.fileList.addEventListener('keydown', event => {
      if (event.key !== 'F2' || event.isComposing || event.shiftKey || event.ctrlKey ||
          event.altKey || event.metaKey || event.target !== this.fileList || !this.selection) return;
      event.preventDefault();
      this.editName(this.selection.path);
    });
    for (const button of this.views) button.onclick = () => {
      this.view = button.dataset.view;
      this.refresh(this.selection?.path);
    };
    for (const button of this.columns.children) button.onclick = () => {
      const column = button.dataset.sort;
      const direction = this.sort[0]?.column === column ? -this.sort[0].direction : 1;
      this.sort = [{column,direction}, ...this.sort.filter(key => key.column !== column)].slice(0,3);
      this.refresh(this.selection?.path);
    };
    this.name.oninput = () => { this.selection = null; this.list.clearSelection(); };
    this.format.onchange = () => this.refresh();
    this.directory.onchange = () => this.navigate(this.directory.value);
    this.up.onclick = () => this.navigate(parent(this.current));
    this.form.querySelector('[data-home]').onclick = () => this.navigate('');
    this.form.querySelector('[data-new-folder]').onclick = () => this.createFolder();
    this.form.onsubmit = event => {
      event.preventDefault();
      if (event.submitter?.value === 'cancel') this.finish(null);
      else this.submit();
    };
    this.dialog.oncancel = event => { event.preventDefault(); this.finish(null); };
    this.bindLocalPicker('[data-open-local]',window.showOpenFilePicker,async picker => {
      const [source] = await picker({id:'jcollage-open-image'});
      return {path:join(this.current,source.name),source};
    },'javax.imageio.IIOException: Cant read miniature image!');
    this.bindLocalPicker('[data-save-local]',window.showSaveFilePicker,async picker => {
      const draft = this.name.value.replace(/[\x00-\x20]+$/, '');
      const suggestedName = leaf(resolvePath('',draft)) || 'obrazek.png';
      const handle = await picker({id:'jcollage-image',suggestedName});
      return {path:join(this.current,handle.name),handle};
    },'Nelze uložit soubor!\n');
  }

  bindLocalPicker(selector,picker,choose,message) {
    const button = this.form.querySelector(selector);
    if (!button || typeof picker !== 'function') return;
    button.hidden = false;
    button.onclick = async () => {
      const request = this.resolve;
      button.disabled = true;
      try {
        const choice = await choose(picker.bind(window));
        if (request === this.resolve) this.finish(choice);
      } catch (error) {
        if (request !== this.resolve) return;
        if (error.name !== 'AbortError') await this.showMessage('CHYBA',message);
        this.name.focus();
      } finally { button.disabled = false; }
    };
  }

  refresh(selected) {
    this.directory.replaceChildren(...[...this.files.folders].sort(compare).map(path=>new Option(path || 'Domů',path)));
    this.directory.value = this.current;
    this.up.disabled = this.current === '';
    const folders = [...this.files.folders].filter(path=>path && parent(path) === this.current && visible(leaf(path)))
      .map(path=>({path,folder:true,directory:true,text:leaf(path),name:leaf(path),className:'chooser-directory'}));
    const matches = this.format.value === 'glob' ? this.matches : images;
    const files = [...this.files.files].filter(([path])=>parent(path) === this.current && visible(leaf(path)) && matches(leaf(path)))
      .map(([path,file])=>({path,directory:false,text:leaf(path),name:leaf(path),size:file.size,modified:file.lastModified}));
    const entries = [...folders,...files].sort((a,b)=>compareFileDetails(a,b,this.sort));
    this.columns.hidden = this.view !== 'details';
    this.fileList.classList.toggle('chooser-details',!this.columns.hidden);
    this.fileList.classList.toggle('chooser-list',this.columns.hidden);
    this.list.setRowsPerColumn(this.columns.hidden ? rowsPerColumn : 0);
    this.list.setTableNavigation(!this.columns.hidden);
    if (this.columns.hidden) {
      const {fontWeight,fontSize,fontFamily} = getComputedStyle(this.fileList);
      const width = entries.reduce((widest,entry) => {
        this.fontMeter.font = `${entry.folder ? 'bold' : fontWeight} ${fontSize} ${fontFamily}`;
        return Math.max(widest,this.fontMeter.measureText(entry.text).width);
      },0);
      this.fileList.style.setProperty('--file-column-width',`${Math.ceil(width)+22}px`);
    }
    for (const button of this.views) button.setAttribute('aria-pressed',String(button.dataset.view === this.view));
    for (const button of this.columns.children) {
      const direction = this.sort[0]?.column === button.dataset.sort ? this.sort[0].direction : 0;
      button.dataset.direction = direction;
      if (direction) button.setAttribute('aria-description',direction > 0 ? 'Vzestupně' : 'Sestupně');
      else button.removeAttribute('aria-description');
    }
    this.selection = entries.find(entry=>entry.path === selected);
    this.list.replace(entries, entries.indexOf(this.selection));
  }

  navigate(folder) {
    this.endRename?.();
    this.current = folder;
    this.refresh();
  }

  resetGlob() {
    this.glob.remove();
    this.format.value = 'images';
  }

  createFolder() {
    this.endRename?.();
    this.editName(this.files.createFolder(this.current), true);
  }

  editName(path, created = false) {
    const previousDraft = this.name.value;
    const directory = this.files.folders.has(path);
    if (created) this.name.value = leaf(path);
    this.refresh(path);
    const row = this.form.querySelector('[aria-selected=true]');
    const editor = document.createElement('input');
    editor.className = 'entry-name';
    editor.setAttribute('aria-label', directory ? 'Název složky' : 'Název souboru');
    editor.value = leaf(path);
    (row.querySelector('.file-name') ?? row).replaceChildren(editor);
    const close = async (rename, returnFocus = false) => {
      this.endRename = null;
      const name = editor.value.trim();
      let destination = path, conflict = false;
      if (rename && name && name !== '.' && name !== '..' && !name.includes('/') &&
          !(windowsFileNames && name.includes('\\')) && name !== leaf(path)) {
        const newPath = join(parent(path), name);
        const existing = this.files.folder(newPath) ?? this.files.file(newPath);
        if (existing === undefined || existing === path) {
          this.files.rename(path, newPath);
          destination = newPath;
        } else conflict = true;
      }
      this.name.value = directory ? previousDraft : leaf(destination);
      this.refresh(created ? undefined : destination);
      if (conflict) {
        await this.showMessage('Error Renaming File or Folder',
          `Cannot rename ${leaf(path)}: A file with the name you specified already exists. Specify a different file name.`);
      }
      if ((returnFocus || conflict) && this.dialog.open) this.fileList.focus();
    };
    this.endRename = () => close(true);
    editor.onblur = () => this.endRename?.();
    editor.onclick = editor.ondblclick = event => event.stopPropagation();
    editor.onkeydown = event => {
      event.stopPropagation();
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      close(event.key === 'Enter', true);
    };
    editor.focus();
    editor.select();
  }

  submit() {
    const draft = this.name.value.replace(/[\x00-\x20]+$/, '');
    if (this.selection?.folder) { this.navigate(this.selection.path); return; }
    if (!draft) { this.resetGlob(); this.refresh(); this.name.focus(); return; }
    const path = resolvePath(this.current, draft);
    const folder = this.files.folder(path);
    if (folder !== undefined) { this.navigate(folder); return; }
    const existing = this.files.file(path), containing = this.files.folder(parent(path));
    if (existing === undefined && containing !== undefined && isFileGlob(leaf(path), windowsFileNames)) {
      const match = compileFileGlob(leaf(path), windowsFileNames);
      if (match) {
        this.matches = match;
        this.glob.textContent = leaf(path);
        this.format.add(this.glob);
        this.format.value = 'glob';
        this.navigate(containing);
        return;
      }
    }
    const file = this.files.files.get(existing);
    this.finish({ path: existing ?? join(containing ?? parent(path), leaf(path)), file, source: this.files.sources.get(file),
      missingFolder: containing === undefined });
  }

  finish(choice) {
    this.endRename?.();
    this.cleanupUpload?.();
    this.cleanupUpload = null;
    const resolve = this.resolve;
    const onChoice = this.onChoice;
    this.resolve = this.onChoice = null;
    this.dialog.close();
    if (choice) onChoice?.(choice);
    resolve?.(choice);
  }

  show(name, upload, onChoice) {
    if (this.dialog.open) return Promise.resolve(null);
    this.onChoice = onChoice;
    this.current = '';
    this.view = 'list';
    this.sort = [];
    this.name.value = name;
    this.resetGlob();
    this.refresh();
    const home = upload?.parentElement;
    const folderPicker = this.form.querySelector('[webkitdirectory]');
    const receive = () => {
      const chosen = Array.from(upload.files);
      upload.value = '';
      for (const file of chosen) this.files.stage(join(this.current, file.name), file);
      if (chosen.length === 1) this.finish({file:chosen[0],path:join(this.current,chosen[0].name)});
      else { this.refresh(); this.name.focus(); }
    };
    if (upload) {
      upload.value = '';
      upload.addEventListener('change', receive);
      this.form.append(upload);
      this.cleanupUpload = () => {
        upload.removeEventListener('change', receive);
        home.append(upload);
      };
      this.form.querySelector('[value=browse]').onclick = () => upload.click();
      this.form.querySelector('[value=browse-folder]').onclick = () => folderPicker.click();
      folderPicker.onchange = () => {
        for (const file of folderPicker.files) this.files.stage(join(this.current,file.webkitRelativePath),file);
        folderPicker.value = '';
        this.refresh();
        this.name.focus();
      };
    }
    this.dialog.showModal();
    this.name.focus();
    if (name) this.name.select();
    return new Promise(resolve=>{ this.resolve = resolve; });
  }
}
