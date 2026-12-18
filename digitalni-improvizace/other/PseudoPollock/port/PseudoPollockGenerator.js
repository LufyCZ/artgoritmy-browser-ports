import { Random, Color, JavaException, parseIntJava, idiv, iadd, isub, imul } from './Java.js';
import { BCurveGenerator } from './BCurveGenerator.js';
import { BCurveList } from './BCurveList.js';
import { Canvas } from './Canvas.js';
import { NavigationPanel } from './NavigationPanel.js';
import { Widget, Combo, Dimension, Dialog, DefaultBoundedRangeModel, chooseColor, showException, message } from './Swing.js';
import { PPGreader } from './PPGreader.js';
import { PPGprinter } from './PPGprinter.js';
import { SVGprinter } from './SVGprinter.js';
import { PPGFileFilter } from './PPGFileFilter.js';
import { SVGFileFilter } from './SVGFileFilter.js';
import { MenuNavigation } from '../../../../_runtime/swing-menu.mjs';
import { compileFileGlob, isFileGlob } from '../../../../_runtime/swing-file-glob.mjs';
import { swingFileList } from '../../../../_runtime/swing-file-list.mjs';
import { compareFileDetails, renderFileDetails } from '../../../../_runtime/swing-file-details.mjs';
const projectText = buffer => new TextDecoder('utf-8', {ignoreBOM:true}).decode(buffer);
const windowsFileNames = /^Win/i.test(globalThis.navigator?.platform ?? '');
const filePath = name => windowsFileNames ? name.replaceAll('\\', '/') : name;
const basename = path => path.slice(path.lastIndexOf('/') + 1);
const dirname = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const projectFilters = {svg: new SVGFileFilter(), ppg: new PPGFileFilter()};
const savedProject = entry => typeof entry === 'string' ? {text:entry} : entry;

function chooserFilter(select, refresh) {
  const option = new Option('', 'glob');
  let match, previous;
  select.addEventListener('change', refresh);
  return {
    apply(draft, prepareFolder) {
      if (!isFileGlob(draft, windowsFileNames)) return false;
      const path = filePath(draft);
      const pattern = basename(path);
      const compiled = compileFileGlob(pattern, windowsFileNames);
      if (!compiled) return false;
      if (select.value !== 'glob') previous = select.value;
      const reachable = !path.includes('/') || prepareFolder();
      match = name => reachable && compiled(basename(name));
      option.textContent = pattern;
      select.add(option);
      select.value = 'glob';
      refresh();
      return true;
    },
    reset() {
      if (previous === undefined) return;
      if (select.value === 'glob') {
        select.value = previous;
        option.remove();
        refresh();
      }
      previous = undefined;
    },
    accepts(name) {
      if (select.value === 'glob') return match(name);
      return projectFilters[select.value]?.accept(basename(name)) ?? true;
    }
  };
}

function projectFileList(element, input, approve, navigate) {
  const rowsPerColumn = 6;
  element.style.setProperty('--file-rows', rowsPerColumn);
  const context = document.createElement('canvas').getContext('2d');
  const views = document.createElement('div'), columns = document.createElement('div');
  const folder = document.createElement('p');
  folder.className = 'project-folder';
  folder.hidden = true;
  const browse = document.createElement('button');
  browse.type = 'button';
  browse.tabIndex = -1;
  views.className = 'project-views';
  columns.className = 'project-columns';
  element.before(folder,views,columns);
  let view = 'list', entries = [], sort = [], selected;
  const list = swingFileList(element, {
    rowsPerColumn,
    retainTypeAheadOnNavigation: true,
    renderOption: (option,entry) => {
      if (view === 'details') renderFileDetails(option,entry);
      else option.textContent = entry.text;
    },
    onSelect: entry => {
      selected = entry;
      input.value = entry.name;
    },
    onApprove: entry => {
      if (!entry) return;
      input.value = entry.text;
      if (entry.directory) navigate(entry.path);
      else approve();
    },
  });
  const render = (keepSelection = false) => {
    const details = view === 'details';
    const files = entries.slice().sort((a,b) => compareFileDetails(a,b,sort));
    const index = keepSelection ? files.indexOf(selected) : -1;
    element.dataset.view = view;
    columns.hidden = !details;
    list.setRowsPerColumn(details ? 0 : rowsPerColumn);
    list.setTableNavigation(details);
    if (!details) {
      const {fontWeight, fontSize, fontFamily} = getComputedStyle(element);
      context.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const longest = files.reduce((width, file) => Math.max(width, context.measureText(file.name).width), 0);
      element.style.setProperty('--file-column-width', `${Math.ceil(longest) + 22}px`);
    }
    for (const button of views.querySelectorAll('[data-view]')) button.setAttribute('aria-pressed',String(button.dataset.view === view));
    for (const button of columns.children) {
      const direction = sort[0]?.column === button.dataset.sort ? sort[0].direction : 0;
      button.dataset.direction = direction;
      if (direction) button.setAttribute('aria-description',direction > 0 ? 'Ascending' : 'Descending');
      else button.removeAttribute('aria-description');
    }
    if (index < 0) {
      selected = undefined;
      element.scrollLeft = element.scrollTop = 0;
    }
    list.replace(files,index);
  };
  for (const next of ['List','Details']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.textContent = next;
    button.dataset.view = next.toLowerCase();
    button.onclick = () => {
      if (view === button.dataset.view) return;
      view = button.dataset.view;
      render();
    };
    views.append(button);
  }
  views.append(browse);
  for (const heading of ['Name','Size','Modified']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.textContent = heading;
    const column = button.dataset.sort = heading.toLowerCase();
    button.onclick = () => {
      const direction = sort[0]?.column === column ? -sort[0].direction : 1;
      sort = [{column,direction},...sort.filter(key => key.column !== column)];
      render(true);
    };
    columns.append(button);
  }
  return {
    selectedFile: () => input.value === selected?.name ? selected : undefined,
    replace(files, location) {
      folder.hidden = !location.path;
      folder.textContent = location.path ? 'Folder: ' + location.path : '';
      browse.hidden = location.browsing && !location.path;
      browse.textContent = location.browsing ? 'Up one level' : 'Browse folders';
      browse.onclick = () => navigate(location.browsing ? dirname(location.path) : location.path);
      entries = files;
      render();
    }
  };
}

export class PseudoPollockGenerator {
  constructor() {
    this.maxValue = 2000; this.minValue = -2000; this.bcl = new BCurveList();
    this.confirmingSave = false;
    this.initComponents();
  }
  initComponents() {
    for (const el of document.querySelectorAll('[data-widget]')) this[el.id] = new Widget(el, showException);
    this.canvas = new Canvas(document.getElementById('canvas')); this.canvas.onError = showException;
    this.canvas.setbcList(this.bcl);
    this.navigationPanel = new NavigationPanel(document.getElementById('navigationPanel'));
    for (const id of ['canvasSizeDialog','newDialog','preferencesDialog','aboutDialog']) this[id] = new Dialog(document.getElementById(id));
    this.desk0 = { getSize: () => new Dimension(654,424) };
    this.canvasColorPanel.setBackground(Color.WHITE); this.newColorPanel.setBackground(Color.WHITE);
    this.strokeColorPanel.setBackground(new Color(0,0,0));
    this.sizeComboBox = new Combo(document.getElementById('sizeComboBox'),
      () => this.sizeComboBoxItemStateChanged(), action => this.afterProjectRead(action));
    for (const el of document.querySelectorAll('[data-widget]')) {
      const widget = this[el.id];
      const state = el.id+'StateChanged', item = el.id+'ItemStateChanged', action = el.id+'ActionPerformed', mouse = el.id+'MouseClicked';
      if (this[state]) widget.onChange = () => this[state]();
      if (this[item]) widget.onItem = () => this[item]();
      if (this[action]) el.addEventListener('click', () => this.run(action));
      if (this[mouse]) el.addEventListener('click', () => this.run(mouse));
    }
    const menuBar = document.querySelector('#application nav');
    const mainActive = () => !document.activeElement?.closest('dialog[open]');
    const menuNavigation = new MenuNavigation(menuBar,{
      isActive:mainActive, pressToOpen:true, modalSelector:'dialog:modal'
    });
    menuBar.addEventListener('click', evt => {
      const item = evt.target.closest('[data-action]');
      if (item) this.run(item.dataset.action);
    });
    this.navigationPanel0ComponentAdded(); this.canvas.repaint();
    this.bundleReady = this.initFiles();
    document.addEventListener('keydown', evt => {
      if (evt.defaultPrevented || !mainActive() || document.querySelector('dialog:modal')) return;
      const key = evt.key.toLowerCase();
      const ctrl = {n:'menuFileNewActionPerformed',o:'menuFileOpenActionPerformed',s:'menuFileSaveActionPerformed'};
      const alt = {s:'generateButtonActionPerformed',c:'customSizeButtonActionPerformed',u:'removeButtonActionPerformed'};
      if (evt.altKey && !evt.ctrlKey && menuNavigation.path.length) {
        if (menuNavigation.mnemonic(key)) evt.preventDefault();
        return;
      }
      const action = evt.ctrlKey ? ctrl[key] : evt.altKey ? alt[key] : null;
      if (action) { evt.preventDefault(); menuNavigation.dismiss(); this.run(action); }
    });
  }
  run(name) {
    return this.afterProjectRead(() => this[name]());
  }
  afterProjectRead(action) {
    if (this.projectActions) return this.queueProjectAction(action);
    try { return Promise.resolve(action()).catch(showException); } catch (error) { return showException(error); }
  }
  queueProjectAction(action) {
    const result = (this.projectActions || Promise.resolve()).then(action).catch(showException);
    this.projectActions = result;
    result.then(() => { if (this.projectActions === result) this.projectActions = null; });
    return result;
  }
  openProject(read) {
    document.getElementById('fileOpenChooser').close();
    // In Swing the file read and partial state updates finish on the
    // event thread before the next menu, canvas or save action runs.
    return this.queueProjectAction(async () => this.openText(await read()));
  }
  async initFiles() {
    try { this.saved = JSON.parse(localStorage.getItem('PseudoPollock.files') || '{}'); }
    catch (e) { this.saved = {}; message('IOException', 'IOException'); }
    document.getElementById('fileInput').addEventListener('change', evt => {
      const file = evt.target.files[0];
      evt.target.value = '';
      if (file) this.openProject(async () => projectText(await file.arrayBuffer()));
    });
    const openName = document.getElementById('openName');
    this.openLocation = {path:'',browsing:false};
    this.saveLocation = {path:'',browsing:false};
    const refresh = () => this.refreshFiles();
    this.openListing = chooserFilter(document.getElementById('openFilter'), refresh);
    this.saveListing = chooserFilter(document.getElementById('saveFilter'), refresh);
    const approveOpen = () => {
      const draft = openName.value.replace(/[\x00-\x20]+$/, '');
      const selected = this.openFiles.selectedFile();
      const target = selected ?? this.resolvePath(draft, this.openLocation.path);
      if (target?.directory) return this.browseFolder(this.openLocation, this.openListing, target.path);
      const path = target?.path;
      const existing = this.existingFile(path ?? filePath(draft)) ?? this.existingFile(filePath(draft));
      if (!existing && this.openListing.apply(draft, () => this.globFolder(this.openLocation, path))) return;
      this.openListing.reset();
      const name = existing ?? draft;
      if (!name) return;
      const directory = path && dirname(path);
      if ((!selected || this.openLocation.browsing) && directory !== undefined && directory !== this.openLocation.path) {
        this.openLocation.path = directory;
        this.refreshFiles();
      }
      openName.value = path && !selected ? basename(path) : draft;
      this.openProject(async () => {
        if (Object.hasOwn(this.saved,name)) return savedProject(this.saved[name]).text;
        await this.bundleReady;
        // A Swing filename can name a file outside the active list filter.
        // Its reader dereferences a null stream when the file is absent.
        if (!(this.bundled || []).includes(name)) throw new JavaException('NullPointerException');
        const response = await fetch('app/'+name);
        if (!response.ok) throw new Error('File not found');
        return projectText(await response.arrayBuffer());
      });
    };
    document.getElementById('openOK').addEventListener('click', approveOpen);
    openName.addEventListener('keydown', evt => {
      if (evt.key === 'Enter' && !evt.isComposing) {
        evt.preventDefault();
        approveOpen();
      }
    });
    document.getElementById('saveOK').addEventListener('click', () => this.run('save'));
    document.getElementById('saveName').addEventListener('keydown', evt => {
      if (evt.key === 'Enter' && !evt.isComposing) {
        evt.preventDefault();
        this.run('save');
      }
    });
    this.openFiles = projectFileList(document.getElementById('openFiles'), openName, approveOpen,
      folder => this.browseFolder(this.openLocation, this.openListing, folder));
    this.saveFiles = projectFileList(document.getElementById('saveFiles'), document.getElementById('saveName'), () => this.run('save'),
      folder => this.browseFolder(this.saveLocation, this.saveListing, folder));
    try {
      const readMetadata = fetch('port/file-metadata.json')
        .then(response => response.ok ? response.json() : {})
        .catch(() => ({}));
      const [manifest,metadata] = await Promise.all([fetch('port/manifest.json'),readMetadata]);
      if (!manifest.ok) throw new Error('File not found');
      this.fileMetadata = metadata;
      this.bundled = await manifest.json(); this.refreshFiles();
    } catch (e) { message(e.message, 'File not found'); }
  }
  existingFile(name) {
    if (Object.hasOwn(this.saved,name) || this.bundled?.includes(name)) return name;
    if (windowsFileNames) {
      const lower = name.toLowerCase();
      return [...Object.keys(this.saved), ...(this.bundled ?? [])].find(file => file.toLowerCase() === lower);
    }
  }
  resolvePath(draft, directory) {
    const input = filePath(draft);
    if (input.startsWith('/') || (windowsFileNames && /^[a-z]:/i.test(input))) return;
    const parts = input.split('/').filter(Boolean);
    const name = parts.pop();
    if (!name) return;
    const folders = directory ? directory.split('/') : [];
    const files = [...Object.keys(this.saved), ...(this.bundled ?? [])];
    const knownFolder = path => {
      const prefix = path + '/';
      const match = files.find(file => windowsFileNames
        ? file.toLowerCase().startsWith(prefix.toLowerCase())
        : file.startsWith(prefix));
      return match?.slice(0, path.length);
    };
    for (const part of parts) {
      if (part === '.') continue;
      if (part === '..') {
        if (!folders.length) return;
        folders.pop();
      } else {
        const match = knownFolder([...folders, part].join('/'));
        if (!match) return;
        folders.push(basename(match));
      }
    }
    if (name === '..') folders.pop();
    if (name === '.' || name === '..') return {path:folders.join('/'),directory:true};
    const path = [...folders, name].join('/');
    const folder = knownFolder(path);
    return {path:folder ?? path,directory:folder !== undefined};
  }
  browseFolder(location, filter, path) {
    location.path = path;
    location.browsing = true;
    filter.reset();
    this.refreshFiles();
  }
  globFolder(location, path) {
    if (!path) return false;
    location.path = dirname(path);
    location.browsing = true;
    return true;
  }
  refreshFiles() {
    const filter = document.getElementById('openFilter').value;
    document.getElementById('fileInput').accept = filter === 'ppg' ? '.ppg' : '';
    const files = [...new Set([...(this.bundled || []), ...Object.keys(this.saved)])].map(name => {
      let metadata = this.fileMetadata?.[name];
      if (Object.hasOwn(this.saved,name)) {
        const {text,size,modified} = savedProject(this.saved[name]);
        metadata = {size:size ?? new Blob([text]).size,modified};
      }
      return {name,text:name,path:name,directory:false,...metadata};
    });
    const show = (list, filter, location) => {
      if (!location.browsing) {
        list.replace(files.filter(file => filter.accepts(file.name)), location);
        return;
      }
      const prefix = location.path ? location.path + '/' : '';
      const entries = new Map();
      for (const file of files) {
        if (!file.path.startsWith(prefix)) continue;
        const tail = file.path.slice(prefix.length);
        const slash = tail.indexOf('/');
        if (slash < 0) {
          if (filter.accepts(tail)) entries.set(tail, {...file,name:tail,text:tail});
        } else {
          const name = tail.slice(0, slash);
          entries.set(name, {name,text:name,path:prefix+name,directory:true});
        }
      }
      list.replace([...entries.values()], location);
    };
    show(this.openFiles, this.openListing, this.openLocation);
    show(this.saveFiles, this.saveListing, this.saveLocation);
  }
  openText(text) {
    const bcr = new PPGreader(this.bcl,text,this.canvas);
    try {
      if (!bcr.read()) return message('Error! Illegal file format.', 'File format error');
      else { const s = this.canvas.getWidth()+'x'+this.canvas.getHeight(); this.sizeComboBox.addItem(s); this.sizeComboBox.setSelectedItem(s); this.canvas.repaint(); }
    } finally { this.canvas.repaint(); }
  }
  save() {
    const chooser = document.getElementById('fileChooser');
    const confirmation = document.getElementById('overwriteDialog');
    if (!chooser.open || this.confirmingSave) return;
    const nameInput = document.getElementById('saveName');
    const draft = nameInput.value.replace(/[\x00-\x20]+$/, '');
    const selected = this.saveFiles.selectedFile();
    const target = selected ?? this.resolvePath(draft, this.saveLocation.path);
    if (target?.directory) return this.browseFolder(this.saveLocation, this.saveListing, target.path);
    const name = target?.path ?? this.existingFile(filePath(draft));
    if ((!name || !this.existingFile(name)) && this.saveListing.apply(draft, () => this.globFolder(this.saveLocation, target?.path))) return;
    this.saveListing.reset();
    if (!draft) return;
    if (!name) return message('IOException', 'IOException');
    const directory = dirname(name);
    if (directory !== this.saveLocation.path) {
      this.saveLocation.path = directory;
      this.refreshFiles();
    }
    nameInput.value = basename(name);
    const svg = document.getElementById('saveFilter').value === 'svg';
    const printer = svg ? new SVGprinter(this.bcl,name,this.canvas) : new PPGprinter(this.bcl,name,this.canvas);
    const exists = file => this.existingFile(filePath(file)) !== undefined;
    if (exists(name) || exists(name+(svg?'.svg':'.ppg'))) {
      this.confirmingSave = true;
      confirmation.returnValue = '';
      const listeners = new AbortController();
      const options = {signal:listeners.signal};
      const buttons = Array.from(confirmation.querySelectorAll('form button'));
      const [yes] = buttons;
      let enterPressed = false;
      const finish = accepted => {
        listeners.abort();
        confirmation.close();
        this.confirmingSave = false;
        if (!chooser.open) return;
        if (accepted) this.writeFile(printer);
        else nameInput.focus();
      };
      confirmation.addEventListener('submit', event => {
        event.preventDefault();
        finish(event.submitter?.value === 'yes');
      }, options);
      confirmation.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'Enter') {
          // Swing's root-pane default is Yes even when another option has focus.
          event.preventDefault();
          if (!event.repeat) enterPressed = !(event.altKey || event.metaKey || event.shiftKey);
        } else if (event.key === 'Tab' && !(event.ctrlKey || event.altKey || event.metaKey)) {
          event.preventDefault();
          const current = buttons.indexOf(document.activeElement);
          const offset = event.shiftKey ? -1 : 1;
          buttons[(current + offset + buttons.length) % buttons.length].focus();
        }
      }, options);
      confirmation.addEventListener('keyup', event => {
        if (event.key === 'Enter' && enterPressed) {
          enterPressed = false;
          yes.click();
        }
      }, options);
      confirmation.addEventListener('cancel', event => {
        event.preventDefault();
        finish(false);
      }, options);
      confirmation.addEventListener('close', () => finish(false), options);
      confirmation.showModal();
    } else this.writeFile(printer);
  }
  writeFile(printer) {
    try {
      const text = printer.print();
      const blob = new Blob([text],{type:printer instanceof SVGprinter?'image/svg+xml':'text/plain'});
      const saved = {...this.saved,[printer.file]:{text,size:blob.size,modified:Date.now()}};
      localStorage.setItem('PseudoPollock.files',JSON.stringify(saved));
      this.saved = saved;
      this.refreshFiles();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = basename(printer.file); a.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      document.getElementById('fileChooser').close();
    } catch (e) { message('IOException', 'IOException'); }
  }
  uWidthButtonActionPerformed(evt) {
    this.strokePSlider.setValue(50);
  }
  x1oneActionPerformed(evt) {

  }
  menuFileOpenActionPerformed(evt) {
    const name = document.getElementById('openName');
    document.getElementById('fileOpenChooser').showModal();
    name.focus(); name.select();
  }
  menuHelpAboutActionPerformed(evt) {
    this.aboutDialog.setSize(new Dimension(250, 80));
    this.aboutDialog.setVisible(true);
  }
  prefMaxSpinnerStateChanged(evt) {
    if (this.prefMaxSpinner.getValue()<1) {
    this.prefMaxSpinner.setValue(1);
    }
    this.prefMinSpinner.setValue(-this.prefMaxSpinner.getValue());
  }
  prefDefoultButtonActionPerformed(evt) {
    this.prefMaxSpinner.setValue(2000);
  }
  prefOKButtonActionPerformed(evt) {
    this.maxValue= this.prefMaxSpinner.getValue();
    this.minValue= -this.prefMaxSpinner.getValue();
    this.navigationPanel.setBounds(this.minValue,this.maxValue);
    this.x1Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.x1Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.y1Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.y1Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.x2Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.x2Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.y2Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.y2Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.ctx1Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.ctx1Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.cty1Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.cty1Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.ctx2Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.ctx2Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.cty2Tslider.setModel(new DefaultBoundedRangeModel(0,1, this.minValue, iadd(this.maxValue,1)));
    this.cty2Dslider.setModel(new DefaultBoundedRangeModel(0,1, 0, iadd(imul(2,this.maxValue),1)));
    this.x1Tspinner.setValue(0);
    this.x1Dspinner.setValue(0);
    this.y1Tspinner.setValue(0);
    this.y1Dspinner.setValue(0);
    this.x2Tspinner.setValue(0);
    this.x2Dspinner.setValue(0);
    this.y2Tspinner.setValue(0);
    this.y2Dspinner.setValue(0);
    this.ctx1Tspinner.setValue(0);
    this.ctx1Dspinner.setValue(0);
    this.cty1Tspinner.setValue(0);
    this.cty1Dspinner.setValue(0);
    this.ctx2Tspinner.setValue(0);
    this.ctx2Dspinner.setValue(0);
    this.cty2Tspinner.setValue(0);
    this.cty2Dspinner.setValue(0);
    this.preferencesDialog.dispose();
  }
  prefCancelButtonActionPerformed(evt) {
    this.preferencesDialog.dispose();
  }
  menuFilePreferencesActionPerformed(evt) {
    this.preferencesDialog.setSize(300, 170);
    this.preferencesDialog.setMinimumSize(new Dimension(300, 170));
    this.preferencesDialog.setPreferredSize(new Dimension(300, 170));
    this.preferencesDialog.setVisible(true);
  }
  async newColorPanelMouseClicked(evt) {
    const newColor = await chooseColor('Choose canvas color', Color.WHITE);
    if (newColor !== null) this.newColorPanel.setBackground(newColor);
  }
  newCancelButtonActionPerformed(evt) {
    this.newDialog.dispose();
  }
  newOKButtonActionPerformed(evt) {
    let w = 0;
    let h = 0;
    try {
    w = parseIntJava(this.newWidthTextField.getText());
    } catch(e) {
    w=0;
    this.newWidthTextField.setText("0");
    }
    try {
    h = parseIntJava(this.newHeightTextField.getText());
    } catch(e) {
    h=0;
    this.newHeightTextField.setText("0");
    }
    if (w<0) w=0;
    if (h<0) h=0;
    let s= w.toString();
    s+="x";
    s += h.toString();
    this.sizeComboBox.addItem(s);
    this.sizeComboBox.setSelectedItem(s);
    this.canvasColorPanel.setBackground(this.newColorPanel.getBackground());
    this.canvas.setBackground(this.newColorPanel.getBackground());
    this.bcl.clear();
    this.newDialog.dispose();
  }
  menuFileNewActionPerformed(evt) {
    this.newDialog.setSize(new Dimension(250,150));
    this.newDialog.setMinimumSize(new Dimension(250,150));
    this.newDialog.setPreferredSize(new Dimension(250,150));
    this.newDialog.setVisible(true);
  }
  canvasSizeCancelButtonActionPerformed(evt) {
    this.canvasSizeDialog.dispose();
  }
  dialogHeightSpinnerStateChanged(evt) {
    this.dialogHeightSpinner.setValue(this.dialogHeightSpinner.getValue());
    if (this.dialogHeightSpinner.getValue()<0)
    this.dialogHeightSpinner.setValue(0);
  }
  dialogWidthSpinnerStateChanged(evt) {
    this.dialogWidthSpinner.setValue(this.dialogWidthSpinner.getValue());
    if (this.dialogWidthSpinner.getValue()<0)
    this.dialogWidthSpinner.setValue(0);
  }
  canvasSizeOkButtonActionPerformed(evt) {
    let s = this.dialogWidthSpinner.getValue().toString();
    s+="x";
    s += this.dialogHeightSpinner.getValue().toString();
    this.sizeComboBox.addItem(s);
    this.sizeComboBox.setSelectedItem(s);
    this.canvasSizeDialog.setVisible(false);
  }
  customSizeButtonActionPerformed(evt) {
    this.canvasSizeDialog.setSize(new Dimension(250,120));
    this.canvasSizeDialog.setMinimumSize(new Dimension(250,120));
    this.canvasSizeDialog.setPreferredSize(new Dimension(250,120));
    this.dialogWidthSpinner.setValue(this.canvas.getWidth());
    this.dialogHeightSpinner.setValue(this.canvas.getHeight());
    this.canvasSizeDialog.setVisible(true);
  }
  menuFileSaveActionPerformed(evt) {
    document.getElementById('fileChooser').showModal();
  }
  navigationPanel0ComponentAdded(evt) {
    this.navigationPanel.setBounds(this.minValue,this.maxValue);
    this.navigationPanel.setSizes(400,300);
  }
  removeButtonActionPerformed(evt) {
    this.bcl.pop(this.numberSlider.getValue());
    this.canvas.repaint();
  }
  async strokeColorPanelMouseClicked(evt) {
    const newColor = await chooseColor('Choose stroke color', this.canvasColorPanel.getBackground());
    if (newColor !== null) this.strokeColorPanel.setBackground(newColor);
  }
  strokeTSpinnerStateChanged(evt) {
    let v = this.strokeTSpinner.getValue();
    if (v<1) {
    this.strokeTSpinner.setValue(1);
    }
    if (v>50) {
    this.strokeTSpinner.setValue(50);
    }
    if (v<this.strokeDSpinner.getValue()) {
    this.strokeDSpinner.setValue(this.strokeTSpinner.getValue());
    }
  }
  strokeDSpinnerStateChanged(evt) {
    let v = this.strokeDSpinner.getValue();
    if (v<0) {
    this.strokeDSpinner.setValue(0);
    }
    if (v>50) {
    this.strokeDSpinner.setValue(50);
    }
    if (v>this.strokeTSpinner.getValue()) {
    this.strokeTSpinner.setValue(this.strokeDSpinner.getValue());
    }
  }
  clearButtonActionPerformed(evt) {
    this.bcl.clear();
    this.canvas.repaint();
  }
  numberSliderStateChanged(evt) {
    this.numberSpinner.setValue(this.numberSlider.getValue());
  }
  numberSpinnerStateChanged(evt) {
    if (this.numberSpinner.getValue()>999) {
    this.numberSpinner.setValue(999);
    }
    if (this.numberSpinner.getValue()<1) {
    this.numberSpinner.setValue(1);
    }
    this.numberSlider.setValue(this.numberSpinner.getValue());
  }
  sizeComboBoxActionPerformed(evt) {

  }
  cty2oneItemStateChanged(evt) {
    if (this.cty2one.isSelected()) {
    this.cty2Dspinner.setEnabled(true);
    this.cty2Dslider.setEnabled(true);
    this.cty2Drandom.setEnabled(true);
    } else {
    this.cty2Dspinner.setValue(0);
    this.cty2Dspinner.setEnabled(false);
    this.cty2Dslider.setEnabled(false);
    this.cty2Drandom.setEnabled(false);
    this.cty2Drandom.setSelected(false);
    }
  }
  ctx2oneItemStateChanged(evt) {
    if (this.ctx2one.isSelected()) {
    this.ctx2Dspinner.setEnabled(true);
    this.ctx2Dslider.setEnabled(true);
    this.ctx2Drandom.setEnabled(true);
    } else {
    this.ctx2Dspinner.setValue(0);
    this.ctx2Dspinner.setEnabled(false);
    this.ctx2Dslider.setEnabled(false);
    this.ctx2Drandom.setEnabled(false);
    this.ctx2Drandom.setSelected(false);
    }
  }
  cty2DrandomItemStateChanged(evt) {
    if (this.cty2Drandom.isSelected()) {
    this.navigationPanel.setBox("cty2D",this.cty2Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.cty2Dspinner.setEnabled(false);
    this.cty2Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("cty2D",this.cty2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.cty2Dspinner.setEnabled(true);
    this.cty2Dslider.setEnabled(true);
    }
  }
  cty2TrandomItemStateChanged(evt) {
    if (this.cty2Trandom.isSelected()) {
    this.navigationPanel.setBox("cty2T",this.cty2Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.cty2Tspinner.setEnabled(false);
    this.cty2Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("cty2T",this.cty2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.cty2Tspinner.setEnabled(true);
    this.cty2Tslider.setEnabled(true);
    }
  }
  ctx2DrandomItemStateChanged(evt) {
    if (this.ctx2Drandom.isSelected()) {
    this.navigationPanel.setBox("ctx2D",this.ctx2Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.ctx2Dspinner.setEnabled(false);
    this.ctx2Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("ctx2D",this.ctx2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.ctx2Dspinner.setEnabled(true);
    this.ctx2Dslider.setEnabled(true);
    }
  }
  ctx2TrandomItemStateChanged(evt) {
    if (this.ctx2Trandom.isSelected()) {
    this.navigationPanel.setBox("ctx2T",this.ctx2Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.ctx2Tspinner.setEnabled(false);
    this.ctx2Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("ctx2T",this.ctx2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.ctx2Tspinner.setEnabled(true);
    this.ctx2Tslider.setEnabled(true);
    }
  }
  cty2DsliderStateChanged(evt) {
    this.cty2Dspinner.setValue(this.cty2Dslider.getValue());
  }
  cty2TsliderStateChanged(evt) {
    this.cty2Tspinner.setValue(this.cty2Tslider.getValue());
  }
  ctx2DsliderStateChanged(evt) {
    this.ctx2Dspinner.setValue(this.ctx2Dslider.getValue());
  }
  ctx2TsliderStateChanged(evt) {
    this.ctx2Tspinner.setValue(this.ctx2Tslider.getValue());
  }
  cty2DspinnerStateChanged(evt) {
    let v = this.cty2Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.cty2Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.cty2Dspinner.setValue(0);
    }
    this.cty2Dslider.setValue(this.cty2Dspinner.getValue());
    this.navigationPanel.setBox("cty2D", this.cty2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.cty2Dspinner.getValue();
    let d = this.cty2Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.cty2Tspinner.setValue(nd);
    this.cty2Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  cty2TspinnerStateChanged(evt) {
    let v = this.cty2Tspinner.getValue();
    let d = this.cty2Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.cty2Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.cty2Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.cty2Tslider.setValue(this.cty2Tspinner.getValue());
    this.navigationPanel.setBox("cty2T", this.cty2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  ctx2DspinnerStateChanged(evt) {
    let v = this.ctx2Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.ctx2Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.ctx2Dspinner.setValue(0);
    }
    this.ctx2Dslider.setValue(this.ctx2Dspinner.getValue());
    this.navigationPanel.setBox("ctx2D", this.ctx2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.ctx2Dspinner.getValue();
    let d = this.ctx2Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.ctx2Tspinner.setValue(nd);
    this.ctx2Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  ctx2TspinnerStateChanged(evt) {
    let v = this.ctx2Tspinner.getValue();
    let d = this.ctx2Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.ctx2Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.ctx2Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.ctx2Tslider.setValue(this.ctx2Tspinner.getValue());
    this.navigationPanel.setBox("ctx2T", this.ctx2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  cty1oneItemStateChanged(evt) {
    if (this.cty1one.isSelected()) {
    this.cty1Dspinner.setEnabled(true);
    this.cty1Dslider.setEnabled(true);
    this.cty1Drandom.setEnabled(true);
    } else {
    this.cty1Dspinner.setValue(0);
    this.cty1Dspinner.setEnabled(false);
    this.cty1Dslider.setEnabled(false);
    this.cty1Drandom.setEnabled(false);
    this.cty1Drandom.setSelected(false);
    }
  }
  ctx1oneItemStateChanged(evt) {
    if (this.ctx1one.isSelected()) {
    this.ctx1Dspinner.setEnabled(true);
    this.ctx1Dslider.setEnabled(true);
    this.ctx1Drandom.setEnabled(true);
    } else {
    this.ctx1Dspinner.setValue(0);
    this.ctx1Dspinner.setEnabled(false);
    this.ctx1Dslider.setEnabled(false);
    this.ctx1Drandom.setEnabled(false);
    this.ctx1Drandom.setSelected(false);
    }
  }
  cty1DrandomItemStateChanged(evt) {
    if (this.cty1Drandom.isSelected()) {
    this.navigationPanel.setBox("cty1D",this.cty1Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.cty1Dspinner.setEnabled(false);
    this.cty1Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("cty1D",this.cty1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.cty1Dspinner.setEnabled(true);
    this.cty1Dslider.setEnabled(true);
    }
  }
  cty1TrandomItemStateChanged(evt) {
    if (this.cty1Trandom.isSelected()) {
    this.navigationPanel.setBox("cty1T",this.cty1Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.cty1Tspinner.setEnabled(false);
    this.cty1Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("cty1T",this.cty1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.cty1Tspinner.setEnabled(true);
    this.cty1Tslider.setEnabled(true);
    }
  }
  ctx1DrandomItemStateChanged(evt) {
    if (this.ctx1Drandom.isSelected()) {
    this.navigationPanel.setBox("ctx1D",this.ctx1Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.ctx1Dspinner.setEnabled(false);
    this.ctx1Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("ctx1D",this.ctx1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.ctx1Dspinner.setEnabled(true);
    this.ctx1Dslider.setEnabled(true);
    }
  }
  ctx1TrandomItemStateChanged(evt) {
    if (this.ctx1Trandom.isSelected()) {
    this.navigationPanel.setBox("ctx1T",this.ctx1Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.ctx1Tspinner.setEnabled(false);
    this.ctx1Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("ctx1T",this.ctx1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.ctx1Tspinner.setEnabled(true);
    this.ctx1Tslider.setEnabled(true);
    }
  }
  cty1DsliderStateChanged(evt) {
    this.cty1Dspinner.setValue(this.cty1Dslider.getValue());
  }
  cty1TsliderStateChanged(evt) {
    this.cty1Tspinner.setValue(this.cty1Tslider.getValue());
  }
  ctx1DsliderStateChanged(evt) {
    this.ctx1Dspinner.setValue(this.ctx1Dslider.getValue());
  }
  ctx1TsliderStateChanged(evt) {
    this.ctx1Tspinner.setValue(this.ctx1Tslider.getValue());
  }
  cty1DspinnerStateChanged(evt) {
    let v = this.cty1Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.cty1Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.cty1Dspinner.setValue(0);
    }
    this.cty1Dslider.setValue(this.cty1Dspinner.getValue());
    this.navigationPanel.setBox("cty1D", this.cty1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.cty1Dspinner.getValue();
    let d = this.cty1Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.cty1Tspinner.setValue(nd);
    this.cty1Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  cty1TspinnerStateChanged(evt) {
    let v = this.cty1Tspinner.getValue();
    let d = this.cty1Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.cty1Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.cty1Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.cty1Tslider.setValue(this.cty1Tspinner.getValue());
    this.navigationPanel.setBox("cty1T", this.cty1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  ctx1DspinnerStateChanged(evt) {
    let v = this.ctx1Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.ctx1Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.ctx1Dspinner.setValue(0);
    }
    this.ctx1Dslider.setValue(this.ctx1Dspinner.getValue());
    this.navigationPanel.setBox("ctx1D", this.ctx1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.ctx1Dspinner.getValue();
    let d = this.ctx1Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.ctx1Tspinner.setValue(nd);
    this.ctx1Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  ctx1TspinnerStateChanged(evt) {
    let v = this.ctx1Tspinner.getValue();
    let d = this.ctx1Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.ctx1Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.ctx1Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.ctx1Tslider.setValue(this.ctx1Tspinner.getValue());
    this.navigationPanel.setBox("ctx1T", this.ctx1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  y2oneItemStateChanged(evt) {
    if (this.y2one.isSelected()) {
    this.y2Dspinner.setEnabled(true);
    this.y2Dslider.setEnabled(true);
    this.y2Drandom.setEnabled(true);
    } else {
    this.y2Dspinner.setValue(0);
    this.y2Dspinner.setEnabled(false);
    this.y2Dslider.setEnabled(false);
    this.y2Drandom.setEnabled(false);
    this.y2Drandom.setSelected(false);
    }
  }
  x2oneItemStateChanged(evt) {
    if (this.x2one.isSelected()) {
    this.x2Dspinner.setEnabled(true);
    this.x2Dslider.setEnabled(true);
    this.x2Drandom.setEnabled(true);
    } else {
    this.x2Dspinner.setValue(0);
    this.x2Dspinner.setEnabled(false);
    this.x2Dslider.setEnabled(false);
    this.x2Drandom.setEnabled(false);
    this.x2Drandom.setSelected(false);
    }
  }
  y2DrandomItemStateChanged(evt) {
    if (this.y2Drandom.isSelected()) {
    this.navigationPanel.setBox("y2D",this.y2Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.y2Dspinner.setEnabled(false);
    this.y2Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("y2D",this.y2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.y2Dspinner.setEnabled(true);
    this.y2Dslider.setEnabled(true);
    }
  }
  y2TrandomItemStateChanged(evt) {
    if (this.y2Trandom.isSelected()) {
    this.navigationPanel.setBox("y2T",this.y2Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.y2Tspinner.setEnabled(false);
    this.y2Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("y2T",this.y2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.y2Tspinner.setEnabled(true);
    this.y2Tslider.setEnabled(true);
    }
  }
  x2DrandomItemStateChanged(evt) {
    if (this.x2Drandom.isSelected()) {
    this.navigationPanel.setBox("x2D",this.x2Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.x2Dspinner.setEnabled(false);
    this.x2Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("x2D",this.x2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.x2Dspinner.setEnabled(true);
    this.x2Dslider.setEnabled(true);
    }
  }
  x2TrandomItemStateChanged(evt) {
    if (this.x2Trandom.isSelected()) {
    this.navigationPanel.setBox("x2T",this.x2Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.x2Tspinner.setEnabled(false);
    this.x2Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("x2T",this.x2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.x2Tspinner.setEnabled(true);
    this.x2Tslider.setEnabled(true);
    }
  }
  y2DsliderStateChanged(evt) {
    this.y2Dspinner.setValue(this.y2Dslider.getValue());
  }
  y2TsliderStateChanged(evt) {
    this.y2Tspinner.setValue(this.y2Tslider.getValue());
  }
  x2DsliderStateChanged(evt) {
    this.x2Dspinner.setValue(this.x2Dslider.getValue());
  }
  x2TsliderStateChanged(evt) {
    this.x2Tspinner.setValue(this.x2Tslider.getValue());
  }
  y2DspinnerStateChanged(evt) {
    let v = this.y2Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.y2Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.y2Dspinner.setValue(0);
    }
    this.y2Dslider.setValue(this.y2Dspinner.getValue());
    this.navigationPanel.setBox("y2D", this.y2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.y2Dspinner.getValue();
    let d = this.y2Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.y2Tspinner.setValue(nd);
    this.y2Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  y2TspinnerStateChanged(evt) {
    let v = this.y2Tspinner.getValue();
    let d = this.y2Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.y2Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.y2Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.y2Tslider.setValue(this.y2Tspinner.getValue());
    this.navigationPanel.setBox("y2T", this.y2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  x2DspinnerStateChanged(evt) {
    let v = this.x2Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.x2Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.x2Dspinner.setValue(0);
    }
    this.x2Dslider.setValue(this.x2Dspinner.getValue());
    this.navigationPanel.setBox("x2D", this.x2Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.x2Dspinner.getValue();
    let d = this.x2Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.x2Tspinner.setValue(nd);
    this.x2Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  x2TspinnerStateChanged(evt) {
    let v = this.x2Tspinner.getValue();
    let d = this.x2Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.x2Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.x2Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.x2Tslider.setValue(this.x2Tspinner.getValue());
    this.navigationPanel.setBox("x2T", this.x2Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  y1oneItemStateChanged(evt) {
    if (this.y1one.isSelected()) {
    this.y1Dspinner.setEnabled(true);
    this.y1Dslider.setEnabled(true);
    this.y1Drandom.setEnabled(true);
    } else {
    this.y1Dspinner.setValue(0);
    this.y1Dspinner.setEnabled(false);
    this.y1Dslider.setEnabled(false);
    this.y1Drandom.setEnabled(false);
    this.y1Drandom.setSelected(false);
    }
  }
  y1DrandomItemStateChanged(evt) {
    if (this.y1Drandom.isSelected()) {
    this.navigationPanel.setBox("y1D",this.y1Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.y1Dspinner.setEnabled(false);
    this.y1Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("y1D",this.y1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.y1Dspinner.setEnabled(true);
    this.y1Dslider.setEnabled(true);
    }
  }
  y1TrandomItemStateChanged(evt) {
    if (this.y1Trandom.isSelected()) {
    this.navigationPanel.setBox("y1T",this.y1Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.y1Tspinner.setEnabled(false);
    this.y1Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("y1T",this.y1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.y1Tspinner.setEnabled(true);
    this.y1Tslider.setEnabled(true);
    }
  }
  y1DsliderStateChanged(evt) {
    this.y1Dspinner.setValue(this.y1Dslider.getValue());
  }
  y1TsliderStateChanged(evt) {
    this.y1Tspinner.setValue(this.y1Tslider.getValue());
  }
  y1DspinnerStateChanged(evt) {
    let v = this.y1Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.y1Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.y1Dspinner.setValue(0);
    }
    this.y1Dslider.setValue(this.y1Dspinner.getValue());
    this.navigationPanel.setBox("y1D", this.y1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.y1Dspinner.getValue();
    let d = this.y1Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.y1Tspinner.setValue(nd);
    this.y1Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  y1TspinnerStateChanged(evt) {
    let v = this.y1Tspinner.getValue();
    let d = this.y1Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.y1Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.y1Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.y1Tslider.setValue(this.y1Tspinner.getValue());
    this.navigationPanel.setBox("y1T", this.y1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  x1DrandomItemStateChanged(evt) {
    if (this.x1Drandom.isSelected()) {
    this.navigationPanel.setBox("x1D",this.x1Dspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.x1Dspinner.setEnabled(false);
    this.x1Dslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("x1D",this.x1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.x1Dspinner.setEnabled(true);
    this.x1Dslider.setEnabled(true);
    }
  }
  x1DsliderStateChanged(evt) {
    this.x1Dspinner.setValue(this.x1Dslider.getValue());
  }
  x1DspinnerStateChanged(evt) {
    let v = this.x1Dspinner.getValue();
    if (v>imul(2,this.maxValue)) {
    this.x1Dspinner.setValue(imul(2,this.maxValue));
    }
    if (v<0) {
    this.x1Dspinner.setValue(0);
    }
    this.x1Dslider.setValue(this.x1Dspinner.getValue());
    this.navigationPanel.setBox("x1D", this.x1Dspinner.getValue(), true);
    this.navigationPanel.repaint();
    v = this.x1Dspinner.getValue();
    let d = this.x1Tspinner.getValue();
    let nd=d;
    if ((iadd(d,idiv(v,2)))>this.maxValue) nd=isub(this.maxValue,idiv(v,2));
    if ((isub(d,idiv(v,2)))<this.minValue) nd=iadd(this.minValue,idiv(v,2));
    this.x1Tspinner.setValue(nd);
    this.x1Tslider.setModel(new DefaultBoundedRangeModel(nd,1, iadd(this.minValue,idiv(v,2)), iadd(isub(this.maxValue,idiv(v,2)),1)));
  }
  x1oneItemStateChanged(evt) {
    if (this.x1one.isSelected()) {
    this.x1Dspinner.setEnabled(true);
    this.x1Dslider.setEnabled(true);
    this.x1Drandom.setEnabled(true);
    } else {
    this.x1Dspinner.setValue(0);
    this.x1Dspinner.setEnabled(false);
    this.x1Dslider.setEnabled(false);
    this.x1Drandom.setEnabled(false);
    this.x1Drandom.setSelected(false);
    }
  }
  x1TsliderStateChanged(evt) {
    this.x1Tspinner.setValue(this.x1Tslider.getValue());
  }
  x1TspinnerStateChanged(evt) {
    let v = this.x1Tspinner.getValue();
    let d = this.x1Dspinner.getValue();
    if ((isub(v,idiv(d,2)))<this.minValue) {
    this.x1Tspinner.setValue(iadd(this.minValue,idiv(d,2)));
    }
    if ((iadd(v,idiv(d,2)))>this.maxValue) {
    this.x1Tspinner.setValue(isub(this.maxValue,idiv(d,2)));
    }
    this.x1Tslider.setValue(this.x1Tspinner.getValue());
    this.navigationPanel.setBox("x1T", this.x1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
  }
  x1TrandomItemStateChanged(evt) {
    if (this.x1Trandom.isSelected()) {
    this.navigationPanel.setBox("x1T",this.x1Tspinner.getValue(), false);
    this.navigationPanel.repaint();
    this.x1Tspinner.setEnabled(false);
    this.x1Tslider.setEnabled(false);
    } else {
    this.navigationPanel.setBox("x1T",this.x1Tspinner.getValue(), true);
    this.navigationPanel.repaint();
    this.x1Tspinner.setEnabled(true);
    this.x1Tslider.setEnabled(true);
    }
  }
  async canvasColorPanelMouseClicked(evt) {
    const newColor = await chooseColor('Choose canvas color', this.canvasColorPanel.getBackground());
    if (newColor !== null) { this.canvasColorPanel.setBackground(newColor); this.canvas.setBackground(newColor); }
  }
  sizeComboBoxItemStateChanged(evt) {
    const s = this.sizeComboBox.getSelectedItem();
    const w = parseIntJava(s.substring(0, s.indexOf('x'))), h = parseIntJava(s.substring(s.indexOf('x')+1));
    const d = this.desk0.getSize();
    this.canvas.setMaximumSize(new Dimension(w,h));
    this.canvas.setPreferredSize(new Dimension(w,h));
    this.canvas.setSize(new Dimension(w,h));
    this.navigationPanel.setSizes(w,h);
    this.canvas.resizeViewport(d.getWidth()-4, d.getHeight()-4);
  }
  menuFileExitActionPerformed(evt) {
    document.getElementById('application').hidden = true;
  }
  menuFileActionPerformed(evt) {

  }
  generateButtonActionPerformed(evt) {
    let r = new Random();
    let x1, x1D;
    if (this.x1Trandom.isSelected()) {
    x1=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    x1=this.x1Tspinner.getValue();
    }
    if (this.x1Drandom.isSelected()) {
    x1D=r.nextInt(imul(2,this.maxValue));
    } else {
    x1D=this.x1Dspinner.getValue();
    }
    let y1, y1D;
    if (this.y1Trandom.isSelected()) {
    y1=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    y1=this.y1Tspinner.getValue();
    }
    if (this.y1Drandom.isSelected()) {
    y1D=r.nextInt(imul(2,this.maxValue));
    } else {
    y1D=this.y1Dspinner.getValue();
    }
    let x2, x2D;
    if (this.x2Trandom.isSelected()) {
    x2=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    x2=this.x2Tspinner.getValue();
    }
    if (this.x2Drandom.isSelected()) {
    x2D=r.nextInt(imul(2,this.maxValue));
    } else {
    x2D=this.x2Dspinner.getValue();
    }
    let y2, y2D;
    if (this.y2Trandom.isSelected()) {
    y2=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    y2=this.y2Tspinner.getValue();
    }
    if (this.y2Drandom.isSelected()) {
    y2D=r.nextInt(imul(2,this.maxValue));
    } else {
    y2D=this.y2Dspinner.getValue();
    }
    let ctx1, ctx1D;
    if (this.ctx1Trandom.isSelected()) {
    ctx1=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    ctx1=this.ctx1Tspinner.getValue();
    }
    if (this.ctx1Drandom.isSelected()) {
    ctx1D=r.nextInt(imul(2,this.maxValue));
    } else {
    ctx1D=this.ctx1Dspinner.getValue();
    }
    let cty1, cty1D;
    if (this.cty1Trandom.isSelected()) {
    cty1=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    cty1=this.cty1Tspinner.getValue();
    }
    if (this.cty1Drandom.isSelected()) {
    cty1D=r.nextInt(imul(2,this.maxValue));
    } else {
    cty1D=this.cty1Dspinner.getValue();
    }
    let ctx2, ctx2D;
    if (this.ctx2Trandom.isSelected()) {
    ctx2=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    ctx2=this.ctx2Tspinner.getValue();
    }
    if (this.ctx2Drandom.isSelected()) {
    ctx2D=r.nextInt(imul(2,this.maxValue));
    } else {
    ctx2D=this.ctx2Dspinner.getValue();
    }
    let cty2, cty2D;
    if (this.cty2Trandom.isSelected()) {
    cty2=iadd(this.minValue,r.nextInt(imul(2,this.maxValue)));
    } else {
    cty2=this.cty2Tspinner.getValue();
    }
    if (this.cty2Drandom.isSelected()) {
    cty2D=r.nextInt(imul(2,this.maxValue));
    } else {
    cty2D=this.cty2Dspinner.getValue();
    }
    let number = this.numberSlider.getValue();
    let wD = this.strokeDSpinner.getValue();
    let wT = this.strokeTSpinner.getValue();
    let wP = this.strokePSlider.getValue();
    let c = this.strokeColorPanel.getBackground();
    let bcg = new BCurveGenerator(x1,x1D,y1, y1D,
    ctx1,ctx1D,cty1, cty1D,
    ctx2,ctx2D,cty2, cty2D,
    x2, x2D, y2, y2D,
    wD, wT, wP, c);
    this.bcl.add(bcg,number);
    this.canvas.repaint();
  }
  getMaxValue() { return this.maxValue; }
  getMinValue() { return this.minValue; }
}
if (typeof document !== 'undefined') window.ppg = new PseudoPollockGenerator();
