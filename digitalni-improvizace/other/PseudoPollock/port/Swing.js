import { swatches } from './Swatches.js';
import { Color, JavaException, parseIntJava } from './Java.js';
import { bindSwingSwatches, chooserFields, mountModelEditor, swingChooserFocus } from '../../../../_runtime/swing-chooser-editor.mjs';
import { SpinnerNumberFormat } from '../../../../_runtime/java8-spinner-format.mjs';
import { swingNumberArrows } from '../../../../_runtime/swing-chooser-field.mjs';
import { pasteSwingField } from '../../../../_runtime/swing-field-paste.mjs';
import { swingTrack } from '../../../../_runtime/swing-track.mjs';

export class DefaultBoundedRangeModel {
  constructor(value, extent, min, max) {
    value |= 0; extent |= 0; min |= 0; max |= 0;
    if (max < min || value < min || ((value + extent) | 0) < value || ((value + extent) | 0) > max) {
      throw new JavaException('IllegalArgumentException', 'invalid range properties');
    }
    Object.assign(this, { value, extent, min, max });
  }
}
export class Widget {
  constructor(element, error) {
    this.element = element; this.onError = error; this.value = Number(element.value || 0);
    this.min = Number(element.min || 0); this.max = Number(element.max || 100); this.extent = 0;
    this.kind = element.type;
    this.selected = element.checked;
    if (this.kind === 'number') {
      if (element.ownerDocument) this.installSpinner();
      return;
    }
    if (this.kind === 'text') element.addEventListener('paste', pasteSwingField);
    element.addEventListener(this.kind === 'range' ? 'input' : 'change', () => {
      try {
        if (this.kind === 'checkbox') this.setSelected(element.checked);
        else if (this.kind === 'range') this.setValue(parseIntJava(element.value));
      } catch (e) { this.onError(e); }
    });
    if (this.kind === 'range' && element.ownerDocument) this.installSlider();
  }
  installSlider() {
    const input = this.element;
    const inverted = input.id === 'strokePSlider';
    const vertical = input.classList.contains('vertical');
    if (vertical) input.setAttribute('aria-orientation', 'vertical');
    swingTrack(input, {vertical, inverted});
    const direction = inverted ? -1 : 1;
    input.addEventListener('keydown', event => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || input.disabled) return;
      const block = Math.max(1, Math.trunc(((this.max - this.min) | 0) / 10));
      let value;
      switch (event.key) {
        case 'ArrowUp': case 'ArrowRight': value = this.value + direction; break;
        case 'ArrowDown': case 'ArrowLeft': value = this.value - direction; break;
        case 'PageUp': value = this.value + direction * block; break;
        case 'PageDown': value = this.value - direction * block; break;
        case 'Home': value = inverted ? this.max : this.min; break;
        case 'End': value = inverted ? this.min : this.max; break;
        default: return;
      }
      event.preventDefault();
      try { this.setValue(value); } catch (error) { this.onError(error); }
    });
  }
  installSpinner() {
    const input = this.element, doc = input.ownerDocument;
    this.spinnerFormatter = new SpinnerNumberFormat(doc.defaultView?.navigator.language);
    input.type = 'text';
    input.inputMode = 'decimal';
    input.setAttribute('role', 'spinbutton');
    this.renderSpinner();

    const commit = (reformat = false) => {
      if (this.spinnerEdited) {
        const parsed = this.spinnerFormatter.parse(input.value);
        if (parsed === null) {
          if (reformat) this.renderSpinner();
          return false;
        }
        // A same-value Enter commits without a model change event.
        // Leave the typed spelling visible until focus changes.
        this.spinnerEdited = false;
        this.setValue(parsed);
      }
      if (reformat) this.renderSpinner();
      return true;
    };
    const step = delta => {
      try {
        if (!input.disabled && commit()) this.setValue(this.value + delta);
      } catch (error) { this.onError(error); }
    };
    input.addEventListener('paste', pasteSwingField);
    input.addEventListener('input', () => { this.spinnerEdited = true; });
    input.addEventListener('focus', () => {
      if (!this.spinnerEdited) this.renderSpinner();
    });
    input.addEventListener('blur', () => {
      try { commit(true); }
      catch (error) { this.onError(error); }
    });
    input.addEventListener('keydown', event => {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'Escape' && this.spinnerEdited) {
        event.preventDefault();
        event.stopPropagation();
        this.renderSpinner();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        try {
          const previous = this.value;
          commit();
          if (this.value !== previous) input.setSelectionRange(0, 0);
        }
        catch (error) { this.onError(error); }
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        step(event.key === 'ArrowUp' ? 1 : -1);
      }
    });
    const label = input.getAttribute('aria-label') || input.labels?.[0]?.textContent.trim() || input.title || 'value';
    const parent = input.parentNode, after = input.nextSibling;
    const box = swingNumberArrows(input, label, step);
    box.classList.add('swing-spinner');
    parent.insertBefore(box, after);
    this.spinnerButtons = [...box.querySelectorAll('button')];
    this.spinnerButtons.forEach(button => { button.disabled = input.disabled; });
  }
  renderSpinner() {
    this.element.value = this.spinnerFormatter.format(this.value);
    this.element.setAttribute('aria-valuenow', this.value);
    this.spinnerEdited = false;
  }
  getValue() { return this.value; }
  setValue(v) {
    v |= 0;
    if (this.kind === 'range') v = Math.max(this.min, Math.min(this.max - this.extent, v));
    if (!this.spinnerFormatter) this.element.value = v;
    if (v === this.value) return;
    this.value = v;
    if (this.spinnerFormatter) this.renderSpinner();
    this.onChange?.();
  }
  setModel(model) {
    this.min = model.min; this.max = model.max; this.extent = model.extent; this.value = model.value;
    this.element.min = this.min; this.element.max = this.max - this.extent; this.element.value = this.value;
    this.onChange?.();
  }
  isSelected() { return this.selected; }
  setSelected(v) {
    this.element.checked = v;
    if (v === this.selected) return;
    this.selected = v; this.onItem?.();
  }
  setEnabled(v) {
    this.element.disabled = !v;
    this.spinnerButtons?.forEach(button => { button.disabled = !v; });
  }
  getText() { return this.element.value; }
  setText(v) { this.element.value = v; }
  setBackground(c) { this.background = c; this.element.style.backgroundColor = c.toCSS(); }
  getBackground() { return this.background; }
}
export class Combo {
  constructor(element, onItem, dispatch = action => action()) {
    this.element = element; this.onItem = onItem; this.selected = element.value;
    element.addEventListener('change', () => {
      const selected = element.value;
      dispatch(() => this.setSelectedItem(selected));
    });
  }
  addItem(s) {
    const option = document.createElement('option'); option.textContent = s; option.value = s;
    this.element.append(option);
  }
  getSelectedItem() { return this.selected; }
  setSelectedItem(s) {
    this.element.value = s;
    if (s === this.selected) return;
    this.selected = s;
    // JComboBox delivers both DESELECTED and SELECTED to the source's item listener.
    this.onItem(); this.onItem();
  }
}
export class Dimension {
  constructor(width, height) { Object.assign(this, { width, height }); }
  getWidth() { return this.width; }
  getHeight() { return this.height; }
}
let dialogOrder = 3;
export class Dialog {
  constructor(element) {
    this.element = element;
    const title = element.querySelector('h2');
    this.bindTitleDrag(title);
    title.querySelector('button').onclick = () => this.dispose();
    element.addEventListener('pointerdown', event => {
      if (event.button === 0) this.raise();
    }, {capture:true});
    if (!element.querySelector('[autofocus]')) return;
    element.addEventListener('keydown', event => {
      if (event.isComposing || event.defaultPrevented) return;
      if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) {
        // These Swing dialogs have no default button. Space activates the focused button.
        event.preventDefault();
      }
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
      const stops = [...element.querySelectorAll('input:enabled,button:enabled')]
        .filter(control => control.tabIndex >= 0);
      if (!stops.length) return;
      const current = stops.indexOf(event.target);
      const step = event.shiftKey ? -1 : 1;
      const next = current < 0 ? (event.shiftKey ? stops.length - 1 : 0)
        : (current + step + stops.length) % stops.length;
      event.preventDefault();
      stops[next].focus();
    });
  }
  raise() { this.element.style.zIndex = String(++dialogOrder); }
  bindTitleDrag(title) {
    let drag;
    title.classList.add('modeless-title');
    title.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
      const {left, top} = this.element.getBoundingClientRect();
      drag = {id:event.pointerId, x:event.clientX - left, y:event.clientY - top};
      if (!this.element.contains(document.activeElement))
        (this.element.querySelector('[autofocus]') || title.querySelector('button')).focus({preventScroll:true});
      title.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    title.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      const grip = title.offsetHeight;
      const left = Math.max(0, Math.min(event.clientX - drag.x, innerWidth - grip));
      const top = Math.max(0, Math.min(event.clientY - drag.y, innerHeight - grip));
      Object.assign(this.element.style, {
        position:'fixed', inset:'auto', margin:'0', left:`${left}px`, top:`${top}px`
      });
    });
    title.addEventListener('lostpointercapture', event => {
      if (event.pointerId === drag?.id) drag = null;
    });
  }
  setSize() {}
  setMinimumSize() {}
  setPreferredSize() {}
  setVisible(v) {
    if (!v) this.dispose();
    else {
      if (!this.element.open) {
        this.previousFocus = document.activeElement;
        this.element.show();
      }
      this.raise();
    }
  }
  dispose() {
    if (!this.element.open) return;
    const ownedFocus = this.element.contains(document.activeElement);
    if (ownedFocus) document.activeElement.blur();
    this.element.close();
    if (ownedFocus && this.previousFocus?.isConnected && !this.previousFocus.closest('dialog:not([open])'))
      this.previousFocus.focus({preventScroll:true});
  }
}
export function message(text, title = 'Message') {
  const dlg = document.getElementById('messageDialog');
  dlg.querySelector('.dialogTitle').textContent = title;
  dlg.querySelector('p').textContent = text;
  if (!dlg.open) dlg.showModal();
  return new Promise(resolve => dlg.addEventListener('close', resolve, {once:true}));
}
export function showException(e) { return message(`${e.name}${e.message ? ': ' + e.message : ''}`, 'Exception'); }
export async function chooseColor(title, initial) {
  const dlg = document.getElementById('colorDialog');
  dlg.querySelector('.dialogTitle').textContent = title;
  const palette=dlg.querySelector('[data-color-panel="swatches"]');
  const model=dlg.querySelector('[data-color-panel="model"]');
  const tabs=[...dlg.querySelectorAll('[data-color-tab]')],panels=new Map();
  const ok=dlg.querySelector('button[value="ok"]'),cancel=dlg.querySelector('button[value="cancel"]');
  const reset=dlg.querySelector('#colorReset');
  const accept=()=>dlg.close('ok');
  const toRGBA=c=>[c.getRed(),c.getGreen(),c.getBlue(),c.getAlpha()];
  let color=toRGBA(initial),activeTab=0;
  const activePanel=()=>activeTab===0?palette:model;
  const recent = Array(35).fill('#eeeeee');
  const preview=()=>document.getElementById('colorPreview').style.setProperty('--sample',new Color(...color).toCSS());
  const pick=hex=>{color=toRGBA(Color.fromHex(hex));preview();};
  function swatchGrid(id, colors, columns, select) {
    const grid=dlg.querySelector('#'+id);
    const cells=colors.map(()=>{
      const button=document.createElement('button');
      button.type='button';
      return button;
    });
    function refresh() {
      cells.forEach((cell,i)=>{
        cell.style.background=cell.title=cell.ariaLabel=colors[i];
      });
    }
    grid.replaceChildren(...cells);
    bindSwingSwatches(grid,columns,index=>select(colors[index]));
    refresh();
    return refresh;
  }
  function update(){
    const current=tabs[activeTab].dataset.colorTab;
    tabs.forEach((tab,index)=>{
      tab.tabIndex=index===activeTab?0:-1;
      tab.setAttribute('aria-selected',String(index===activeTab));
    });
    palette.hidden=activeTab!==0;
    model.hidden=activeTab===0;model.replaceChildren();
    preview();
    if(model.hidden)return;
    mountModelEditor(model,{
      tab:current,color,panels,
      numberId:label=>current==='RGB'?'color'+label:'color'+current+label,
      onColor:value=>{color=value;preview();},onAccept:accept
    });
  }
  function selectTab(index,enterPanel=false){
    if(model.contains(document.activeElement))document.activeElement.blur();
    activeTab=index;
    update();
    (enterPanel?chooserFields(activePanel())[0]:tabs[index]).focus();
  }
  const refreshRecent=swatchGrid('colorRecent',recent,5,pick);
  swatchGrid('colorSwatches',swatches,31,hex=>{
    pick(hex);recent.unshift(hex);recent.pop();refreshRecent();
  });
  tabs.forEach((tab,index)=>{tab.onclick=()=>selectTab(index);});
  reset.onclick=()=>{color=toRGBA(initial);update();};
  let defaultPressed=false;
  dlg.onkeydown=e=>{
    if(e.isComposing||e.metaKey||e.defaultPrevented)return;
    if(e.altKey){
      if(!e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='r'){
        e.preventDefault();reset.focus();reset.click();
      }
      return;
    }
    if(e.key==='Enter'){
      e.preventDefault();
      if(!e.repeat)defaultPressed=!e.ctrlKey&&!e.shiftKey;
    }else{
      swingChooserFocus(e,{tabs,index:activeTab,panel:activePanel(),buttons:[ok,cancel,reset],selectTab});
    }
  };
  dlg.onkeyup=e=>{
    if(e.key==='Enter'&&defaultPressed){defaultPressed=false;accept();}
  };
  update();dlg.returnValue='';dlg.showModal();
  tabs[0].focus();
  return new Promise(resolve=>dlg.addEventListener('close',()=>resolve(dlg.returnValue==='ok'?new Color(...color):null),{once:true}));
}
