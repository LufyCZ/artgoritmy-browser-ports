// Port of vin/MainFrame.java (Swing layout rebuilt in HTML; GridLayout(8,3) -> 8 rows x 2 cols, GridLayout(3,1)).
import { DrawFrame, bundledFontNames } from './DrawFrame.js';
import { ExampleFileFilter } from './ExampleFileFilter.js';
import { Color, Font, floatToString, toInt } from './java.js';
import { imageBlob, imageDataURL } from './ImageExport.js';
import { createLocalSaveDirectory, newFolderName, scanSaveFolder, writeLocalImage } from './LocalSaveFolder.js';
import { compareFileDetails, fileTimestamps, imageBytes, renderFileDetails, updateFileTimestamps } from './SaveFileDetails.js';
import { bindSwingSwatches, chooserFields, mountModelEditor, swingChooserFocus } from '../../../../_runtime/swing-chooser-editor.mjs';
import { MenuNavigation } from '../../../../_runtime/swing-menu.mjs';
import { swingFileList } from '../../../../_runtime/swing-file-list.mjs';
import { compileFileGlob, isFileGlob } from '../../../../_runtime/swing-file-glob.mjs';
import { pasteSwingField } from '../../../../_runtime/swing-field-paste.mjs';

const windowsFileNames = /^Win/i.test(globalThis.navigator?.platform ?? '');
// A NUL cannot be part of a filesystem name, so Home cannot collide with an app folder.
const saveHome = '\0home';

// Fonts a Java installation lists (getAvailableFontFamilyNames, filtered by canDisplay('a')).
// A browser cannot enumerate fonts, so a candidate list is filtered by availability (see PORTING.md).
const CANDIDATE_FONTS = ['Arial', 'Arial Black', 'Arial Narrow', 'Bookman Old Style', 'Calibri', 'Cambria', 'Candara', 'Century Gothic',
  'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'DejaVu Sans', 'DejaVu Sans Mono', 'DejaVu Serif', 'Franklin Gothic Medium',
  'Garamond', 'Georgia', 'Helvetica', 'Impact', 'Liberation Mono', 'Liberation Sans', 'Liberation Serif', 'Lucida Console', 'Lucida Sans Unicode',
  'Microsoft Sans Serif', 'Palatino Linotype', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Noto Sans', 'Noto Serif'];
const LOGICAL = ['Dialog', 'DialogInput', 'Monospaced', 'SansSerif', 'Serif'];

function fontInstalled(name) {
  const c = document.createElement('canvas').getContext('2d');
  const txt = 'mmmmmmmmmmlliWWWW@#0123';
  for (const base of ['monospace', 'serif', 'sans-serif']) {
    c.font = `72px ${base}`; const w0 = c.measureText(txt).width;
    c.font = `72px "${name}", ${base}`;
    if (c.measureText(txt).width !== w0) return true;
  }
  return false;
}

export class MainFrame {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.fontStyleString = ['plain', 'italic', 'bold', 'italic+bold'];
    this.fontStyleInt = [Font.PLAIN, Font.ITALIC, Font.BOLD, Font.ITALIC + Font.BOLD];
    this.qualityString = ['high quality', 'high speed'];
    this.formatString = ['png', 'jpg'];
    this.currentStyle = Font.BOLD;
    this.currentStyleString = 'bold';
    this.initialFontName = 'Arial Black';
    this.currentFont = 'Arial Black';
    this.currentQualityString = 'high quality';
    this.currentFormatString = 'png';
    this.NUMOBJS_DIVIDER = 1.0;
    this.jFileChooser1 = { selectedFile: null, filename: '', filters: [null], view: 'list', sortKeys: [] };
    this.files = JSON.parse(localStorage.getItem('TextCollage.files') || '{}');
    this.drawFrame1 = new DrawFrame(this, rootEl);
    this.jbInit();
  }

  jbInit() {
    const el = this.el = document.createElement('div');
    el.className = 'win mainwin';
    el.style.width = '460px'; el.style.height = '300px';
    el.innerHTML = `
      <div class="titlebar"><span class="title"></span><span class="tbtns"><button class="tb-min" aria-label="Minimize">&#8211;</button><button class="tb-max" aria-label="Maximize">&#9633;</button><button class="tb-close" aria-label="Close">&#10005;</button></span></div>
      <div class="menubar"><details class="menu"><summary class="menutitle" tabindex="-1" role="button" aria-haspopup="true" aria-expanded="false"></summary><div class="items menuitems" role="menu">
        <button class="mi" role="menuitem" tabindex="-1" data-id="chart"></button><button class="mi" role="menuitem" tabindex="-1" data-id="save"></button><button class="mi" role="menuitem" tabindex="-1" data-id="exit"></button></div></details></div>
      <div class="toolbar">
        <div class="buttonsPanel"><button class="jb3"></button><button class="jb2"></button><button class="jb5"></button></div>
        <div class="slidersPanel">
          <label class="label4"></label><input type="text" class="jTextField1">
          <label class="label12"></label><select class="fontCombo"></select>
          <label class="label13"></label><select class="styleCombo"></select>
          <label class="label18"></label><select class="formatCombo"></select>
          <label class="label1"></label><input type="range" class="jSlider1" min="1" max="1000">
          <label class="label15"></label><label class="label8"></label>
        </div>
      </div>`;
    const q = (s) => el.querySelector(s);
    q('.title').textContent = 'Generator textu pro koláž';
    q('.menutitle').textContent = 'Soubor';
    q('[data-id=chart]').textContent = 'Ukaž vykreslovací okno';
    q('[data-id=save]').textContent = 'Uložit';
    q('[data-id=exit]').textContent = 'Exit';
    q('.jb3').textContent = 'Generuj';
    q('.jb2').textContent = 'Barva pozadí';
    q('.jb5').textContent = 'Barva textu';
    q('.label1').textContent = '     počet řetězců';
    q('.label4').textContent = '     Text pro koláž';
    q('.label12').textContent = '     font';
    q('.label13').textContent = '     styl';
    q('.label18').textContent = '     output format';
    this.label8 = q('.label8');
    this.jTextField1 = q('.jTextField1');
    this.jTextField1.value = 'komunikace';
    this.jTextField1.addEventListener('paste', pasteSwingField);
    this.jSlider1 = q('.jSlider1');
    this.rootEl.appendChild(el);
    for (const [label, control] of [['label4', 'jTextField1'], ['label12', 'fontCombo'], ['label13', 'styleCombo'], ['label18', 'formatCombo'], ['label1', 'jSlider1']]) {
      q('.' + control).id = control;
      q('.' + label).htmlFor = control;
    }

    // menu
    const menu = q('.menu'), menuBar = q('.menubar'), menuTitle = q('.menutitle');
    // Swing activates the controls window before processing the menu press.
    menuBar.addEventListener('pointerdown', () => this.toFront());
    new MenuNavigation(menuBar, {
      isActive: () => this.activeWindow === el && el.style.display !== 'none' && !el.classList.contains('minimized'),
      pressToOpen: true
    });
    menu.addEventListener('toggle', () => menuTitle.setAttribute('aria-expanded', String(menu.open)));
    const menuActions = {
      chart: () => this.jMenuFileChart_actionPerformed(),
      save: () => this.runModalAction(() => this.jMenuFileSave_actionPerformed()),
      exit: () => this.jMenuFileExit_actionPerformed(),
    };
    // Let menu navigation restore the previous control before opening a chooser.
    menuBar.addEventListener('click', event => {
      const item = event.target.closest('.mi');
      if (item) menuActions[item.dataset.id]();
    });
    q('.tb-close').addEventListener('click', () => this.jMenuFileExit_actionPerformed()); // EXIT_ON_CLOSE
    el.addEventListener('mousedown', () => this.toFront());

    q('.jb3').addEventListener('click', () => this.jButton3_actionPerformed());
    q('.jb2').addEventListener('click', () => this.runModalAction(() => this.jButton2_actionPerformed()));
    q('.jb5').addEventListener('click', () => this.runModalAction(() => this.jButton5_actionPerformed()));

    const generate = q('.jb3');
    q('.toolbar').addEventListener('keydown', event => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) {
        // The Swing workspace has no default button. Space activates the focused button.
        event.preventDefault();
      }
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
      const start = event.shiftKey ? generate : this.jSlider1;
      if (event.target !== start) return;
      event.preventDefault();
      (event.shiftKey ? this.jSlider1 : generate).focus({ preventScroll: true });
    });

    // JSlider starts at 50. setMinimum/Maximum each notify ChangeListener then PropertyChangeListener.
    this.jSlider1.value = 50;
    this.jSlider1_stateChanged(); this.jSlider1_propertyChange();
    this.jSlider1_stateChanged(); this.jSlider1_propertyChange();
    this.jSlider1.value = 200;
    this.jSlider1_stateChanged();
    this.jSlider1.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.sliderAdjusting = true;
      this.jSlider1_stateChanged(); // valueIsAdjusting = true
      const bounds = this.jSlider1.getBoundingClientRect();
      const thumb = bounds.left + 8 + (bounds.width - 16) * (this.jSlider1.valueAsNumber - 1) / 999;
      if (Math.abs(event.clientX - thumb) <= 8) return;
      // Swing scrolls by a tenth of the range on track clicks; native HTML ranges jump to the pointer.
      event.preventDefault(); this.jSlider1.focus();
      this.sliderTrack = true;
      const direction = event.clientX > thumb ? 1 : -1;
      const step = () => {
        const position = bounds.left + 8 + (bounds.width - 16) * (this.jSlider1.valueAsNumber - 1) / 999;
        if ((direction > 0 && position >= event.clientX) || (direction < 0 && position <= event.clientX)) return;
        const value = Math.max(1, Math.min(1000, this.jSlider1.valueAsNumber + direction * 99));
        if (value !== this.jSlider1.valueAsNumber) { this.jSlider1.value = value; this.jSlider1_stateChanged(); }
      };
      step();
      let interval;
      const timeout = setTimeout(() => { step(); interval = setInterval(step, 100); }, 300);
      document.addEventListener('pointerup', () => {
        clearTimeout(timeout); clearInterval(interval);
        this.sliderTrack = false; this.sliderAdjusting = false; this.jSlider1_stateChanged();
      }, { once: true });
    });
    this.jSlider1.addEventListener('input', () => this.jSlider1_stateChanged());
    this.jSlider1.addEventListener('pointerup', () => {
      if (this.sliderAdjusting && !this.sliderTrack) { this.sliderAdjusting = false; this.jSlider1_stateChanged(); }
    });
    this.jSlider1.addEventListener('keydown', (event) => {
      if (!['PageUp', 'PageDown'].includes(event.key)) return;
      event.preventDefault();
      const value = Math.max(1, Math.min(1000, this.jSlider1.valueAsNumber + (event.key === 'PageUp' ? 99 : -99)));
      if (value !== this.jSlider1.valueAsNumber) { this.jSlider1.value = value; this.jSlider1_stateChanged(); }
    });

    // --- fonts
    const fonts = [...new Set([...bundledFontNames,...CANDIDATE_FONTS.filter(fontInstalled)])];
    const names = LOGICAL.concat(fonts).sort();
    this.drawFrame1.javaDefaultFallback = !fonts.includes(this.initialFontName);
    this.fontCombo = q('.fontCombo');
    for (const n of names) this.fontCombo.add(new Option(n, n));
    if (names.includes(this.initialFontName)) this.fontCombo.value = this.initialFontName;
    this.fontCombo.addEventListener('change', () => this.jComboFont_actionPerformed());

    this.styleCombo = q('.styleCombo');
    for (const n of this.fontStyleString) this.styleCombo.add(new Option(n, n));
    this.styleCombo.value = this.currentStyleString;
    this.styleCombo.addEventListener('change', () => this.jComboStyle_actionPerformed());

    // qualityCombo exists in the original but is never added to the layout
    this.qualityCombo = { getSelectedItem: () => this.currentQualityString };

    this.formatCombo = q('.formatCombo');
    for (const n of this.formatString) this.formatCombo.add(new Option(n, n));
    this.formatCombo.value = this.currentFormatString;
    this.formatCombo.addEventListener('change', () => this.jComboFormat_actionPerformed());
    for (const combo of [this.fontCombo, this.styleCombo, this.formatCombo]) this.installComboPopup(combo);

    // centre the window
    el.style.left = toInt((window.innerWidth - Math.min(window.innerWidth, 460)) / 2) + 'px';
    el.style.top = toInt((window.innerHeight - Math.min(window.innerHeight, 300)) / 2) + 'px';
    this.makeDraggable(el);
    this.makeDraggable(this.drawFrame1.el);

    this.mainFocus = generate;
    this.drawFrame1.show();
    this.toFront(); // vinApp shows MainFrame after DrawFrame.
  }

  toFront(win = this.el) {
    // Reparenting on mousedown detaches the control and cancels its following click.
    for (const frame of this.rootEl.querySelectorAll('.win')) frame.style.zIndex = frame === win ? 2 : 1;
    if (this.activeWindow === win) return;
    this.activeWindow = win;
    if (win === this.drawFrame1.el) {
      const focus = document.activeElement;
      if (this.el.contains(focus)) this.mainFocus = focus;
      win.focus({ preventScroll: true });
    } else {
      this.mainFocus?.focus({ preventScroll: true });
    }
  }

  makeDraggable(win) {
    const bar = win.querySelector('.titlebar');
    const maximize = () => {
      win.classList.remove('minimized');
      if (win.restoreBounds) { Object.assign(win.style, win.restoreBounds); win.restoreBounds = null; }
      else {
        win.restoreBounds = { left: win.style.left, top: win.style.top, width: win.style.width, height: win.style.height };
        Object.assign(win.style, { left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px' });
      }
      this.drawFrame1.repaint();
    };
    win.querySelector('.tb-max').onclick = maximize;
    win.querySelector('.tb-min').onclick = () => { win.classList.toggle('minimized'); this.drawFrame1.repaint(); };
    bar.addEventListener('dblclick', (e) => { if (!e.target.closest('.tbtns')) maximize(); });
    bar.addEventListener('mousedown', (e) => {
      if (e.target.closest('.tbtns')) return;
      const sx = e.clientX - win.offsetLeft, sy = e.clientY - win.offsetTop;
      const mv = (ev) => { win.style.left = (ev.clientX - sx) + 'px'; win.style.top = (ev.clientY - sy) + 'px'; };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); this.drawFrame1.repaint(); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
      e.preventDefault();
    });
  }

  installComboPopup(combo) {
    let popup = null, active = -1;
    let typed = '', prefix = '', lastTyped = 0, pointerWasOpen = false;
    combo.setAttribute('aria-expanded', 'false');
    const cleanup = (list) => {
      list.remove();
      if (popup !== list) return;
      popup = null;
      combo.setAttribute('aria-expanded', 'false');
      combo.removeAttribute('aria-controls');
      combo.removeAttribute('aria-activedescendant');
    };
    const close = () => {
      if (!popup) return;
      const list = popup;
      if (list.matches(':popover-open')) list.hidePopover();
      if (popup === list) cleanup(list);
    };
    const highlight = (index, scroll = false) => {
      active = index;
      if (!popup || !popup.children[index]) return;
      for (const [i, item] of [...popup.children].entries()) {
        item.toggleAttribute('data-active', i === index);
        item.setAttribute('aria-selected', String(i === combo.selectedIndex));
      }
      const item = popup.children[index];
      combo.setAttribute('aria-activedescendant', item.id);
      if (scroll) item.scrollIntoView({block:'nearest'});
    };
    const select = (index, force = false) => {
      if (index < 0 || index >= combo.options.length) return;
      if (force || combo.selectedIndex !== index) {
        combo.selectedIndex = index;
        combo.dispatchEvent(new Event('change', {bubbles:true}));
      }
      highlight(index, true);
    };
    const open = () => {
      if (popup || combo.disabled) return;
      const list = document.createElement('div');
      popup = list;
      list.id = combo.id + '-popup'; list.className = 'combopopup';
      list.setAttribute('popover', 'auto'); list.setAttribute('role', 'listbox');
      const bounds = combo.getBoundingClientRect();
      Object.assign(list.style, {left: bounds.left+'px', top: bounds.bottom+'px', minWidth: bounds.width+'px'});
      for (const option of combo.options) {
        const button = document.createElement('button'); button.type = 'button';
        button.id = list.id+'-'+option.index; button.tabIndex = -1;
        button.textContent = option.text; button.setAttribute('role', 'option');
        button.onpointerdown = event => event.preventDefault();
        button.onpointermove = () => { if (active !== option.index) highlight(option.index); };
        button.onclick = () => { select(option.index, true); close(); };
        list.appendChild(button);
      }
      list.addEventListener('toggle', () => { if (!list.matches(':popover-open')) cleanup(list); });
      this.rootEl.appendChild(list); list.showPopover();
      combo.setAttribute('aria-controls', list.id);
      combo.setAttribute('aria-expanded', 'true');
      highlight(combo.selectedIndex, true);
    };
    const toggle = () => popup ? close() : open();
    combo.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pointerWasOpen = !!popup?.matches(':popover-open');
      combo.focus();
    });
    // Open after pointerup so the opening gesture cannot light-dismiss the auto popover.
    combo.addEventListener('click', (event) => {
      event.preventDefault();
      if (pointerWasOpen) close(); else open();
      pointerWasOpen = false;
    });
    combo.addEventListener('blur', () => { lastTyped = 0; close(); });
    combo.addEventListener('keydown', (event) => {
      const {key} = event;
      if (event.isComposing || event.ctrlKey || event.metaKey) return;
      const end = combo.options.length-1, index = combo.selectedIndex;
      const arrows = key === 'ArrowDown' || key === 'ArrowUp';
      const boundaries = ['Home','End','PageUp','PageDown'].includes(key);
      if (arrows || boundaries || [' ','Escape','Enter','F4'].includes(key)) {
        event.preventDefault();
        lastTyped = 0;
        if ((arrows && event.altKey) || (key === ' ' && !event.altKey)) toggle();
        else if (key === 'Escape') close();
        else if (key === 'Enter' && popup) { select(active, true); close(); }
        // Metal advances the model itself, so Escape only hides the list.
        else if (arrows && popup) select(index+(key === 'ArrowDown' ? 1 : -1));
        else if (key === 'ArrowDown') open();
        else if (boundaries) select(key === 'Home' ? 0 : key === 'End' ? end :
          Math.max(0,Math.min(end,index+(key === 'PageDown' ? 8 : -8))));
      } else if (key.length === 1 && !event.altKey) {
        event.preventDefault();
        const ch = key.toLowerCase(), fresh = event.timeStamp-lastTyped >= 1000 || lastTyped === 0;
        const repeated = !fresh && prefix === ch;
        if (fresh) typed = prefix = ch;
        else { typed += ch; if (!repeated) prefix = typed; }
        lastTyped = event.timeStamp;
        const start = index + (fresh || repeated ? 1 : 0);
        for (let i = 0; i <= end; i++) {
          const next = (start+i+end+1)%(end+1);
          if (combo.options[next].text.toLowerCase().startsWith(prefix)) { select(next,true); break; }
        }
      }
    });
  }

  // metoda pro osetreni udalosti ovladaciho prvku - exit
  jMenuFileExit_actionPerformed() {
    this.el.style.display = 'none'; this.drawFrame1.hide(); // System.exit(0)
  }

  async runModalAction(action) {
    if (this.modalActionPending) return;
    this.modalActionPending = true;
    const focus = document.activeElement;
    const workspace = this.rootEl.querySelectorAll(':scope > :not(dialog):not([inert])');
    // Swing handles chooser setup and export in the same event action.
    // Keep the windows inactive across the browser's resource reads as well.
    for (const element of workspace) element.inert = true;
    try {
      await action();
    } finally {
      for (const element of workspace) element.inert = false;
      this.modalActionPending = false;
      if (this.rootEl.contains(focus)) focus.focus({ preventScroll: true });
    }
  }

  // ulozeni obrazku
  async jMenuFileSave_actionPerformed() {
    const filter = new ExampleFileFilter();
    if (this.drawFrame1.format === 0) { filter.addExtension('png'); filter.setDescription('PNG Images'); }
    else { filter.addExtension('jpg'); filter.setDescription('JPG Images'); }
    // The reused Swing chooser retains each new filter object in insertion order.
    this.jFileChooser1.filters.push(filter);
    // The source ignores showSaveDialog's return code and checks the retained selected file.
    this.jFileChooser1.selectedFile = await this.showSaveDialog(filter);
    if (this.jFileChooser1.selectedFile !== null) {
      const d = this.drawFrame1;
      try {
        await d.ensureGlyphRaster();
        d.bufferedImage = document.createElement('canvas');
        d.bufferedImage.width = d.getWidth(); d.bufferedImage.height = d.getHeight();
        d.ig2d = d.bufferedImage.getContext('2d', { willReadFrequently: true });
        d.ig2dColor = d.col !== null ? d.col : 'white';
        const clearCol = d.bgcol ?? new Color(0, 0, 0);
        d.ig2d.fillStyle = `rgb(${clearCol.r},${clearCol.g},${clearCol.b})`;
        d.ig2d.fillRect(0, 0, d.getWidth(), d.getHeight());
        d.myPaint(d.g, true, false);
        const pixels = d.ig2d.getImageData(0, 0, d.bufferedImage.width, d.bufferedImage.height);
        const path = this.jFileChooser1.selectedFile;
        if (this.localSaveFolder) {
          await writeLocalImage(this.localSaveFolder,path,imageBlob(pixels,d.format));
          return;
        }
        const data = imageDataURL(pixels, d.format, this.files[path]);
        const files = { ...this.files, [path]: data };
        localStorage.setItem('TextCollage.files', JSON.stringify(files));
        this.files = files;
        const now = Date.now();
        updateFileTimestamps(timestamps => {
          timestamps[path] = now;
          if (path.includes('/')) timestamps[path.slice(0,path.lastIndexOf('/'))] = now;
        });
        const a = document.createElement('a');
        a.href = data;
        a.download = path.split('/').pop();
        document.body.appendChild(a); a.click(); a.remove();
      } catch (error) { this.showException(error); }
    }
  }

  openDialog(title, content) {
    const dialog = document.createElement('dialog');
    dialog.className = 'dlg';
    dialog.innerHTML = '<div class="titlebar"><span class="title"></span><button class="dialog-close" aria-label="Close">×</button></div><form class="dbody" method="dialog">' + content + '</form>';
    dialog.querySelector('.title').textContent = title;
    dialog.setAttribute('aria-label', title);
    this.rootEl.appendChild(dialog);
    dialog.showModal();
    return dialog;
  }

  showException(error) {
    if (this.rootEl.querySelector('[role=alertdialog]')) return;
    const dialog = this.openDialog('Exception', '<pre class="exception"></pre><div class="btns"><button>OK</button></div>');
    dialog.setAttribute('role', 'alertdialog');
    dialog.querySelector('pre').textContent = 'Exception in thread "AWT-EventQueue-0" ' + error.message;
    const close = () => { dialog.close(); dialog.remove(); };
    dialog.querySelector('form').onsubmit = (event) => { event.preventDefault(); close(); };
    dialog.querySelector('.dialog-close').onclick = close;
    dialog.oncancel = (event) => { event.preventDefault(); close(); };
  }

  async showSaveDialog(filter) {
    try {
      if (!this.manifest) {
        const response = await fetch(new URL('./manifest.json', import.meta.url));
        if (!response.ok) throw new Error('java.io.IOException: ' + response.status);
        this.manifest = await response.json();
      }
      if (this.localSaveFolder) {
        try { this.localSaveFolder = await scanSaveFolder(this.localSaveFolder.root); }
        catch (error) {
          if (!(error instanceof DOMException)) throw error;
          this.localSaveFolder = null;
          this.jFileChooser1.selectedFile = null;
        }
      }
      return await new Promise((resolve) => {
        const dialog = this.openDialog('Save', `
          <div class="row save-directory">
            <label>Save In: <select class="dir" aria-label="Save In"></select></label>
            <button type="button" class="parent-folder" aria-label="Up One Level" title="Up One Level" tabindex="-1">↑</button>
            <button type="button" class="home-folder" tabindex="-1">Home</button>
            <button type="button" class="new-folder" aria-label="Create New Folder" title="Create New Folder" tabindex="-1">New Folder</button>
            <button type="button" class="file-view" data-file-view="list" tabindex="-1">List</button>
            <button type="button" class="file-view" data-file-view="details" tabindex="-1">Details</button>
          </div>
          <div class="file-pane">
            <div class="file-columns" hidden>
              <button type="button" data-sort="name" aria-label="Name" tabindex="-1">Name</button>
              <button type="button" data-sort="size" aria-label="Size" tabindex="-1">Size</button>
              <button type="button" data-sort="modified" aria-label="Modified" tabindex="-1">Modified</button>
            </div>
            <div class="filelist" id="textcollage-save-files" aria-label="Files"></div>
          </div>
          <label class="row">File Name: <input type="text" class="fname" autofocus></label>
          <label class="row">Files of Type: <select class="filetype"></select></label>
          <div class="row save-destination" hidden>
            <output aria-label="Save destination">Downloads</output>
            <button type="button" class="choose-save-folder">Choose save folder...</button>
            <button type="button" class="use-downloads" hidden>Use downloads</button>
          </div>
          <div class="btns"><button class="ok" type="submit">Save</button><button type="button" class="cancel">Cancel</button></div>`);
        const q = (selector) => dialog.querySelector(selector);
        const directoryField = q('.dir'), nameField = q('.fname'), form = q('form'), files = q('.filelist');
        const fileType = q('.filetype');
        const choose = q('.choose-save-folder'), fallback = q('.use-downloads'), destination = q('.save-destination output');
        const up = q('.parent-folder'), home = q('.home-folder'), createFolder = q('.new-folder'), approve = q('.ok');
        const columns = q('.file-columns'), pane = q('.file-pane');
        const viewButtons = [...dialog.querySelectorAll('.file-view')];
        const sortButtons = [...columns.querySelectorAll('button')];
        dialog.querySelector('.dialog-close').tabIndex = -1;
        const chooser = this.jFileChooser1;
        const { filters } = chooser;
        for (const item of filters) fileType.add(new Option(item?.getDescription() ?? 'All Files'));
        fileType.selectedIndex = filters.indexOf(filter);
        const folderKey = 'TextCollage.folders';
        const readFolders = () => JSON.parse(localStorage.getItem(folderKey) || '[]');
        let folders = readFolders();
        let timestamps = fileTimestamps();
        let local = this.localSaveFolder;
        const entries = () => local?.entries ?? [...this.manifest.filter(entry => !Object.hasOwn(this.files,entry.name)),
          ...Object.entries(this.files).map(([name,data]) => ({ name, directory: false, size: imageBytes(data) })),
          ...folders.map(name => ({ name, directory: true }))];
        const directories = () => local ? [...local.directories.keys()] :
          ['.', saveHome, ...this.manifest.filter(entry => entry.directory).map(entry => entry.name), ...folders];
        const comparisonKey = path => windowsFileNames ? path.toLowerCase() : path;
        const existingPath = path => entries().find(entry => comparisonKey(entry.name) === comparisonKey(path))?.name;
        const isRoot = path => path === '.' || path === saveHome;
        const refreshDirectories = (current = '.') => {
          directoryField.replaceChildren(...directories().map(name => new Option(
            local ? local.root.name + (name === '.' ? '' : '/' + name) : name.replace(saveHome,'Home'), name)));
          directoryField.value = current;
          up.disabled = isRoot(current);
        };
        refreshDirectories();
        let currentDirectory = '.';
        let selected = chooser.selectedFile;
        let highlighted = null;
        let editing = null, folderWrite;
        const rowsPerColumn = 6;
        const fontMeter = document.createElement('canvas').getContext('2d');
        files.style.setProperty('--file-rows',rowsPerColumn);
        const markHighlight = (entry) => {
          highlighted = entry;
          approve.textContent = entry?.directory ? 'Open' : 'Save';
        };
        const storeNewFolder = path => {
          const next = [...folders,path];
          localStorage.setItem(folderKey,JSON.stringify(next));
          folders = next;
          const now = Date.now();
          timestamps = updateFileTimestamps(values => {
            values[path] = now;
            values[currentDirectory] = now;
          });
          refreshDirectories(currentDirectory);
        };
        nameField.value = chooser.filename;
        const pathFor = (name) => {
          if (windowsFileNames) name = name.replaceAll('\\', '/');
          if (local && (name.startsWith('/') || windowsFileNames && /^[a-z]:/i.test(name))) return null;
          const inHome = currentDirectory === saveHome || currentDirectory.startsWith(saveHome + '/');
          const parts = name.startsWith('/') ? (inHome ? [saveHome] : []) :
            currentDirectory === '.' ? [] : currentDirectory.split('/');
          for (const part of name.split('/')) {
            if (part === '..') {
              if (local && !parts.length) return null;
              if (!inHome || parts.length > 1) parts.pop();
            }
            else if (part && part !== '.') parts.push(part);
          }
          return parts.join('/');
        };
        const refresh = (showSelection = false, focusFolder) => {
          const directory = directoryField.value === '.' ? '' : directoryField.value + '/';
          const chosenFilter = filters[fileType.selectedIndex];
          const seen = new Set(), items = [];
          for (const entry of entries()) {
            if (!entry.name.startsWith(directory)) continue;
            const name = entry.name.slice(directory.length);
            if (name.includes('/') || seen.has(name)) continue;
            if (!entry.directory && chosenFilter?.accept(name) === false) continue;
            seen.add(name);
            items.push({ name, directory: entry.directory, text: entry.directory ? name + '/' : name,
              size: entry.size, modified: local ? entry.modified :
                timestamps[entry.name] ?? (entry.modified ? Date.parse(entry.modified) : undefined) });
          }
          items.sort((a,b) => compareFileDetails(a,b,chooser.sortKeys));
          const index = items.findIndex(entry => entry.directory ?
            directory + entry.name === focusFolder : showSelection && directory + entry.name === selected);
          if (chooser.view === 'list') {
            const {fontWeight,fontSize,fontFamily} = getComputedStyle(files);
            fontMeter.font = `${fontWeight} ${fontSize} ${fontFamily}`;
            const width = items.reduce((widest,entry) => Math.max(widest,fontMeter.measureText(entry.name).width),0);
            files.style.setProperty('--file-column-width',`${Math.ceil(width)+22}px`);
          }
          markHighlight(items[index] ?? null);
          list.replace(items, index);
          return items;
        };
        const navigate = (directory, focusFiles = false, retainSelected = false) => afterRename(() => {
          if (!retainSelected && selected !== null && directory !== currentDirectory &&
              (selected.split('/').slice(0,-1).join('/') || '.') === currentDirectory) selected = null;
          currentDirectory = directory;
          directoryField.value = directory;
          up.disabled = isRoot(directory);
          refresh(!focusFiles);
          if (focusFiles) files.focus();
        }, () => { directoryField.value = currentDirectory; });
        const list = swingFileList(files, {
          retainTypeAhead: true,
          renderOption: (option,entry) => {
            if (chooser.view === 'details') renderFileDetails(option,entry);
            else option.textContent = entry.text;
          },
          onSelect: entry => {
            const wasEditing = Boolean(editing);
            afterRename(() => {
              const path = pathFor(entry.name);
              if (local && entry.directory && !local.directories.has(path)) return;
              markHighlight(entry);
              selected = entry.directory ? null : path;
              if (!entry.directory) nameField.value = entry.name;
              if (wasEditing) refresh(true,entry.directory ? path : undefined);
            });
          },
          onApprove: () => form.requestSubmit(),
          onParent: () => {
            if (!isRoot(currentDirectory)) navigate(parentDirectory(),true);
          }
        });
        directoryField.onchange = () => navigate(directoryField.value);
        const parentDirectory = () => currentDirectory.split('/').slice(0,-1).join('/') || '.';
        for (const button of [up,home,createFolder,...viewButtons,...sortButtons]) {
          button.onmousedown = event => event.preventDefault();
        }
        up.onclick = () => {
          if (!isRoot(currentDirectory)) navigate(parentDirectory());
        };
        home.onclick = () => navigate(local ? '.' : saveHome,false,true);
        const repaintView = () => {
          columns.hidden = chooser.view !== 'details';
          pane.dataset.view = chooser.view;
          list.setRowsPerColumn(columns.hidden ? rowsPerColumn : 0);
          list.setTableNavigation(!columns.hidden);
          for (const button of viewButtons) button.setAttribute('aria-pressed',String(button.dataset.fileView === chooser.view));
          for (const button of sortButtons) {
            const primary = chooser.sortKeys[0];
            button.dataset.direction = primary?.column === button.dataset.sort ? String(primary.direction) : '';
            if (button.dataset.direction) button.setAttribute('aria-description',primary.direction > 0 ? 'Ascending' : 'Descending');
            else button.removeAttribute('aria-description');
          }
        };
        const refreshViewSelection = () => refresh(Boolean(highlighted),
          highlighted?.directory ? pathFor(highlighted.name) : undefined);
        for (const button of viewButtons) button.onclick = () => afterRename(() => {
          if (chooser.view === button.dataset.fileView) return;
          chooser.view = button.dataset.fileView;
          repaintView();
          if (chooser.view === 'details' && !chooser.detailsShown) {
            chooser.detailsShown = true;
            refresh();
          } else refreshViewSelection();
        });
        for (const button of sortButtons) button.onclick = () => afterRename(() => {
          const column = button.dataset.sort, primary = chooser.sortKeys[0];
          const direction = primary?.column === column ? -primary.direction : 1;
          chooser.sortKeys = [{ column, direction }, ...chooser.sortKeys.filter(key=>key.column !== column)];
          repaintView();
          refreshViewSelection();
        });
        repaintView();
        const renameError = (message) => {
          const error = this.openDialog('Error Renaming File or Folder',
            '<p></p><div class="btns"><button>OK</button></div>');
          error.querySelector('p').textContent = message;
          const dismiss = () => { error.close(); error.remove(); files.focus(); };
          error.querySelector('form').onsubmit = event => { event.preventDefault(); dismiss(); };
          error.oncancel = event => { event.preventDefault(); dismiss(); };
          error.querySelector('.dialog-close').onclick = dismiss;
          error.querySelector('form button').focus();
        };
        const moveSavedPath = (path, destination, directory) => {
          const move = name => name === path || directory && name.startsWith(path + '/') ?
            destination + name.slice(path.length) : name;
          const fileKey = 'TextCollage.files';
          const oldFiles = localStorage.getItem(fileKey);
          const filesBefore = Object.entries(JSON.parse(oldFiles || '{}'));
          const nextFiles = Object.fromEntries(filesBefore.map(([name,data]) => [move(name),data]));
          const nextFolders = directory ? folders.map(move) : folders;
          const updateFiles = filesBefore.some(([name]) => move(name) !== name);
          if (updateFiles) localStorage.setItem(fileKey,JSON.stringify(nextFiles));
          try {
            if (directory) localStorage.setItem(folderKey,JSON.stringify(nextFolders));
          } catch (error) {
            if (updateFiles) localStorage.setItem(fileKey,oldFiles);
            throw error;
          }
          this.files = nextFiles;
          folders = nextFolders;
          timestamps = updateFileTimestamps(values => {
            for (const [name,value] of Object.entries(values)) {
              const moved = move(name);
              if (moved === name) continue;
              values[moved] = value;
              delete values[name];
            }
            values[currentDirectory] = Date.now();
          });
          refreshDirectories(currentDirectory);
        };
        const finishRename = (commit, focusFiles) => {
          if (folderWrite) return folderWrite;
          if (!editing) return true;
          const { path, input, directory, placeholder } = editing;
          editing = null;
          const previousFolder = highlighted?.directory ? pathFor(highlighted.name) : path;
          const name = input.value.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
          const destination = path.slice(0,path.lastIndexOf('/') + 1) + name;
          const original = path.split('/').pop();
          const invalid = !name || name === '.' || name === '..' || name.includes('/') ||
            name.includes('\0') || (windowsFileNames || placeholder) && name.includes('\\');
          const conflictMessage = `Cannot rename ${original}: A file with the name you specified already exists. Specify a different file name.`;
          if (placeholder) {
            const parent = currentDirectory, folder = local;
            const rename = commit && destination !== path;
            input.readOnly = true;
            folderWrite = (async () => {
              let result, failure;
              try {
                result = await createLocalSaveDirectory(folder,parent,original,rename && !invalid ? name : undefined,windowsFileNames);
              } catch (error) { failure = error; }
              folder.entries = folder.entries.filter(entry => entry !== placeholder);
              let message = null;
              if (rename && invalid) message = 'Cannot rename ' + original;
              else if (result?.conflict) message = conflictMessage;
              if (dialog.open) {
                refreshDirectories(parent);
                refresh(false,message ? previousFolder : result?.path);
                if (focusFiles) files.focus();
                if (failure) this.showException(failure);
                else if (message) renameError(message);
              }
              return !message && !failure;
            })().finally(() => { folderWrite = undefined; });
            return folderWrite;
          }
          let renamed = path;
          let message, failure;
          if (commit && destination !== path) {
            try {
              folders = readFolders();
              this.files = JSON.parse(localStorage.getItem('TextCollage.files') || '{}');
              if (invalid) {
                message = 'Cannot rename ' + original;
              } else if (existingPath(destination) || directory && entries().some(entry =>
                comparisonKey(entry.name).startsWith(comparisonKey(destination) + '/'))) {
                message = conflictMessage;
              } else if (directory ? folders.includes(path) : Object.hasOwn(this.files,path)) {
                moveSavedPath(path,destination,directory);
                renamed = destination;
                if (!directory) {
                  selected = renamed;
                  nameField.value = name;
                }
              } else {
                message = 'Cannot rename ' + original;
              }
            } catch (error) { failure = error; }
          }
          refresh(!directory,directory ? message ? previousFolder : renamed : undefined);
          if (focusFiles) files.focus();
          if (message) renameError(message);
          if (failure) this.showException(failure);
          return !message && !failure;
        };
        const afterRename = (action, rejected) => {
          const proceed = allowed => {
            if (!dialog.open) return;
            if (allowed) action();
            else rejected?.();
          };
          const result = finishRename(true,false);
          if (typeof result === 'boolean') proceed(result);
          else result.then(proceed);
        };
        const beginRename = (path, directory, option, placeholder) => {
          const input = document.createElement('input');
          input.className = directory ? 'folder-name' : 'file-rename';
          input.setAttribute('aria-label',directory ? 'Folder name' : 'File name');
          input.value = path.split('/').pop();
          editing = { path, input, directory, placeholder };
          (option.querySelector('.file-name') ?? option).replaceChildren(input);
          option.setAttribute('aria-label',directory ? input.value + '/' : input.value);
          input.focus();
          input.select();
          input.onclick = input.ondblclick = event => event.stopPropagation();
          input.onblur = () => {
            setTimeout(() => {
              if (editing?.input === input && dialog.open) finishRename(true,false);
            },0);
          };
          input.onkeydown = event => {
            event.stopPropagation();
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            event.preventDefault();
            finishRename(event.key === 'Enter',true);
          };
        };
        files.addEventListener('keydown',event => {
          if (local || event.key !== 'F2' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !highlighted) return;
          const { name, directory } = highlighted;
          const path = pathFor(name);
          if (directory ? !folders.includes(path) : !Object.hasOwn(this.files,path)) return;
          const option = files.querySelector('[aria-selected=true]');
          if (!option) return;
          event.preventDefault();
          beginRename(path,directory,option);
        });
        createFolder.onclick = () => afterRename(() => {
          if (choose.disabled) return;
          try {
            if (!local) folders = readFolders();
            const previousFolder = highlighted?.directory ? pathFor(highlighted.name) : null;
            const path = pathFor(newFolderName(name => existingPath(pathFor(name)),windowsFileNames));
            const placeholder = local ? {name:path,directory:true} : undefined;
            if (placeholder) local.entries.push(placeholder);
            else storeNewFolder(path);
            selected = null;
            const items = refresh(false,previousFolder ?? path);
            const index = items.findIndex(entry => entry.directory && pathFor(entry.name) === path);
            beginRename(path,true,files.children[index],placeholder);
          } catch (error) { this.showException(error); }
        });
        const applyFilter = () => afterRename(() => {
          // JFileChooser clears an excluded selected file, but leaves the
          // filename editor text in place. Cancel then has no file to save.
          if (selected !== null && filters[fileType.selectedIndex]?.accept(selected) === false) selected = null;
          refresh();
        });
        fileType.onchange = applyFilter;
        const resetGlob = () => {
          if (chooser.previousFilter === undefined) return;
          if (filters[fileType.selectedIndex] === chooser.glob) {
            const index = fileType.selectedIndex;
            fileType.selectedIndex = filters.indexOf(chooser.previousFilter);
            filters.splice(index, 1);
            fileType.remove(index);
            applyFilter();
          }
          chooser.previousFilter = undefined;
        };
        const applyGlob = (pattern, parent) => {
          const match = compileFileGlob(pattern, windowsFileNames);
          if (!match) return false;
          if (directories().includes(parent) && directoryField.value !== parent) navigate(parent);
          // Swing reuses one glob filter, even if Cancel left its option in the combo.
          const glob = chooser.glob ??= {};
          const chosen = filters[fileType.selectedIndex];
          if (chosen !== glob) chooser.previousFilter = chosen;
          glob.getDescription = () => pattern;
          glob.accept = path => match(path.split('/').pop());
          if (!filters.includes(glob)) {
            filters.push(glob);
            fileType.add(new Option(pattern));
          }
          fileType.selectedIndex = filters.indexOf(glob);
          fileType.options[fileType.selectedIndex].textContent = pattern;
          applyFilter();
          return true;
        };
        const done = (value) => afterRename(() => {
          chooser.filename = nameField.value;
          dialog.close(); dialog.remove(); this.drawFrame1.repaint(); resolve(value);
        });
        nameField.onfocus = () => {
          // Swing clears the visible list selection while retaining the committed file.
          markHighlight(null);
          list.clearSelection();
        };
        nameField.oninput = () => { markHighlight(null); };
        form.onsubmit = (event) => {
          event.preventDefault();
          if (choose.disabled) return;
          afterRename(submitName);
        };
        const submitName = () => {
          if (highlighted?.directory) { navigate(pathFor(highlighted.name), true); return; }
          const name = nameField.value.replace(/[\x00-\x20]+$/, '');
          if (!name) { resetGlob(); return; }
          if (name.includes('\0')) { this.showException(new Error('Invalid file path')); return; }
          const draft = pathFor(name);
          if (draft === null) { this.showException(new Error('Choose a path inside the selected folder.')); return; }
          const lastSlash = draft.lastIndexOf('/');
          const existing = existingPath(draft);
          if (existing === undefined && isFileGlob(name, windowsFileNames)) {
            const parent = lastSlash < 0 ? '.' : draft.slice(0,lastSlash);
            const directory = existingPath(parent) ?? parent;
            if (applyGlob(draft.slice(lastSlash + 1), directory)) return;
          }
          resetGlob();
          let path = (existing ?? draft) || '.';
          if (local && existing === undefined && lastSlash >= 0) {
            const parent = existingPath(path.slice(0,lastSlash));
            if (parent) path = parent + path.slice(lastSlash);
          }
          if (directories().includes(path)) navigate(path);
          else {
            nameField.value = path.split('/').pop();
            done(path);
          }
        };
        q('.cancel').onclick = () => done(selected);
        q('.dialog-close').onclick = () => done(selected);
        dialog.oncancel = (event) => { event.preventDefault(); done(selected); };
        const showDestination = () => {
          destination.value = local?.root.name ?? 'Downloads';
          fallback.hidden = !local;
        };
        const switchDestination = (folder, retainSelection = false) => {
          this.localSaveFolder = local = folder;
          if (!retainSelection) selected = null;
          currentDirectory = '.';
          refreshDirectories();
          showDestination();
          refresh(Boolean(selected));
          nameField.focus();
        };
        q('.save-destination').hidden = typeof window.showDirectoryPicker !== 'function';
        showDestination();
        choose.onclick = async () => {
          const result = finishRename(true,false);
          if ((result !== true && !await result) || !dialog.open) return;
          choose.disabled = fallback.disabled = true;
          try {
            const startIn = local?.directories.get(currentDirectory);
            const root = await window.showDirectoryPicker({id:'textcollage-output',mode:'readwrite',...(startIn ? {startIn} : {})});
            if (!dialog.open) return;
            const folder = await scanSaveFolder(root);
            const same = local ? await local.root.isSameEntry(root) : false;
            if (dialog.open) switchDestination(folder,same);
          } catch (error) {
            if (dialog.open && error.name !== 'AbortError') this.showException(error);
          } finally {
            choose.disabled = fallback.disabled = false;
          }
        };
        fallback.onclick = () => afterRename(() => switchDestination(null));
        applyFilter();
      });
    } catch (error) { this.showException(error); return null; }
  }

  // zobrazeni vykreslovaciho okna
  jMenuFileChart_actionPerformed() { this.drawFrame1.show(); }

  // reset
  jButton3_actionPerformed() {
    this.drawFrame1.initObjs(this.drawFrame1.numobjs);
    this.drawFrame1.repaint();
  }

  // JColorChooser.showDialog(...) -> Color or null (cancel)
  async jButton5_actionPerformed() {
    try {
      this.drawFrame1.col = await this.showColorDialog('choose color', this.drawFrame1.col);
      this.drawFrame1.repaint();
    } catch (error) { this.showException(error); }
  }
  async jButton2_actionPerformed() {
    try {
      this.drawFrame1.bgcol = await this.showColorDialog('choose color', this.drawFrame1.bgcol);
      this.drawFrame1.repaint();
    } catch (error) { this.showException(error); }
  }

  async showColorDialog(title, initial) {
    if (!this.swatches) {
      const response = await fetch(new URL('./swing-swatches.json', import.meta.url));
      if (!response.ok) throw new Error('java.io.IOException: ' + response.status);
      this.swatches = await response.json();
    }
    return new Promise((resolve) => {
      const original = initial ?? new Color(255, 255, 255);
      let cur = original;
      const modelTabs = [['swatches', 'Swatches'], ['HSV', 'HSV'], ['HSL', 'HSL'], ['RGB', 'RGB'], ['CMYK', 'CMYK']];
      const panels = new Map();
      const dialog = this.openDialog(title, `
        <div class="tabs" role="tablist" aria-label="Color model">
          ${modelTabs.map(([id, name]) => `<button type="button" role="tab" data-tab="${id}">${name}</button>`).join('')}
        </div>
        <div class="colorpanel swatches" role="tabpanel"><div class="palette"></div><div>Recent:<div class="recent"></div></div></div>
        <div class="colorpanel color-model" role="tabpanel" hidden></div>
        <fieldset class="preview"><legend>Preview</legend><div class="sw">Sample Text  Sample Text</div></fieldset>
        <div class="btns"><button type="submit" class="ok">OK</button><button type="button" class="cancel">Cancel</button><button type="button" class="reset">Reset</button></div>`);
      const q = (selector) => dialog.querySelector(selector);
      const updatePreview = () => {
        const sample = q('.sw');
        sample.style.color = sample.style.borderColor = `rgba(${cur.r},${cur.g},${cur.b},${cur.a / 255})`;
      };
      const done = (value) => { dialog.close(); dialog.remove(); resolve(value); };
      // showDialog creates a fresh chooser on every invocation, including its recent-colour panel.
      const recent = Array.from({ length: 35 }, () => new Color(238, 238, 238));
      const palette = q('.swatches');
      const pick = color => { cur = color; updatePreview(); };
      const swatchGrid = (grid, colors, columns, select) => {
        const cells = colors.map(() => {
          const button = document.createElement('button');
          button.type = 'button';
          return button;
        });
        const refresh = () => cells.forEach((button,index) => {
          const {r,g,b} = colors[index];
          button.style.background = `rgb(${r}, ${g}, ${b})`;
          button.setAttribute('aria-label', `${r}, ${g}, ${b}`);
        });
        grid.append(...cells);
        bindSwingSwatches(grid, columns, index => select(colors[index]));
        refresh();
        return refresh;
      };
      const refreshRecent = swatchGrid(q('.recent'), recent, 5, pick);
      swatchGrid(q('.palette'), this.swatches.map(hex => Color.fromRGB(parseInt(hex.slice(1),16))), 31, color => {
        pick(color);recent.unshift(color);recent.pop();refreshRecent();
      });
      const tabs = [...dialog.querySelectorAll('[data-tab]')];
      const editor = q('.color-model');
      let activeTab = 0;
      const activePanel = () => activeTab===0 ? palette : editor;
      const update = () => {
        tabs.forEach((tab,index) => {
          tab.setAttribute('aria-selected', String(index===activeTab));
          tab.tabIndex = index===activeTab ? 0 : -1;
        });
        const model = tabs[activeTab].dataset.tab;
        palette.hidden = activeTab!==0;
        editor.hidden = activeTab===0;
        editor.replaceChildren();
        updatePreview();
        if (!editor.hidden) mountModelEditor(editor, {
          tab: model, color: [cur.r, cur.g, cur.b, cur.a], panels,
          onColor: rgba => pick(new Color(...rgba)),
          onAccept: () => done(cur),
        });
      };
      const selectTab = (index,enterPanel=false) => {
        if (editor.contains(document.activeElement)) document.activeElement.blur();
        activeTab=index;
        update();
        (enterPanel ? chooserFields(activePanel())[0] : tabs[index]).focus();
      };
      tabs.forEach((tab,index) => {tab.onclick=()=>selectTab(index);});
      const ok=q('.ok'),cancel=q('.cancel'),reset=q('.reset');
      q('form').onsubmit = (event) => { event.preventDefault(); done(cur); };
      cancel.onclick = () => done(null);
      reset.onclick = () => { cur=original;update(); };
      const close=q('.dialog-close');
      close.tabIndex=-1;
      close.onclick = () => done(null);
      dialog.oncancel = (event) => { event.preventDefault(); done(null); };
      let defaultPressed=false;
      dialog.onkeydown=event=>{
        if(event.defaultPrevented||event.isComposing||event.metaKey)return;
        if(event.altKey){
          if(!event.ctrlKey&&!event.shiftKey&&event.key.toLowerCase()==='r'){
            event.preventDefault();reset.focus();reset.click();
          }
          return;
        }
        if(event.key==='Enter'){
          event.preventDefault();
          if(!event.repeat)defaultPressed=!event.ctrlKey&&!event.shiftKey;
        }else{
          swingChooserFocus(event,{tabs,index:activeTab,panel:activePanel(),buttons:[ok,cancel,reset],selectTab});
        }
      };
      dialog.onkeyup=event=>{
        if(event.key==='Enter'&&defaultPressed){defaultPressed=false;done(cur);}
      };
      selectTab(0);
    });
  }

  // pocet objektu (both listeners do the same)
  jSlider1_propertyChange() {
    this.label8.textContent = '' + floatToString(Math.fround(this.jSlider1.valueAsNumber) / this.NUMOBJS_DIVIDER);
    this.drawFrame1.initObjs(Math.trunc(this.jSlider1.valueAsNumber / this.NUMOBJS_DIVIDER));
  }
  jSlider1_stateChanged() {
    this.label8.textContent = '' + floatToString(Math.fround(this.jSlider1.valueAsNumber) / this.NUMOBJS_DIVIDER);
    this.drawFrame1.initObjs(Math.trunc(this.jSlider1.valueAsNumber / this.NUMOBJS_DIVIDER));
  }

  // styl pisma
  jComboStyle_actionPerformed() {
    this.drawFrame1.currentStyle = this.fontStyleInt[this.styleCombo.selectedIndex];
    this.drawFrame1.currentStyleString = this.styleCombo.value;
  }
  // font pisma
  jComboFont_actionPerformed() { this.drawFrame1.currentFont = this.fontCombo.value; }
  // kvalita (combo is not reachable in the UI)
  jComboQuality_actionPerformed() {
    this.drawFrame1.quality = (this.qualityCombo.getSelectedItem().localeCompare('high quality') === 0) ? 0 : 1;
  }
  // format vystupu: original bug - tests qualityCombo's item against "png" (never equal) -> always 1 (jpg)
  jComboFormat_actionPerformed() {
    this.drawFrame1.format = (this.qualityCombo.getSelectedItem() === 'png') ? 0 : 1;
  }
}
