// The original Glade files remain the source of control order, labels, tooltips and adjustments.
const properties = node => Object.fromEntries([...node.querySelectorAll(':scope > property')].map(p => [p.getAttribute('name'), p.textContent]));
const stock = {'gtk-help': 'Help', 'gtk-about': 'About'};
export class Glade {
  constructor(text) {
    this.xml = new DOMParser().parseFromString(text, 'application/xml');
    this.widgets = {}; this.adjustments = {};
    for (const node of this.xml.querySelectorAll('object[class="GtkAdjustment"]')) {
      const p = properties(node);
      this.adjustments[node.id] = {lower: +(p.lower || 0), upper: +(p.upper || 0), value: +(p.value || 0), step: +(p.step_increment || 0), page: +(p.page_increment || 0), controls: []};
    }
  }
  build(id) { return this.render(this.xml.querySelector(`object[id="${id}"]`)); }
  render(node) {
    const p = properties(node), type = node.getAttribute('class'), id = node.id;
    let e = document.createElement(type === 'GtkLabel' ? 'span' : type === 'GtkButton' ? 'button' : type === 'GtkGLArea' ? 'canvas' : type === 'GtkTextView' ? 'textarea' : type === 'GtkComboBox' ? 'select' : 'div');
    e.className = type;
    if (id) { e.id = id; this.widgets[id] = e; }
    if (p.tooltip_text) e.title = p.tooltip_text;
    for (const side of ['top', 'bottom', 'left', 'right']) if (p[`margin_${side}`]) e.style[`margin${side[0].toUpperCase()}${side.slice(1)}`] = `${p[`margin_${side}`]}px`;
    if (p.spacing) e.style.gap = `${p.spacing}px`;
    if (p.orientation === 'vertical') e.classList.add('vertical');
    if (p.width_request) e.style.minWidth = `${p.width_request}px`;
    if (p.height_request) e.style.minHeight = `${p.height_request}px`;
    if (p.halign === 'start') e.style.textAlign = 'left';
    if (p.halign === 'end') e.style.textAlign = 'right';
    if (type === 'GtkLabel') {
      if (p.use_markup === 'True') e.innerHTML = p.label || '';
      else e.textContent = p.label || '';
      if (node.querySelector('attributes > attribute[name="weight"][value="bold"]')) e.style.fontWeight = 'bold';
      if (p.wrap === 'True') e.classList.add('wrap');
    } else if (type === 'GtkButton') e.textContent = stock[p.label] || p.label || '';
    else if (type === 'GtkTextView') {
      e.readOnly = p.editable === 'False'; e.spellcheck = false; e.wrap = 'off';
      e.setAttribute('aria-label', id === 'input' ? 'Function input' : 'Text log');
    } else if (type === 'GtkRadioButton' || type === 'GtkSwitch') {
      const outer = document.createElement('label'); outer.className = type;
      outer.title = e.title;
      const input = document.createElement('input');
      input.type = type === 'GtkRadioButton' ? 'radio' : 'checkbox';
      input.id = id; input.name = p.group || id; input.checked = p.active === 'True';
      input.setAttribute('aria-label', p.label || 'Animate');
      outer.append(input, document.createTextNode(p.label || ''));
      this.widgets[id] = input; e = outer;
    } else if (type === 'GtkScale' || type === 'GtkSpinButton') {
      const input = document.createElement('input');
      input.type = type === 'GtkScale' ? 'range' : 'text'; input.id = id;
      input.title = p.tooltip_text || ''; input.className = type;
      input.setAttribute('aria-label', p.tooltip_text || id || 'Value');
      const adj = this.adjustments[p.adjustment];
      input.min = adj.lower; input.max = adj.upper;
      input.step = type === 'GtkScale' ? 10 ** -(+(p.round_digits || 0)) : adj.step || 'any';
      input.dataset.digits = p.digits || '0'; input.dataset.adjustment = p.adjustment;
      input.dataset.spin = type === 'GtkSpinButton' ? 'true' : '';
      if (type === 'GtkSpinButton') {
        input.role = 'spinbutton'; input.inputMode = 'decimal';
        if (p.max_length) input.maxLength = +p.max_length;
        input.setAttribute('aria-valuemin', adj.lower); input.setAttribute('aria-valuemax', adj.upper);
        if (p.numeric === 'True') input.addEventListener('beforeinput', event => { if (event.data && /[^0-9+.,-]/.test(event.data)) event.preventDefault(); });
      }
      adj.controls.push(input);
      input.value = adj.value.toFixed(+input.dataset.digits);
      const spinEntry = type === 'GtkSpinButton';
      const commitSpin = () => {
        if (!input.dataset.pendingEdit) return;
        delete input.dataset.pendingEdit;
        if (input.value.trim() && Number.isFinite(+input.value)) this.setAdjustment(p.adjustment, +input.value);
        else input.value = adj.value.toFixed(+input.dataset.digits);
      };
      if (spinEntry) {
        // GtkSpinButton's entry text is separate from its GtkAdjustment until
        // activation or focus-out. In particular, typing does not redraw or
        // restart an active animation on each character.
        input.addEventListener('input', () => { input.dataset.pendingEdit = 'true'; });
        input.addEventListener('blur', commitSpin);
      } else {
        input.addEventListener('input', () => this.setAdjustment(p.adjustment, +input.value, input));
        input.addEventListener('wheel', event => {
          // A GTK scale consumes a wheel notch as one page increment.
          // DOM smooth-wheel deltas are in CSS pixels, lines, or pages.
          const delta = event.deltaY || event.deltaX;
          if (!delta) return;
          event.preventDefault();
          const unit = event.deltaMode === 2 ? 1 : event.deltaMode === 1 ? 3 : 100;
          let notches = delta / unit;
          if (Math.abs(notches) >= 1) notches = Math.sign(notches) * Math.round(Math.abs(notches));
          const value = adj.value + notches * adj.page * (p.inverted === 'True' ? -1 : 1);
          const bounded = Math.max(adj.lower, Math.min(adj.upper, value));
          const power = 10 ** +(p.round_digits ?? p.digits ?? 1);
          this.onRangeWheel?.(input);
          this.setAdjustment(p.adjustment, Math.floor(bounded * power + 0.5) / power, input);
        }, {passive: false});
      }
      input.addEventListener('keydown', event => {
        if (spinEntry && event.key === 'Enter') {
          event.preventDefault();
          commitSpin();
          return;
        }
        const delta = {ArrowUp: adj.step, ArrowRight: adj.step, ArrowDown: -adj.step, ArrowLeft: -adj.step, PageUp: adj.page, PageDown: -adj.page}[event.key];
        if (delta !== undefined && (!spinEntry || !['ArrowRight', 'ArrowLeft'].includes(event.key))) {
          event.preventDefault();
          if (spinEntry) commitSpin();
          this.setAdjustment(p.adjustment, adj.value + delta, spinEntry ? undefined : input);
        }
      });
      if (id) this.widgets[id] = input;
      e = input;
      if (type === 'GtkSpinButton') {
        const wrapper = document.createElement('div'); wrapper.className = 'spin';
        const buttons = document.createElement('div'); buttons.className = 'spin-buttons';
        for (const [symbol, delta, label] of [['▴', adj.step, 'Increase'], ['▾', -adj.step, 'Decrease']]) {
          const button = document.createElement('button'); button.textContent = symbol; button.tabIndex = -1; button.setAttribute('aria-label', label);
          button.addEventListener('click', () => {
            commitSpin();
            this.setAdjustment(p.adjustment, adj.value + delta);
          }); buttons.append(button);
        }
        wrapper.append(input, buttons); e = wrapper;
      }
    } else if (type === 'GtkGrid') {
      e.style.rowGap = `${p.row_spacing || 0}px`; e.style.columnGap = `${p.column_spacing || 0}px`;
    } else if (type === 'GtkHeaderBar') {
      const title = document.createElement('strong'); title.textContent = p.title || ''; e.append(title);
    } else if (type === 'GtkRevealer') e.hidden = p.reveal_child !== 'True';
    if (type === 'GtkAlignment' && p.left_padding) e.style.paddingLeft = `${p.left_padding}px`;
    const children = [...node.querySelectorAll(':scope > child')];
    if (type === 'GtkBox') children.sort((a, b) => {
      const ap = properties(a.querySelector('packing') || document.createElement('div'));
      const bp = properties(b.querySelector('packing') || document.createElement('div'));
      return +(ap.pack_type === 'end') - +(bp.pack_type === 'end') || (ap.pack_type === 'end' ? -1 : 1) * (+(ap.position || 0) - +(bp.position || 0));
    });
    for (const child of children) {
      const obj = child.querySelector(':scope > object'); if (!obj) continue;
      const el = this.render(obj), packing = child.querySelector(':scope > packing'), cp = packing ? properties(packing) : {};
      if (type === 'GtkGrid') {
        el.style.gridColumn = `${+(cp.left_attach || 0) + 1} / span ${cp.width || 1}`;
        el.style.gridRow = `${+(cp.top_attach || 0) + 1} / span ${cp.height || 1}`;
      } else if (cp.expand === 'True') el.style.flex = '1 0 auto';
      else if (cp.expand === 'False') el.style.flex = '0 0 auto';
      if (child.getAttribute('type') === 'label') el.classList.add('frame-label');
      e.append(el);
    }
    if (type === 'GtkPaned') {
      const top = e.children[0];
      const handle = document.createElement('div'); handle.className = 'paned-handle';
      handle.role = 'separator'; handle.tabIndex = 0; handle.setAttribute('aria-label', 'Resize drawing area');
      top.style.flex = `0 1 ${p.position || 500}px`;
      e.insertBefore(handle, e.children[1]);
      handle.addEventListener('pointerdown', event => {
        handle.setPointerCapture(event.pointerId);
        const start = event.clientY, size = top.getBoundingClientRect().height;
        const move = ev => { top.style.flex = `0 0 ${Math.max(0, Math.min(e.clientHeight - 161, size + ev.clientY - start))}px`; };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', () => handle.removeEventListener('pointermove', move), {once: true});
      });
      handle.addEventListener('keydown', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault(); top.style.flex = `0 0 ${Math.max(0, top.clientHeight + (event.key === 'ArrowUp' ? -10 : 10))}px`;
        }
      });
    }
    return e;
  }
  setAdjustment(name, value, source) {
    const adj = this.adjustments[name];
    if (Number.isNaN(value)) return;
    value = Math.max(adj.lower, Math.min(adj.upper, value));
    const changed = value !== adj.value; adj.value = value;
    for (const input of adj.controls) {
      if (input !== source || !input.dataset.spin) {
        input.value = input.dataset.spin ? value.toFixed(+input.dataset.digits) : value;
        if (input.dataset.spin) delete input.dataset.pendingEdit;
      }
      if (input.dataset.spin) input.setAttribute('aria-valuenow', value);
    }
    if (source?.dataset.spin && +source.value !== value) source.value = value.toFixed(+source.dataset.digits);
    if (changed) this.onAdjustment?.(name, value, source);
  }
  value(id) {
    const input = this.widgets[id];
    return input.dataset.adjustment ? this.adjustments[input.dataset.adjustment].value : input.value;
  }
  setValue(id, value) {
    const input = this.widgets[id];
    if (input.dataset.adjustment) this.setAdjustment(input.dataset.adjustment, value);
    else input.value = value;
  }
}
