import { Rollage } from './Rollage.js';
import { Template } from './Template.js';
import { ImageViewer } from './ImageViewer.js';
import { AlertDialog, frame } from './AlertDialog.js';
import { AboutDialog } from './AboutDialog.js';
import { parseIntJava, percent } from './Java.js';
import { SourceListScroll } from './SourceList.js';
import { TemplateChoice } from './TemplateChoice.js';
import { AwtMenuBar } from './AwtMenuBar.js';
import { awtFileFilter } from './AwtFileFilter.js';
import { awtSaveFileList } from './AwtSaveFileList.js';

export class RollageUI extends Rollage {
  constructor(root) {
    super();
    this.root = root;
    this.pendingActions = null;
    this.savedNames = new Set();
    const { element, bar, caption, close } = frame('Rollage');
    this.element = element; this.caption = caption;
    this.windowOrder = 10;
    element.tabIndex = -1;
    root.append(element);
    element.addEventListener('pointerdown', event => {
      if (event.button === 0) this.raiseWindow(element);
    }, { capture: true });
    bar.addEventListener('pointerdown', event => {
      if (event.button === 0 && !event.target.closest('button')) element.focus({ preventScroll: true });
    });
    close.onclick = () => this.enqueue(() => this.exit());
  }
  async init() {
    this.menuBar = new AwtMenuBar(this.element, [
      ['File', 'Exit', () => this.enqueue(() => this.exit())],
      ['Help', 'About ...', () => this.enqueue(() => this.showAbout())],
    ]);
    this.element.append(this.menuBar.element);
    await this.loadTemplates();
    this.progress.element = document.createElement('div');
    this.progress.element.className = 'progress';
    this.progress.element.setAttribute('role', 'progressbar');
    this.progress.element.innerHTML = '<span></span><b>0 %</b>';
    this.element.append(this.progress.element);
    this.phase1FileDialog = this.fileInput('Open Image', file => this.phase1AddImage(file));
    this.phase3FileDialog = this.fileInput('Open Template', file => this.phase3SetTemplate(file));
    this.panels = [];
    for (let phase = 1; phase <= 4; phase++) {
      const panel = document.createElement('div'); panel.className = 'phase'; panel.hidden = true;
      this.panels[phase] = panel; this.element.append(panel);
      this.button(phase, `phase${phase}BtnPrev`, '<<< Prev', 40, 330, 70, 30, () => this.changePhase(phase - 1));
      this.button(phase, `phase${phase}BtnNext`, 'Next >>>', 140, 330, 70, 30, () => this.changePhase(phase + 1));
    }
    this.phase1BtnPrev.disabled = this.phase4BtnNext.disabled = true;
    this.button(1, 'phase1BtnOpenFile', 'Open Image ...', 65, 50, 120, 20, () => this.phase1FileDialog.click(), { opensPicker: true });
    this.phase1LstImages = document.createElement('select'); this.phase1LstImages.size = 10;
    this.phase1LstImages.id = 'phase1LstImages';
    this.phase1LstImages.className = 'source-list';
    this.phase1LstImages.setAttribute('aria-label', 'Images');
    const sourceListFrame = document.createElement('div');
    sourceListFrame.className = 'source-list-frame';
    sourceListFrame.append(this.phase1LstImages);
    this.place(1, sourceListFrame, 20, 80, 170, 200);
    this.sourceListScroll = new SourceListScroll(sourceListFrame, this.phase1LstImages);
    this.button(1, 'phase1BtnMoveUp', '  ^  ', 200, 80, 40, 30, () => this.phase1MoveItemUp());
    this.button(1, 'phase1BtnMoveDown', '  v  ', 200, 135, 40, 30, () => this.phase1MoveItemDown());
    this.button(1, 'phase1BtnView', 'View', 200, 190, 40, 30, () => this.phase1ViewItem());
    this.button(1, 'phase1BtnDelete', '  X  ', 200, 245, 40, 30, () => this.phase1RemoveItem());
    this.text(2, 'phase2TxtWidth', '', 150, 50, 56, 'Segment width (px)');
    this.text(2, 'phase2TxtHeight', '', 150, 75, 56, 'Segment height (px)');
    this.shiftControls(2);
    this.phase2ChTemplates = document.createElement('select');
    this.phase2ChTemplates.id = 'phase2ChTemplates';
    this.phase2ChTemplates.setAttribute('aria-label', 'Segment template');
    for (const t of this.templates) this.phase2ChTemplates.add(new Option(t.source));
    this.place(2, this.phase2ChTemplates, 100, 230, 100, 23);
    this.templateChoice = new TemplateChoice(this.phase2ChTemplates, this.panels[2]);
    for (const [i, label, x, y, name] of [[0, 'V-stripes', 20, 270, 'VStripes'], [1, 'H-stripes', 90, 270, 'HStripes'], [2, 'Squares', 160, 270, 'Squares'], [3, 'Bricks', 55, 290, 'Bricks'], [4, 'Hexagons', 125, 290, 'Hexagons']]) {
      this.button(2, `phase2Btn${name}`, label, x, y, 70, 20, () => this.phase2Usual(i));
    }
    this.shiftControls(3);
    this.radio('phase3ChbTemplate', 'Template', 'method', false, 50, 165);
    this.button(3, 'phase3BtnTemplate', '<none>', 70, 190, 100, 20, () => this.phase3FileDialog.click(), { opensPicker: true });
    this.radio('phase3ChbTemplNB', 'Nearest Brightness', 'templateMethod', true, 80, 210);
    this.radio('phase3ChbTemplNC', 'Nearest Color', 'templateMethod', false, 80, 230);
    this.radio('phase3ChbZigZag', 'Zig - Zag', 'method', false, 50, 250);
    this.radio('phase3ChbRandom', 'Random', 'method', true, 50, 270);
    this.radio('phase3ChbCustom1', 'Custom', 'method', false, 50, 290);
    this.text(3, 'phase3TxtTemplW', '', 170, 190, 30, 'Template width');
    this.text(3, 'phase3TxtTemplH', '', 200, 190, 30, 'Template height');
    this.button(4, 'phase4BtnViewImage', 'View Image', 75, 60, 100, 40, () => this.showViewer(this.outImage));
    this.button(4, 'phase4BtnSaveImage', 'Save Image', 75, 120, 100, 40, () => this.phase4SaveImage());
    for (const panel of this.panels.slice(1)) this.bindPhaseKeys(panel);
    this.phase1();
  }
  place(phase, element, x, y, width, height = 21) {
    element.style.left = `${x}px`; element.style.top = `${y}px`;
    if (width !== undefined) element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    this.panels[phase].append(element);
    return element;
  }
  button(phase, name, label, x, y, w, h, action, { opensPicker = false } = {}) {
    const button = document.createElement('button'); button.id = name; button.textContent = label;
    // Native file pickers must still open inside the user gesture.
    button.onclick = () => opensPicker ? this.act(action) : this.enqueue(action);
    this[name] = this.place(phase, button, x, y, w, h);
  }
  text(phase, name, value, x, y, w, label) {
    const input = document.createElement('input'); input.type = 'text'; input.id = name; input.value = value;
    input.setAttribute('aria-label', label); this[name] = this.place(phase, input, x, y, w);
    if (label === 'Segment width (px)' || label === 'Segment height (px)') this.label(phase, label, 30, y, name);
  }
  label(phase, text, x, y, forId) {
    const label = document.createElement('label'); label.textContent = text;
    if (forId) label.htmlFor = forId;
    this.place(phase, label, x, y);
  }
  shiftControls(phase) {
    const start = phase === 2 ? 110 : 50;
    this.text(phase, `phase${phase}TxtXShift`, phase === 2 ? '100' : '', 150, start, 56, 'Shift in X-axe (%)');
    this.text(phase, `phase${phase}TxtYShift`, phase === 2 ? '100' : '', 150, start + 25, 56, 'Shift in Y-axe (%)');
    this.text(phase, `phase${phase}TxtNRows`, phase === 2 ? '0' : '', 100, start + 60, 30, 'Shift next rows');
    this.text(phase, `phase${phase}TxtMoveSeg`, phase === 2 ? '0' : '', 60, start + 85, 50, '% of segment width');
    this.label(phase, 'Shift in X-axe (%)', 30, start, `phase${phase}TxtXShift`);
    this.label(phase, 'Shift in Y-axe (%)', 30, start + 25, `phase${phase}TxtYShift`);
    this.label(phase, 'Shift next', 50, start + 60, `phase${phase}TxtNRows`);
    this.label(phase, 'rows', 140, start + 60);
    this.label(phase, 'by', 40, start + 85, `phase${phase}TxtMoveSeg`);
    this.label(phase, '% of segment width', 115, start + 85);
  }
  radio(name, text, group, checked, x, y) {
    const label = document.createElement('label'); label.className = 'radio';
    const input = document.createElement('input'); input.type = 'radio'; input.name = group;
    input.id = name; input.value = text; input.checked = checked;
    label.append(input, document.createTextNode(text)); this[name] = input;
    this.place(3, label, x, y, undefined, 20);
  }
  bindPhaseKeys(panel) {
    panel.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const { key, target } = event;
      if (key === 'Tab') {
        // AWT traverses components in insertion order, including every
        // unchecked Checkbox. HTML only tabs to the checked group member.
        const order = Array.from(panel.querySelectorAll('button:enabled, input:enabled, select:enabled'));
        const index = order.indexOf(target);
        if (index < 0) return;
        event.preventDefault();
        const direction = event.shiftKey ? -1 : 1;
        order[(index + order.length + direction) % order.length].focus({ preventScroll: true });
        return;
      }
      const radio = target.matches('input[type=radio]');
      if (!radio && !target.matches('button')) return;
      if (key === 'Enter' || (radio && key.startsWith('Arrow'))) {
        event.preventDefault();
      }
    });
  }
  fileInput(title, action) {
    const input = document.createElement('input'); input.type = 'file'; input.hidden = true;
    input.setAttribute('aria-label', title); this.root.append(input);
    input.onchange = () => {
      const file = input.files[0];
      if (file) this.enqueue(() => action(file));
      input.value = '';
    };
    return input;
  }
  enqueue(action) {
    // The AWT listener finishes the read and any modal dialog before
    // processing the next wizard action.
    const previous = this.pendingActions;
    const pending = previous ? previous.then(() => this.act(action)) : this.act(action);
    this.pendingActions = pending;
    const clear = () => { if (this.pendingActions === pending) this.pendingActions = null; };
    pending.then(clear, clear);
    return pending;
  }
  async act(action) {
    try { await action(); }
    catch (e) { await this.alert(e.message || String(e)); }
  }
  showPhase(phase, title) {
    if (phase !== 2) this.templateChoice.close();
    if (phase !== 1) {
      this.sourceListScroll.end();
      this.sourceListScroll.settleOrigin();
    }
    document.title = title; this.caption.textContent = title;
    for (let i = 1; i <= 4; i++) this.panels[i].hidden = i !== phase;
    this.progress.paint();
  }
  changePhase(phase) {
    if (phase === 2 && this.myImages.length === 0) {
      return this.alert('               No image selected               ');
    }
    try { return this[`phase${phase}`](); }
    catch (error) {
      // The AWT event thread reports uncaught transition failures while the
      // current controls stay available for editing and another attempt.
      console.warn(error);
    }
  }
  phase1() {
    this.phase = 1; this.showPhase(1, 'Rollage - [1] Image loading');
    // Reattaching the AWT list keeps the selected item but resets its scroll.
    this.sourceListScroll.reset();
  }
  async phase1AddImage(file) {
    const myImg = await this.loadImage(file);
    if (!myImg) return this.alert('          Unknown image type.         ');
    myImg.source = file.name; this.myImages.push(myImg); this.phase1UpdateList();
  }
  phase1UpdateList(selected = -1) {
    this.phase1LstImages.replaceChildren();
    for (let i = 0; i < this.myImages.length; i++) {
      const mi = this.myImages[i];
      this.phase1LstImages.add(new Option(`${i + 1}.  ${mi.getSource()}  [${mi.width}:${mi.height}]`));
    }
    this.sourceListScroll.reset();
    this.phase1LstImages.selectedIndex = selected;
    this.phase1LstImages.scrollTop = 0;
  }
  phase1MoveItemUp() {
    const index = this.phase1LstImages.selectedIndex;
    if (index === -1 || index === 0) return;
    const mi = this.myImages.splice(index, 1)[0]; this.myImages.splice(index - 1, 0, mi);
    this.phase1UpdateList(index - 1);
  }
  phase1MoveItemDown() {
    const index = this.phase1LstImages.selectedIndex;
    if (index === -1 || index === this.myImages.length - 1) return;
    const mi = this.myImages.splice(index, 1)[0]; this.myImages.splice(index + 1, 0, mi);
    this.phase1UpdateList(index + 1);
  }
  phase1RemoveItem() {
    const index = this.phase1LstImages.selectedIndex;
    if (index === -1) return;
    this.myImages.splice(index, 1); this.phase1UpdateList();
  }
  phase1ViewItem() {
    const index = this.phase1LstImages.selectedIndex;
    if (index === -1) return;
    this.showViewer(this.myImages[index]);
  }
  showViewer(image) { new ImageViewer(image, element => this.raiseWindow(element)); }
  raiseWindow(element) { element.style.zIndex = String(++this.windowOrder); }
  phase2() { this.phase = 2; this.showPhase(2, 'Rollage - [2] Decomposition'); }
  phase3() {
    this.phase = 3; this.caption.textContent = document.title = 'Rollage - [3] Composition';
    let width, height, xShift, yShift, nRows, moveSeg;
    try {
      width = parseIntJava(this.phase2TxtWidth.value); height = parseIntJava(this.phase2TxtHeight.value);
      xShift = percent(this.phase2TxtXShift.value); yShift = percent(this.phase2TxtYShift.value);
      nRows = parseIntJava(this.phase2TxtNRows.value); moveSeg = percent(this.phase2TxtMoveSeg.value);
    } catch { return this.alert('Wrong input values. Try again.'); }
    const t = this.templates[this.phase2ChTemplates.selectedIndex];
    this.cutSegments(width, height, xShift, yShift, nRows, moveSeg, t);
    this.segmentWidth = width; this.segmentHeight = height;
    this.showPhase(3, 'Rollage - [3] Composition');
    for (const suffix of ['XShift', 'YShift', 'NRows', 'MoveSeg']) this[`phase3Txt${suffix}`].value = this[`phase2Txt${suffix}`].value;
  }
  async phase3SetTemplate(file) {
    const mi = await this.loadImage(file);
    // The AWT listener aborts before changing the template or showing a dialog.
    if (!mi) return;
    this.phase3Template = new Template(mi);
    this.phase3TxtTemplW.value = String(mi.width); this.phase3TxtTemplH.value = String(mi.height);
    this.phase3BtnTemplate.textContent = `< ${file.name} >`;
    this.phase3ChbTemplate.checked = true;
  }
  phase4() {
    this.phase = 4; this.caption.textContent = document.title = 'Rollage - [4] Output';
    let xShift, yShift, nRows, moveSeg, chbLabel, chbTemplLabel;
    try {
      xShift = percent(this.phase3TxtXShift.value); yShift = percent(this.phase3TxtYShift.value);
      nRows = parseIntJava(this.phase3TxtNRows.value); moveSeg = percent(this.phase3TxtMoveSeg.value);
      chbLabel = this.element.querySelector('input[name=method]:checked').value;
      chbTemplLabel = this.element.querySelector('input[name=templateMethod]:checked').value;
    } catch { return this.alert('Wrong input values. Try again.'); }
    if (chbLabel === 'Template') {
      try {
        this.phase4Template(xShift, yShift, nRows, moveSeg, this.phase3Template, parseIntJava(this.phase3TxtTemplW.value), parseIntJava(this.phase3TxtTemplH.value), chbTemplLabel);
      } catch { return this.alert('Wrong input values. Try again.'); }
    }
    if (chbLabel === 'Zig - Zag') this.phase4ZigZag(xShift, yShift, nRows, moveSeg);
    if (chbLabel === 'Random') this.phase4Random(xShift, yShift, nRows, moveSeg);
    if (chbLabel === 'Custom') this.phase4Custom1(xShift, yShift, nRows, moveSeg);
    this.showPhase(4, 'Rollage - [4] Output');
  }
  phase2Usual(sw) {
    if (sw === 0) this.phase2TxtHeight.value = String(this.getMinImageHeight());
    if (sw === 1) this.phase2TxtWidth.value = String(this.getMinImageWidth());
    if (sw === 2) this.phase2TxtHeight.value = this.phase2TxtWidth.value;
    this.phase2TxtXShift.value = '100';
    this.phase2TxtYShift.value = sw === 4 ? '75' : '100';
    this.phase2TxtNRows.value = sw >= 3 ? '1' : '0';
    this.phase2TxtMoveSeg.value = sw >= 3 ? '50' : '0';
  }
  phase4SaveImage() {
    const dt = new Date();
    const date = `${dt.getMonth() + 1}-${dt.getDate()}_${dt.getHours()}-${dt.getMinutes()}-${dt.getSeconds()}`;
    const dialog = document.createElement('dialog'); dialog.className = 'save';
    const { element, close } = frame('Save Image');
    const form = document.createElement('form');
    const label = document.createElement('label'); label.textContent = 'File:';
    const suggested = `RLG_${date}.ppm`;
    const input = document.createElement('input'); input.value = this.saveSelection ?? suggested;
    input.autofocus = true;
    input.setAttribute('aria-label', 'File name'); label.append(input);
    const filterLabel = document.createElement('label'); filterLabel.textContent = 'Filter:';
    const filter = document.createElement('input'); filter.type = 'text'; filter.value = '*';
    filter.setAttribute('aria-label', 'Filter'); filterLabel.append(filter);
    const files = document.createElement('div'); files.id = 'save-file-list';
    files.setAttribute('aria-label', 'Files');
    const save = document.createElement('button'); save.type = 'submit'; save.textContent = 'Save';
    const apply = document.createElement('button'); apply.type = 'button'; apply.textContent = 'Filter';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    const fileList = awtSaveFileList(files, {
      onSelect: name => { input.value = name; },
      onApprove: name => {
        input.value = name;
        form.requestSubmit(save);
      }
    });
    const refresh = matches => {
      const names = [...this.savedNames].filter(matches).sort();
      fileList.replace(names);
      return names.length;
    };
    refresh(() => true);
    apply.onclick = () => {
      filter.value ||= '*';
      input.value = suggested;
      let matches;
      try { matches = awtFileFilter(filter.value); }
      catch { return; }
      (refresh(matches) ? files : filter).focus();
    };
    filter.onkeydown = event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        apply.click();
      }
    };
    close.onclick = cancel.onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      const name = input.value;
      this.saveSelection = name.split('/').pop();
      dialog.close();
      if (!name) return;
      try {
        const bytes = this.saveImage(this.outImage, name, this.PPM);
        const url = URL.createObjectURL(new Blob([bytes], { type: 'image/x-portable-pixmap' }));
        const a = document.createElement('a'); a.href = url; a.download = name;
        try {
          a.click();
          this.savedNames.add(name);
        }
        finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
      } catch (error) {
        console.warn('Encode exception:', error);
      }
    };
    form.append(filterLabel, files, label, save, apply, cancel);
    element.append(form); dialog.append(element); document.body.append(dialog);
    const closed = new Promise(resolve => {
      dialog.addEventListener('close', () => {
        dialog.remove();
        resolve();
      }, { once: true });
    });
    dialog.showModal();
    return closed;
  }
  alert(text) { return new AlertDialog(this, text).closed; }
  showAbout() { return new AboutDialog(this).closed; }
  exit() {
    this.menuBar.dispose();
    this.templateChoice?.close();
    this.sourceListScroll?.end();
    this.sourceListScroll?.settleOrigin();
    for (const element of document.querySelectorAll('.window, dialog')) element.remove();
    this.root.replaceChildren();
  }
}
