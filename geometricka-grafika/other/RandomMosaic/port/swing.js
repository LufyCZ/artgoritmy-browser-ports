// Minimal Swing-like helpers: Spinner (JSpinner/SpinnerNumberModel), TabbedPane, FileChooser, VFS, ImageIO, File.
export const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };

export { BufferedImage, toRGBA, int, scaledRGBA } from './pixels.js';
import { decodeImage } from './ImageIO.js';
import { writeMosaicPNG } from './PngWriter.js';
import { tabRuns } from './TabRuns.js';
import { SpinnerNumberFormat } from '../../../../_runtime/java8-spinner-format.mjs';
import { swingFileList } from '../../../../_runtime/swing-file-list.mjs';
import { compileFileGlob, isFileGlob } from '../../../../_runtime/swing-file-glob.mjs';
import { compareFileDetails, renderFileDetails } from '../../../../_runtime/swing-file-details.mjs';

// ---------------- Spinner ----------------
const spinnerFormat = new SpinnerNumberFormat(globalThis.navigator?.language);
export class Spinner {
	constructor(value, min, max, step) {
		this.value = value; this.min = min; this.max = max; this.step = step;
		this.listeners = [];
		this.format = n => spinnerFormat.format(n);
		const root = this.el = el('div', 'spinner');
		const inp = this.input = el('input', '', root); inp.type = 'text';
		const btns = el('div', 'spbtns', root);
		this.up = el('button', 'up', btns); this.down = el('button', 'down', btns);
		this.up.tabIndex = this.down.tabIndex = -1;
		this.up.setAttribute('aria-label', 'Increment'); this.down.setAttribute('aria-label', 'Decrement');
		const resetDraft = () => { inp.value = this.format(this.value); this.edited = false; };
		resetDraft();
		const commit = revert => {
			const v = spinnerFormat.parse(inp.value);
			const valid = v !== null && v >= this.min && v <= this.max;
			if (valid) {
				// A successful Swing commit clears the edit flag even when
				// the unchanged model leaves the literal text in place.
				this.setValue(v);
				this.edited = false;
			}
			if (revert) resetDraft();
			return valid;
		};
		// BasicSpinnerUI commits the editor before computing the step.
		const commitAndStep = dir => { if (commit(false)) this.stepBy(dir); };
		inp.addEventListener('input', () => { this.edited = true; });
		inp.addEventListener('blur', () => commit(true));
		inp.addEventListener('keydown', e => {
			// These Swing editor bindings are for unmodified keys. In particular,
			// Ctrl-Up belongs to the enclosing tab pane, not to the spinner.
			if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
			if (e.key === 'Enter') commit(false);
			else if (e.key === 'Escape' && this.edited) { resetDraft(); e.preventDefault(); }
			else if (e.key === 'ArrowUp') { commitAndStep(1); e.preventDefault(); }
			else if (e.key === 'ArrowDown') { commitAndStep(-1); e.preventDefault(); }
		});
		const hook = (btn, dir) => {
			let t1 = null, t2 = null;
			const stop = () => { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; };
			btn.addEventListener('mousedown', e => { e.preventDefault(); commitAndStep(dir); t1 = setTimeout(() => { t2 = setInterval(() => commitAndStep(dir), 30); }, 300); });
			window.addEventListener('mouseup', stop);
			btn.addEventListener('mouseleave', stop);
		};
		hook(this.up, 1); hook(this.down, -1);
	}
	getValue() { return this.value; }
	setValue(v) { // SpinnerNumberModel.setValue: no bounds check, fires only if changed
		if (v !== this.value) { this.value = v; this.input.value = this.format(v); this.edited = false; this.fire(); }
	}
	stepBy(dir) { // getNextValue / getPreviousValue return null when out of range
		const nv = (this.value + dir * this.step) | 0;
		if ((dir > 0 && nv > this.max) || (dir < 0 && nv < this.min)) return;
		this.setValue(nv);
	}
	addChangeListener(f) { this.listeners.push(f); }
	fire() { for (const f of this.listeners) f(); }
}

// ---------------- JTabbedPane ----------------
export class TabbedPane {
	constructor() {
		this.tabs = []; this.sel = -1; this.listeners = [];
		this.headers = []; this.rows = [];
		this.el = el('div', 'tabpane');
		this.bar = el('div', 'tabbar', this.el); this.bar.setAttribute('role', 'tablist');
		this.body = el('div', 'tabbody', this.el);
  this.fontMeter = document.createElement('canvas').getContext('2d');
  // Observe the fixed-size pane, since changing the number of rows changes
  // the header's own height during layout.
  new ResizeObserver(() => this.layoutHeaders()).observe(this.el);
  this.bar.addEventListener('keydown', e => {
   if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
   let next;
   if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') next = this.tabInRow(e.key === 'ArrowLeft' ? -1 : 1);
   else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    // Swing uses vertical arrows to move across tab runs, not to the
    // preceding/following tab. In a single row that could activate Delete.
    next = this.adjacentTabRow(e.key === 'ArrowUp' ? -1 : 1);
   } else return;
   e.preventDefault();
   if (next === this.sel) return;
   this.setSelectedIndex(next);
   queueMicrotask(() => this.focusHeader());
  });
  this.el.addEventListener('keydown', e => {
   if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey) return;
   if (e.key === 'Tab' && !e.ctrlKey) {
    const component = this.getSelectedComponent(), header = this.headers[this.sel];
    const last = component?.lastTabStop?.();
    if (!last) return;
    let target;
    if (e.target === header) target = e.shiftKey ? last : component.initialFocus;
    else if (e.target === (e.shiftKey ? component.initialFocus : last)) target = header;
    if (target) { e.preventDefault(); target.focus(); }
    return;
   }
   if (!e.ctrlKey || e.shiftKey) return;
   const fromHeader = this.bar.contains(e.target);
   if (e.key === 'ArrowUp') {
    e.preventDefault();
    this.focusHeader();
   } else if (e.key === 'ArrowDown' && fromHeader) {
    e.preventDefault();
    this.focusContent();
   } else if (e.key === 'PageUp' || e.key === 'PageDown') {
    e.preventDefault();
    const next = this.tabInRow(e.key === 'PageUp' ? -1 : 1);
    if (next === this.sel) return;
    this.setSelectedIndex(next);
    // Swing transfers focus when switching cards. Removing a focused DOM
    // element would skip blur and discard the old spinner's pending edit.
    if (!fromHeader) e.target.blur();
    queueMicrotask(() => fromHeader ? this.focusHeader() : this.focusContent());
   }
  });
		this.pending = false;
	}
 focusHeader() { this.headers[this.sel]?.focus(); }
 focusContent() { (this.getSelectedComponent()?.initialFocus || this.headers[this.sel])?.focus(); }
 tabInRow(direction) {
  const row = this.rows.find(tabs => tabs.some(tab => tab.index === this.sel));
  if (!row) return this.sel;
  const current = row.findIndex(tab => tab.index === this.sel);
  return row[(current + row.length + direction) % row.length].index;
 }
 adjacentTabRow(direction) {
  const row = this.rows.findIndex(tabs => tabs.some(tab => tab.index === this.sel));
  if (row < 0 || this.rows.length === 1) return this.sel;
  const current = this.rows[row].find(tab => tab.index === this.sel);
  const x = current.x + Math.floor(current.width / 2);
  const target = this.rows[(row + this.rows.length - direction) % this.rows.length];
  return target.find(tab => x >= tab.x && x < tab.x + tab.width)?.index ?? this.sel;
 }
 layoutHeaders(force = false) {
  const width = this.bar.clientWidth;
  if (!force && width === this.headerWidth) return;
  this.headerWidth = width;
  const focused = this.bar.contains(document.activeElement);
  const {fontWeight,fontSize,fontFamily} = getComputedStyle(this.bar);
  this.fontMeter.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  const widths = this.tabs.map(({title}) => Array.from(title.text).reduce((total,character) =>
    total + Math.round(this.fontMeter.measureText(character).width),21));
  this.rows = tabRuns(widths,Math.max(1,width - 8));
  this.bar.replaceChildren(...this.rows.map(tabs => {
   const row = el('div','tabrow');
   for (const {index,width} of tabs) {
    const header = this.headers[index];
    header.style.width = width + 'px';
    row.appendChild(header);
   }
   return row;
  }));
  if (focused) this.focusHeader();
 }
	addChangeListener(f) { this.listeners.push(f); }
	removeChangeListener(f) { this.listeners = this.listeners.filter(x => x !== f); }
	getTabCount() { return this.tabs.length; }
	getSelectedIndex() { return this.sel; }
	getComponentAt(i) { return this.tabs[i].comp; }
	getSelectedComponent() { return this.sel < 0 ? null : this.tabs[this.sel].comp; }
	_setSel(i) { if (i !== this.sel) { this.sel = i; this._sched(); this.listeners.slice().forEach(f => f()); } }
	setSelectedIndex(i) { this._setSel(i); }
	// title: {text, color}
	add(title, comp) {
		this.tabs.push({ title, comp });
		this._sched();
		if (this.sel < 0) this._setSel(0);
	}
	remove(i) {
		const selected = this.sel;
		this.tabs.splice(i, 1)[0]?.comp.dispose?.();
		const count = this.tabs.length;
		let ns = selected;
		if (count === 0) ns = -1;
		else if (i < selected) ns = selected - 1;
		else if (i === selected && selected >= count) ns = count - 1;
		this._sched();
		this._setSel(ns);
	}
	_sched() { if (!this.pending) { this.pending = true; queueMicrotask(() => { this.pending = false; this.render(); }); } }
	render() {
		this.headers = this.tabs.map((t, i) => {
			const b = el('button', 'tab' + (i === this.sel ? ' sel' : ''));
			b.textContent = t.title.text;
			if (t.title.color) b.style.color = t.title.color;
			b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === this.sel));
			b.tabIndex = i === this.sel ? 0 : -1;
			b.addEventListener('click', () => this.setSelectedIndex(i));
			return b;
		});
		this.layoutHeaders(true);
		const c = this.sel >= 0 && this.tabs[this.sel] ? this.tabs[this.sel].comp.el : null;
		if (this.body.firstChild !== c || this.body.childNodes.length > 1) {
			this.body.textContent = '';
			if (c) this.body.appendChild(c);
		}
	}
}

// ---------------- Virtual file system + File ----------------
const windowsFileNames = /^Win/i.test(globalThis.navigator?.platform ?? '');
const filePath = path => windowsFileNames ? path.replaceAll('\\', '/') : path;
const parentDirectory = path => path.slice(0, Math.max(0, path.lastIndexOf('/'))) || '.';
const childDirectory = (parent, name) => (parent === '.' ? '' : parent + '/') +
 (windowsFileNames ? name.toLowerCase() : name);
const fileNameOrder = (a,b) => {
 const first = a.toLowerCase(), second = b.toLowerCase();
 return first < second ? -1 : first > second ? 1 : a < b ? -1 : a > b ? 1 : 0;
};
export class File {
 constructor(dir, name) {
  const parts = filePath(dir + '/' + name).split('/'), path = [];
  for (const part of parts) {
   if (part === '..') path.pop(); else if (part !== '.' && part !== '') path.push(part);
  }
  this.name = path.pop() || ''; this.dir = path.join('/') || '.';
  if (windowsFileNames) this.dir = this.dir.toLowerCase();
 }
 getName() { return this.name; }
 getParent() { return this.dir; }
 getParentFile() { return this.dir; }
 key() { return this.dir + '/' + this.name; }
}
export const VFS = {
 manifest: null, uploads: new Map(), folders: new Map(), db: null, localRoots: new Map(), localDirs: new Map(),
 async init() {
  const response = await fetch('port/manifest.json');
  if (!response.ok) throw new Error('java.io.IOException: manifest.json');
  this.manifest = await response.json();
  this.db = await new Promise((resolve, reject) => {
   const request = indexedDB.open('RandomMosaic-files', 2);
   request.onupgradeneeded = event => {
    if (event.oldVersion === 0) request.result.createObjectStore('files');
    request.result.createObjectStore('folders');
   };
   request.onsuccess = () => resolve(request.result);
   request.onerror = () => reject(request.error);
  });
  await new Promise((resolve, reject) => {
   const tx = this.db.transaction(['files','folders']);
   for (const [store, entries] of [['files',this.uploads],['folders',this.folders]]) {
    const request = tx.objectStore(store).openCursor();
    request.onsuccess = () => { const c = request.result; if (c) { entries.set(c.key, c.value); c.continue(); } };
   }
   tx.oncomplete = resolve;
   tx.onabort = () => reject(tx.error ?? new Error('File storage transaction aborted.'));
  });
 },
 dirs() {
  const dirs = new Set(['.', 'img', 'uploads']);
  if (this.localDirs.size) dirs.add('local');
  for (const dir of this.localDirs.keys()) dirs.add(dir);
  const found = [...this.folders.keys(), ...Array.from(this.uploads.keys(),parentDirectory)];
  for (let dir of found) {
   while (!dirs.has(dir)) {
    dirs.add(dir);
    dir = parentDirectory(dir);
   }
  }
  return [...dirs].sort(fileNameOrder);
 },
 async createFolder(parent, name) {
  const path = childDirectory(parent,name);
  await new Promise((resolve,reject) => {
   const tx = this.db.transaction('folders','readwrite');
   tx.objectStore('folders').add(name,path);
   tx.oncomplete = resolve;
   tx.onabort = () => reject(tx.error ?? new Error('Folder storage transaction aborted.'));
  });
  this.folders.set(path,name);
 },
 list(dir) {
  const local = this.localDirs.get(dir);
  if (local) return [...local.files.keys()].sort(fileNameOrder);
  const names = dir === 'img' ? Object.keys(this.manifest.img) : [];
  for (const key of this.uploads.keys()) {
   const split = key.lastIndexOf('/');
   if (key.slice(0, split) === dir && !names.includes(key.slice(split + 1))) names.push(key.slice(split + 1));
  }
  return names.sort(fileNameOrder);
 },
 storedName(file) {
  const local = this.localDirs.get(file.dir);
  const exists = local ? local.files.has(file.name) : this.uploads.has(file.key()) ||
    (file.dir === 'img' && Object.hasOwn(this.manifest.img,file.name));
  if (exists) return file.name;
  if (!windowsFileNames) return undefined;
  const folded = file.name.toLowerCase();
  return this.list(file.dir).find(name => name.toLowerCase() === folded);
 },
 exists(file) { return this.storedName(file) !== undefined; },
 details(dir,name) {
  const local = this.localDirs.get(dir);
  if (local) return local.files.get(name);
  const upload = this.uploads.get(dir + '/' + name);
  if (upload) return {size:upload.size,modified:upload.lastModified};
  if (dir === 'img') return this.manifest.img[name];
 },
 async readBlob(file) {
  const name = this.storedName(file);
  if (name === undefined) throw new Error("java.io.IOException: Can't read input file!");
  const local = this.localDirs.get(file.dir);
  if (local) return await local.files.get(name).handle.getFile();
  const key = file.dir + '/' + name;
  if (this.uploads.has(key)) return this.uploads.get(key);
  const r = await fetch('app/img/' + encodeURIComponent(name));
  if (!r.ok) throw new Error("java.io.IOException: Can't read input file!");
  return await r.blob();
 },
 async write(file, blob) {
  if (this.localDirs.has(file.dir)) return;
  const name = windowsFileNames ? this.storedName(file) ?? file.name : file.name;
  const key = file.dir + '/' + name;
  const stored = blob instanceof globalThis.File ? blob : new globalThis.File([blob],name,{type:blob.type});
  await this.storeFiles([[key,stored]]);
 },
 async uploadFiles(files) {
  const entries = files.map(blob => {
   const file = new File('uploads', blob.webkitRelativePath || blob.name);
   const name = windowsFileNames ? this.storedName(file) ?? file.name : file.name;
   return [file.dir + '/' + name, blob];
  });
  await this.storeFiles(entries);
 },
 async storeFiles(entries) {
  await new Promise((resolve, reject) => {
   const tx = this.db.transaction('files', 'readwrite');
   const store = tx.objectStore('files');
   for (const [key, file] of entries) store.put(file, key);
   tx.oncomplete = resolve;
   tx.onabort = () => reject(tx.error ?? new Error('File storage transaction aborted.'));
  });
  for (const [key, file] of entries) this.uploads.set(key, file);
  ImageIO.invalidate();
 },
 async attachLocal(handle) {
  for (const [path, root] of this.localRoots) {
   if (await root.isSameEntry(handle)) {
    this.localRoots.set(path, handle);
    await this.refreshLocal();
    return path;
   }
  }
  const name = windowsFileNames ? handle.name.toLowerCase() : handle.name;
  const base = 'local/' + name;
  let path = base;
  for (let suffix = 2; this.localRoots.has(path); suffix++) path = base + ' (' + suffix + ')';
  const folders = await this.scanLocal(handle, path);
  this.localRoots.set(path, handle);
  for (const [dir, folder] of folders) this.localDirs.set(dir, folder);
  ImageIO.invalidate();
  return path;
 },
 async scanLocal(root, path) {
  const folders = new Map();
  const pending = [[root,path,root.name]];
  while (pending.length) {
   const [handle,dir,location] = pending.pop();
   const files = new Map();
   for await (const [name, entry] of handle.entries()) {
    if (entry.kind === 'directory') {
     pending.push([entry, childDirectory(dir,name), location + '/' + name]);
    }
    else {
     try {
      const {size,lastModified} = await entry.getFile();
      files.set(name,{handle:entry,size,modified:lastModified});
     } catch (error) {
      if (error.name !== 'NotFoundError') throw error;
     }
    }
   }
   folders.set(dir,{handle,files,location});
  }
  return folders;
 },
 async refreshLocal() {
  if (!this.localRoots.size) return;
  const folders = new Map();
  for (const [path, handle] of this.localRoots) {
   try {
    for (const [dir, folder] of await this.scanLocal(handle, path)) folders.set(dir, folder);
   } catch (error) {
    if (error.name !== 'NotFoundError' && error.name !== 'NotAllowedError') throw error;
    this.localRoots.delete(path);
   }
  }
  this.localDirs = folders;
  ImageIO.invalidate();
 }
};

// ---------------- ImageIO ----------------
const decoded = new Map(); // key -> BufferedImage | null (undecodable) ; absent => not a file
export const ImageIO = {
	invalidate() { decoded.clear(); },
	// browser decode is asynchronous: call prepare(file) first, then the synchronous read(file) like the original
	async prepare(file) {
		const k = file.key();
		if (decoded.has(k) || !VFS.exists(file)) return;
		try {
			const blob = await VFS.readBlob(file);
			const bi = await decodeImage(blob);
			decoded.set(k, bi);
		} catch (e) { decoded.set(k, { error: e }); }
	},
	read(file) { // throws IOException if no such file, null if not a readable image
		if (!VFS.exists(file)) throw new Error('IOException: Can\'t read input file!');
		const value = decoded.get(file.key());
		if (value?.error) throw value.error;
		return value ?? null;
	},
	toPNGBlob(bi) {
		return writeMosaicPNG(bi);
	}
};
// ---------------- JFileChooser ----------------
export function download(blob, name) {
	const a = document.createElement('a');
	// A MIME-specific download can make Chromium append a suffix.
	const payload = name.lastIndexOf('.') > 0 ? blob : blob.slice(0, blob.size, 'application/octet-stream');
	a.href = URL.createObjectURL(payload); a.download = name;
	document.body.appendChild(a); a.click(); a.remove();
	setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export class FileChooser {
	constructor(path) { this.dir = VFS.dirs().includes(path) ? path : '.'; this.filters = []; this.selected = null; }
	addChoosableFileFilter(f) { this.filters.push(f); }
	async showOpenDialog() { await VFS.refreshLocal(); return this._show(false); }
	async showSaveDialog() { this.outputFolder = null; await VFS.refreshLocal(); return this._show(true); }
	getSelectedFile() { return this.selected; }
	async writeOutput(file, blob, finished = true) {
		const name = file.getName();
		if (!name || name.includes('\0')) return false;
		if (this.outputFolder) {
			const destination = this.outputFolder.get(file.dir)?.handle;
			if (!destination) return false;
			let handle;
			try {
				handle = await destination.getFileHandle(name, {create:true});
			} catch (error) {
				if (error instanceof DOMException || error instanceof TypeError) return false;
				throw error;
			}
			try {
				await blob.stream().pipeTo(await handle.createWritable());
			} catch (error) {
				if (error instanceof DOMException) return false;
				throw error;
			}
		} else if (!VFS.dirs().includes(file.dir)) {
			return false;
		}
		try {
			await VFS.write(file, blob);
		} catch (error) {
			if (!(error instanceof DOMException)) throw error;
			// A completed disk write does not depend on retaining a browser copy.
			return Boolean(this.outputFolder);
		}
		if (finished && !this.outputFolder) download(blob, name);
		return true;
	}
	_show(save) {
		return new Promise(resolve => {
			const unlock = blockWindow();
			const ov = el('div', 'overlay', document.body);
			const dlg = el('div', 'dialog', ov);
			dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); trapFocus(dlg);
			el('div', 'dtitle', dlg).textContent = save ? 'Save' : 'Open';
			dlg.setAttribute('aria-label', save ? 'Save' : 'Open');
			const r1 = el('div', 'drow', dlg);
			const lookIn = el('label', '', r1); lookIn.textContent = 'Look In:'; lookIn.htmlFor = 'mosaic-chooser-directory';
			const dirSel = el('select', '', r1);
			dirSel.id = lookIn.htmlFor;
			const directories = () => this.outputFolder ? [...this.outputFolder.keys()].sort(fileNameOrder) : VFS.dirs();
			const updateDirectories = directory => {
				const paths = directories();
				dirSel.replaceChildren(...paths.map(dir => new Option(this.outputFolder?.get(dir)?.location ?? dir, dir)));
				dirSel.value = paths.includes(directory) ? directory : '.';
			};
			updateDirectories(this.dir);
			const up = el('button', 'upl', r1); up.textContent = 'Upload from computer...';
			const uploadFolder = el('button', 'upl', r1); uploadFolder.textContent = 'Upload folder...';
			const fi = el('input', '', r1); fi.type = 'file'; fi.multiple = true; fi.style.display = 'none';
			uploadFolder.hidden = !('webkitdirectory' in fi);
			const modes = el('div', 'dviews', dlg);
			const newFolder = el('button', '', modes);
			newFolder.textContent = 'New Folder';
			newFolder.title = 'Create New Folder';
			newFolder.tabIndex = -1;
			const views = ['List','Details'].map(name => {
				const button = el('button', '', modes);
				button.textContent = name;
				button.tabIndex = -1;
				return button;
			});
			const list = el('div', 'dlist', dlg);
			list.id = 'mosaic-chooser-files';
			list.dataset.view = 'list';
			list.setAttribute('aria-label', 'Files');
			const headers = el('div', 'dcolumns', dlg);
			const columns = ['Name','Size','Modified'].map(name => {
				const button = el('button', '', headers);
				button.textContent = name;
				button.tabIndex = -1;
				button.setAttribute('aria-label', name);
				return button;
			});
			const details = el('div', 'dlist ddetails', dlg);
			details.id = 'mosaic-chooser-details';
			details.dataset.view = 'details';
			details.setAttribute('aria-label', 'Files');
			const rowsPerColumn = 6;
			list.style.setProperty('--file-rows', rowsPerColumn);
			const fontMeter = document.createElement('canvas').getContext('2d');
			const r3 = el('div', 'drow', dlg);
			const fileName = el('label', '', r3); fileName.textContent = 'File Name:'; fileName.htmlFor = 'mosaic-chooser-name';
			const nameIn = el('input', 'dname', r3); nameIn.type = 'text';
			nameIn.id = fileName.htmlFor;
			const r4 = el('div', 'drow', dlg);
			const fileType = el('label', '', r4); fileType.textContent = 'Files of Type:'; fileType.htmlFor = 'mosaic-chooser-type';
			const typeSel = el('select', '', r4);
			typeSel.id = fileType.htmlFor;
			const all = { description: 'All Files', accept: () => true };
			const filters = [all, ...this.filters];
			filters.forEach((f, i) => { const o = el('option', '', typeSel); o.value = i; o.textContent = f.description; });
			const globOption = el('option');
			globOption.value = 'glob';
			let glob = null, previousFilter = null;
			const resetGlob = () => {
				if (previousFilter === null) return;
				if (typeSel.value === 'glob') {
					typeSel.value = previousFilter;
					globOption.remove();
					refresh();
				}
				previousFilter = null;
			};
			let openFolder;
			if (!save && typeof window.showDirectoryPicker === 'function') {
				openFolder = el('button', '', el('div', 'drow', dlg));
				openFolder.textContent = 'Open local folder...';
			}
			if (save && typeof window.showDirectoryPicker === 'function') {
				const row = el('div', 'drow', dlg);
				const status = el('output', '', row);
				status.setAttribute('aria-label', 'Save destination');
				status.textContent = 'Downloads';
				const choose = el('button', '', row);
				choose.textContent = 'Choose save folder...';
				const reset = el('button', '', row);
				reset.textContent = 'Use downloads';
				reset.hidden = true;
				choose.onclick = async () => {
					const base = dirSel.value;
					choose.disabled = ok.disabled = reset.disabled = true;
					up.disabled = uploadFolder.disabled = true;
					try {
						const startIn = (this.outputFolder ?? VFS.localDirs).get(base)?.handle;
						const directory = await window.showDirectoryPicker({
							id:'randommosaic-output', mode:'readwrite', ...(startIn ? {startIn} : {})
						});
						if (!ov.isConnected) return;
						const folders = await VFS.scanLocal(directory, base);
						if (!ov.isConnected) return;
						resetGlob();
						this.outputFolder = folders;
						status.textContent = directory.name;
						reset.hidden = false;
						updateDirectories(base);
						refresh();
						nameIn.focus();
					} catch (error) {
						if (ov.isConnected && error.name !== 'AbortError') showException(error);
					} finally {
						choose.disabled = ok.disabled = reset.disabled = false;
						up.disabled = uploadFolder.disabled = Boolean(this.outputFolder);
					}
				};
				reset.onclick = () => {
					const current = dirSel.value;
					resetGlob();
					this.outputFolder = null;
					status.textContent = 'Downloads';
					reset.hidden = true;
					up.disabled = uploadFolder.disabled = false;
					updateDirectories(VFS.dirs().includes(current) ? current : this.dir);
					refresh();
					nameIn.focus();
				};
			}
			const r5 = el('div', 'dbtns', dlg);
			const ok = el('button', '', r5); ok.textContent = save ? 'Save' : 'Open';
			const cancel = el('button', '', r5); cancel.textContent = 'Cancel';
			let view = 'list', selection = null, sortKeys = [], editingFolder = null, folderWrite;
			const activeList = () => view === 'details' ? details : list;
			const navigate = (dir, focus = activeList()) => {
				dirSel.value = dir;
				refresh();
				focus.focus();
			};
			const listActions = {
				onSelect: entry => {
					selection = entry;
					if (!entry.folder) nameIn.value = entry.text;
				},
				onApprove: () => { if (!ok.disabled) ok.click(); },
				onParent: () => {
					const parent = parentDirectory(dirSel.value);
					if (parent !== dirSel.value && directories().includes(parent)) navigate(parent);
				}
			};
			const lists = swingFileList(list, {...listActions,rowsPerColumn});
			const detailList = swingFileList(details, {...listActions,renderOption:renderFileDetails,tableNavigation:true});
			const refresh = (keepSelection = false) => {
				editingFolder?.commit?.();
				const filter = filters[typeSel.value];
				const accepts = filter ? name => filter.accept({ isDirectory: () => false, getName: () => name }) : glob;
				newFolder.disabled = Boolean(editingFolder || !this.outputFolder &&
					(VFS.localDirs.has(dirSel.value) || dirSel.value === 'local'));
				const items = directories().filter(dir => dir !== dirSel.value && parentDirectory(dir) === dirSel.value).map(folder => {
					const name = this.outputFolder?.get(folder)?.handle.name ?? VFS.folders.get(folder) ?? folder.slice(folder.lastIndexOf('/') + 1);
					return {folder,name,text:name+'/',directory:true,className:'ditem'};
				});
				if (editingFolder?.parent === dirSel.value) {
					items.push(editingFolder.entry);
					items.sort((a,b) => fileNameOrder(a.name,b.name));
				}
				const local = this.outputFolder?.get(dirSel.value)?.files;
				const names = local ? [...local.keys()].sort(fileNameOrder) : VFS.list(dirSel.value);
				for (const name of names)
					if (accepts(name)) items.push({name,text:name,className:'ditem',...(local ? local.get(name) : VFS.details(dirSel.value,name))});
				if (sortKeys.length) items.sort((a,b) => compareFileDetails(a,b,sortKeys));
				const selected = keepSelection && selection ? items.findIndex(entry => entry.text === selection.text) : -1;
				selection = items[selected] ?? null;
				const showDetails = view === 'details';
				list.hidden = showDetails;
				headers.hidden = details.hidden = !showDetails;
				for (const button of views)
					button.setAttribute('aria-pressed',String(button.textContent.toLowerCase() === view));
				const primary = sortKeys[0];
				for (const button of columns) {
					const direction = button.textContent.toLowerCase() === primary?.column ? primary.direction : 0;
					button.dataset.direction = direction;
					if (direction) button.setAttribute('aria-description',direction > 0 ? 'Ascending' : 'Descending');
					else button.removeAttribute('aria-description');
				}
				if (showDetails) detailList.replace(items,selected);
				else {
					const {fontSize, fontWeight, fontFamily} = getComputedStyle(list);
					fontMeter.font = `${fontWeight} ${fontSize} ${fontFamily}`;
					const longest = items.reduce((width, entry) => Math.max(width, fontMeter.measureText(entry.text).width), 0);
					list.style.setProperty('--file-column-width', `${Math.ceil(longest) + 22}px`);
					if (!keepSelection) list.scrollLeft = 0;
					lists.replace(items,selected);
				}
			};
			newFolder.onclick = () => {
				const parent = dirSel.value, workspace = this.outputFolder;
				const local = workspace?.get(parent);
				const pathFor = name => childDirectory(parent,name);
				const exists = name => directories().includes(pathFor(name)) ||
					(local ? [...local.files.keys()].some(file => pathFor(file) === pathFor(name)) :
						VFS.exists(new File(parent,name)));
				const nextName = occupied => {
					const base = windowsFileNames ? 'New Folder' : 'NewFolder';
					let name = base;
					for (let suffix = 1; occupied(name); suffix++)
						name = windowsFileNames ? base + ' (' + (suffix + 1) + ')' : base + '.' + suffix;
					return name;
				};
				const initial = nextName(exists);
				const folder = pathFor(initial);
				const entry = {folder,name:initial,text:initial+'/',directory:true,className:'ditem'};
				editingFolder = {parent,entry};
				selection = entry;
				refresh(true);
				const row = activeList().querySelector('[aria-selected=true]');
				row.classList.add('folder-editing');
				const editor = el('input', 'folder-name-editor');
				editor.type = 'text';
				editor.value = initial;
				editor.setAttribute('aria-label','Folder name');
				(row.querySelector('.file-name') ?? row).replaceChildren(editor);
				let finished = false;
				const finish = async (draft, focusList) => {
					if (finished) return;
					finished = true;
					const name = draft?.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
					const valid = name && name !== '.' && name !== '..' && name !== initial &&
						!name.includes('/') && !(windowsFileNames && /[\\<>:"|?*]/.test(name));
					ok.disabled = true;
					try {
						let occupied = exists;
						if (local) {
							const paths = new Set();
							for await (const name of local.handle.keys()) paths.add(pathFor(name));
							occupied = name => paths.has(pathFor(name));
						}
						const conflict = valid && occupied(name);
						let finalName = initial;
						if (valid && !conflict) finalName = name;
						else if (occupied(initial)) finalName = nextName(occupied);
						if (local) {
							const handle = await local.handle.getDirectoryHandle(finalName,{create:true});
							workspace.set(pathFor(finalName),{handle,files:new Map(),location:local.location + '/' + handle.name});
						} else await VFS.createFolder(parent,finalName);
						editingFolder = null;
						if (!ov.isConnected) return;
						const current = dirSel.value;
						const sameFolder = workspace === this.outputFolder && current === parent;
						if (sameFolder) selection = {text:finalName+'/'};
						updateDirectories(current);
						refresh(true);
						if (focusList && sameFolder) activeList().focus();
						if (conflict) showException(new Error(
							'Cannot rename ' + initial + ': A file with the name you specified already exists. Specify a different file name.'
						),'Error Renaming File or Folder',activeList());
					} catch (error) {
						editingFolder = null;
						if (ov.isConnected) { refresh(); showException(error); }
					} finally {
						ok.disabled = false;
					}
				};
				const commit = (draft = editor.value, focusList = false) => {
					if (finished) return;
					folderWrite = finish(draft,focusList).finally(() => { folderWrite = undefined; });
				};
				editingFolder.commit = commit;
				editor.onblur = () => queueMicrotask(() => commit());
				editor.onclick = editor.ondblclick = event => event.stopPropagation();
				editor.onkeydown = event => {
					event.stopPropagation();
					if (event.isComposing || !['Enter','Escape'].includes(event.key)) return;
					event.preventDefault();
					commit(event.key === 'Enter' ? editor.value : null,true);
				};
				editor.focus();
				editor.select();
			};
			for (const button of [...views,...columns]) button.addEventListener('mousedown',event => event.preventDefault());
			for (const button of views) button.onclick = () => {
				const focused = document.activeElement === activeList();
				view = button.textContent.toLowerCase();
				refresh(true);
				if (focused) activeList().focus();
			};
			for (const button of columns) button.onclick = () => {
				const column = button.textContent.toLowerCase();
				const direction = sortKeys[0]?.column === column ? -sortKeys[0].direction : 1;
				sortKeys = [{column,direction},...sortKeys.filter(key => key.column !== column)].slice(0,3);
				refresh(true);
			};
			dirSel.addEventListener('change', () => refresh()); typeSel.addEventListener('change', () => refresh());
			up.addEventListener('click', () => { fi.webkitdirectory = false; fi.click(); });
			uploadFolder.addEventListener('click', () => { fi.webkitdirectory = true; fi.click(); });
			fi.addEventListener('cancel', () => { fi.webkitdirectory = false; });
			fi.addEventListener('change', async () => {
				const files = [...fi.files];
				fi.value = '';
				fi.webkitdirectory = false;
				if (!files.length) return;
				try {
				 ok.disabled = up.disabled = uploadFolder.disabled = true;
				 await VFS.uploadFiles(files);
				 const [root] = (files[0].webkitRelativePath ?? '').split('/');
				 const directory = root ? 'uploads/' + (windowsFileNames ? root.toLowerCase() : root) : 'uploads';
				 updateDirectories(directory); refresh();
				 if (!root && files.length === 1) nameIn.value = files[0].name;
				} catch (e) { showException(e); } finally { ok.disabled = up.disabled = uploadFolder.disabled = false; }
			});
			let closing = false;
			const done = async value => {
				if (closing) return;
				closing = true;
				editingFolder?.commit?.();
				if (folderWrite) await folderWrite;
				ov.remove();
				unlock();
				resolve(value);
			};
			if (openFolder) openFolder.onclick = async () => {
				ok.disabled = openFolder.disabled = up.disabled = uploadFolder.disabled = true;
				try {
					const handle = await window.showDirectoryPicker({id:'randommosaic-input', mode:'read'});
					if (!ov.isConnected) return;
					const directory = await VFS.attachLocal(handle);
					if (!ov.isConnected) return;
					updateDirectories(directory);
					refresh();
				} catch (error) {
					if (ov.isConnected && error.name !== 'AbortError') showException(error);
				} finally {
					ok.disabled = openFolder.disabled = up.disabled = uploadFolder.disabled = false;
					if (ov.isConnected) nameIn.focus();
				}
			};
			cancel.addEventListener('click', () => done(null));
			ok.addEventListener('click', () => {
				// Swing removes trailing code units through U+0020 and preserves the leading draft.
				const draft = nameIn.value.replace(/[\x00-\x20]+$/, '');
				const n = filePath(draft);
				if (selection?.folder) { navigate(selection.folder); return; }
				if (!n) { resetGlob(); nameIn.focus(); return; }
				const file = new File(dirSel.value, n);
				const outputFiles = this.outputFolder?.get(file.dir)?.files;
				let stored = this.outputFolder ? undefined : VFS.storedName(file);
				if (outputFiles?.has(file.name)) stored = file.name;
				else if (windowsFileNames && outputFiles) {
					const folded = file.name.toLowerCase();
					stored = [...outputFiles.keys()].find(name => name.toLowerCase() === folded);
				}
				if (isFileGlob(n, windowsFileNames) && stored === undefined) {
					const match = compileFileGlob(file.getName(), windowsFileNames);
					if (directories().includes(file.getParent())) dirSel.value = file.getParent();
					if (match) {
						if (typeSel.value !== 'glob') previousFilter = typeSel.value;
						glob = match;
						globOption.textContent = file.getName();
						typeSel.appendChild(globOption);
						typeSel.value = 'glob';
						refresh();
						return;
					}
				}
				resetGlob();
				const path = file.dir === '.' ? file.name || '.' : file.key();
				const directory = windowsFileNames ? path.toLowerCase() : path;
				if (directories().includes(directory)) { navigate(directory, nameIn); return; }
				this.selected = stored === undefined || stored === file.name ? file : new File(file.dir, stored);
				this.dir = dirSel.value;
				done(this.selected);
			});
			nameIn.addEventListener('input', () => { selection = null; });
			nameIn.addEventListener('keydown', e => {
				if (e.key !== 'Enter' || e.isComposing) return;
				e.preventDefault();
				ok.click();
			});
			refresh(); nameIn.focus();
			dlg.addEventListener('keydown', e => { if (e.key === 'Escape') done(null); });
		});
	}
}

export function showException(exception, title = 'Exception', restoreFocus) {
 let message = String(exception?.message ?? exception);
 if (exception instanceof TypeError) message = 'java.lang.NullPointerException';
 if (exception instanceof RangeError) message = 'java.lang.OutOfMemoryError: Java heap space';
 const unlock = blockWindow();
 const ov = el('div', 'overlay', document.body), dlg = el('div', 'dialog', ov);
 dlg.setAttribute('role', 'alertdialog'); dlg.setAttribute('aria-modal', 'true'); trapFocus(dlg);
 dlg.setAttribute('aria-label',title);
 el('div', 'dtitle', dlg).textContent = title;
 el('div', 'exception', dlg).textContent = message;
 const row = el('div', 'dbtns', dlg), ok = el('button', '', row); ok.textContent = 'OK';
 const close = () => { ov.remove(); unlock(); restoreFocus?.focus(); };
 ok.addEventListener('click', close); ok.focus();
 dlg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

let windowBlocks = 0;
let focusBeforeBlock;
export function blockWindow() {
 const root = document.getElementById('window');
 if (!windowBlocks) focusBeforeBlock = root.contains(document.activeElement) ? document.activeElement : null;
 windowBlocks++; root.inert = true;
 let active = true;
 return () => {
  if (!active) return;
  active = false;
  root.inert = --windowBlocks > 0;
  if (!windowBlocks) {
   const previous = focusBeforeBlock;
   focusBeforeBlock = null;
   if (root.contains(previous) && document.activeElement === document.body) previous.focus({preventScroll:true});
  }
 };
}
function trapFocus(dialog) {
 dialog.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const controls = [...dialog.querySelectorAll('button:not(:disabled), input:not([type=file]), select, [role=listbox]')];
  const first = controls[0], last = controls.at(-1);
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
 });
}
export async function withWindowBlocked(action) {
 const unlock = blockWindow();
 try { return await action(); } finally { unlock(); }
}
