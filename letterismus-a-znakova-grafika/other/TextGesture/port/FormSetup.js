// FormSetup (FormSetup.h / FormSetup.cpp): "Properties" window
import { Window } from './window.js';
import { Font, NumericUpDown, f32 } from './dotnet.js';
import { chooseWin32Color } from '../../../../_runtime/win32-color-dialog.mjs';

function showColorDialog(title, body, buttons) {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = '<div class="wnd"><div class="wtitle"></div><footer></footer></div>';
  const heading = dialog.querySelector('.wtitle');
  heading.textContent = title;
  heading.after(body);
  const footer = dialog.querySelector('footer');
  return new Promise(resolve => {
    dialog.finish = value => {
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    for (const {text, value} of buttons) {
      const button = document.createElement('button');
      button.textContent = text;
      button.onclick = () => dialog.finish(value);
      footer.append(button);
    }
    dialog.oncancel = event => {
      event.preventDefault();
      dialog.finish(false);
    };
    document.body.append(dialog);
    dialog.showModal();
    footer.firstElementChild.focus();
  });
}

// InstalledFontCollection stand-in: common Windows families that are present in this browser.
function installedFamilies() {
  const cand = ['Arial', 'Arial Black', 'Arial Narrow', 'Book Antiqua', 'Calibri', 'Cambria', 'Candara', 'Century Gothic', 'Comic Sans MS',
    'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Garamond', 'Georgia', 'Impact', 'Lucida Console',
    'Lucida Sans Unicode', 'Microsoft Sans Serif', 'Palatino Linotype', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana',
    'DejaVu Sans', 'DejaVu Serif', 'DejaVu Sans Mono', 'Liberation Sans', 'Liberation Serif', 'Liberation Mono', 'Noto Sans', 'Noto Serif'];
  const c = document.createElement('canvas').getContext('2d');
  const sample = 'mmmmmmmmmmlliWW@#';
  const w = f => { c.font = `72px ${f}`; return c.measureText(sample).width; };
  const base = ['monospace', 'serif', 'sans-serif'].map(w);
  const out = cand.filter(n => ['monospace', 'serif', 'sans-serif'].some((g, i) => (c.font = `72px "${n}", ${g}`, c.measureText(sample).width) !== base[i]));
  if (!out.length) out.push('sans-serif', 'serif', 'monospace');
  return out.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
}

export class FormSetup {
  constructor(project) {
    this.win = new Window('Properties', 292, 273, { left: 20, bottom: 20 });
    this.m_project = null;
    const root = this.win.body; root.style.position = 'relative';
    const tabs = document.createElement('div'); tabs.className = 'tabs';
    root.appendChild(tabs);
    const hdr = document.createElement('div'); hdr.className = 'tabhdr'; tabs.appendChild(hdr);
    const pages = [];
    ['Fonts', 'Colors', 'Size'].forEach((t, i) => {
      const b = document.createElement('button'); b.textContent = t; b.className = 'tabbtn'; hdr.appendChild(b);
      const p = document.createElement('div'); p.className = 'tabpage'; p.style.display = 'none'; tabs.appendChild(p); pages.push(p);
      b.onclick = () => { pages.forEach((q, j) => q.style.display = j === i ? '' : 'none'); [...hdr.children].forEach((q, j) => q.classList.toggle('sel', j === i)); };
      if (i === 0) b.click();
    });
    const put = (page, el, x, y, w, h) => { Object.assign(el.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); pages[page].appendChild(el); return el; };
    const lab = (page, t, x, y, w, h) => { const l = document.createElement('label'); l.textContent = t; return put(page, l, x, y, w, h); };
    const radio = (page, t, name, x, y, w, h, checked, fn) => {
      const l = document.createElement('label'); const r = document.createElement('input'); r.type = 'radio'; r.name = name; r.checked = checked;
      r.onchange = () => fn(r); l.append(r, t); put(page, l, x, y, w, h); return r;
    };

    // page 1: Fonts
    this.comboBox1 = document.createElement('select');
    put(0, this.comboBox1, 64, 8, 216, 21);
    lab(0, 'Font Type', 0, 10, 64, 16);
    this.numericUpDown1 = new NumericUpDown(5, 200, 5, () => this.numericUpDown1_ValueChanged(), true);
    this.numericUpDown1.input.setAttribute('aria-label', 'Font Size');
    put(0, this.numericUpDown1.el, 64, 48, 48, 20);
    lab(0, 'Font Size', 0, 50, 64, 16);
    this.button1 = document.createElement('button');
    put(0, this.button1, 216, 48, 64, 24);
    lab(0, 'Font Color', 144, 52, 64, 16);
    lab(0, 'Kerning', 0, 90, 64, 16);
    this.numericUpDown2 = new NumericUpDown(1, 200, 5, () => this.numericUpDown2_ValueChanged(), true);
    this.numericUpDown2.input.setAttribute('aria-label', 'Kerning');
    put(0, this.numericUpDown2.el, 64, 88, 48, 20);
    this.comboBox1.onchange = () => this.comboBox1_SelectedIndexChanged();
    this.button1.onclick = () => this.button1_Click();
    this.button1.setAttribute('aria-label', 'Font Color');
    this.comboBox1.setAttribute('aria-label', 'Font Type');

    // page 2: Colors
    this.colorModeNormal = radio(1, 'Normal', 'cm', 40, 24, 160, 16, true, r => { if (r.checked) this.m_project.SetColorMode(0); });
    this.colorModeGradient = radio(1, 'Gradient', 'cm', 40, 48, 160, 16, false, r => { if (r.checked) this.m_project.SetColorMode(1); });
    this.colorModeRandom = radio(1, 'Random', 'cm', 40, 72, 160, 16, false, r => { if (r.checked) this.m_project.SetColorMode(2); });
    // page 3: Size
    this.lineModeNormal = radio(2, 'Normal', 'lm', 40, 32, 112, 16, true, r => { if (r.checked) this.m_project.SetLineMode(0); });
    this.lineModeBegin = radio(2, 'Begin', 'lm', 40, 56, 112, 16, false, r => { if (r.checked) this.m_project.SetLineMode(2); });
    this.lineModeGradient = radio(2, 'Gradient', 'lm', 40, 80, 112, 16, false, r => { if (r.checked) this.m_project.SetLineMode(1); });
    // (enum: Normal=0, Gradient=1, Begin=2)

    this.m_project = project;
    this.win.show();

    // generovani dostupnych fontu
    this.families = installedFamilies();
    this.families.forEach(f => { const o = document.createElement('option'); o.textContent = `[FontFamily: Name=${f}]`; o.value = f; this.comboBox1.appendChild(o); });
    this.comboBox1.selectedIndex = 0; this.comboBox1_SelectedIndexChanged();   // SelectedIndex = 0 raises the event

    this.numericUpDown1.Value = 14;

    this.button1.style.background = '#000000';
    this.m_color = { r: 0, g: 0, b: 0 };
  }
  async button1_Click() {
    // The original constructs a fresh WinForms ColorDialog each time.
    const color = await chooseWin32Color(showColorDialog);
    if (color === null) return;
    const value = parseInt(color.slice(1), 16);
    this.m_color = { r: value >> 16 & 255, g: value >> 8 & 255, b: value & 255 };
    this.button1.style.background = color;
    this.m_project.SetBrush(this.m_color);
  }
  numericUpDown1_ValueChanged() {
    this.m_project.SetFont(this.GetFont());
    this.numericUpDown2.Value = Math.trunc(this.GetFont().Height / 3);
  }
  comboBox1_SelectedIndexChanged() {
    this.m_project.SetFont(this.GetFont());
    this.numericUpDown2.Value = Math.trunc(this.GetFont().Height / 3);
  }
  GetFont() { return new Font(this.comboBox1.value, this.numericUpDown1.Value); }
  GetBrush() { return this.GetColor(); }
  GetColor() { return this.m_color || { r: 0, g: 0, b: 0 }; }
  GetKerning() { return f32(this.numericUpDown2.Value); }
  numericUpDown2_ValueChanged() { this.m_project.SetDistance(f32(this.numericUpDown2.Value)); }
  SetKerning(k) { this.numericUpDown2.Value = Math.trunc(k); }
  GetFontHeight() { return Math.trunc(this.numericUpDown1.Value); }
  Close() { this.win.close(); }
}
