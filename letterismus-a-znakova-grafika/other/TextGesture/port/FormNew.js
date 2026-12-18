// FormNew (FormNew.h): modal "Create Project" dialog
import { NumericUpDown } from './dotnet.js';
export class FormNew {
  constructor() {
    this.m_isOK = false;
    this.numericUpDown1 = new NumericUpDown(1, 10000, 1600);
    this.numericUpDown2 = new NumericUpDown(1, 10000, 1200);
  }
  GetWidth() { return Math.trunc(this.numericUpDown1.Value); }
  GetHeight() { return Math.trunc(this.numericUpDown2.Value); }
  IsOK() { return this.m_isOK; }
  ShowDialog() {
    return new Promise(resolve => {
      const ov = document.createElement('dialog'); ov.className = 'modal'; ov.setAttribute('aria-label', 'Create Project');
      const d = document.createElement('div'); d.className = 'wnd dlg';
      d.innerHTML = '<div class="wtitle">Create Project</div><div class="wbody" style="width:178px;height:138px;position:relative"></div>';
      const b = d.querySelector('.wbody');
      const put = (el, x, y, w, h) => { Object.assign(el.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); b.appendChild(el); return el; };
      const lab = (t, x, y, w, h) => { const l = document.createElement('label'); l.textContent = t; return put(l, x, y, w, h); };
      lab('Width', 8, 18, 56, 16); lab('Height', 8, 50, 56, 16);
      this.numericUpDown1.input.setAttribute('aria-label', 'Width');
      this.numericUpDown2.input.setAttribute('aria-label', 'Height');
      put(this.numericUpDown1.el, 72, 16, 88, 20); put(this.numericUpDown2.el, 72, 48, 88, 20);
      const ok = document.createElement('button'); ok.textContent = 'OK'; put(ok, 8, 96, 72, 24);
      const cn = document.createElement('button'); cn.textContent = 'Cancel'; put(cn, 96, 96, 72, 24);
      const done = () => { ov.remove(); document.removeEventListener('keydown', key, true); resolve(); };
      ok.onclick = () => {
        this.numericUpDown1.commit();
        this.numericUpDown2.commit();
        this.m_isOK = true;
        done();
      };
      cn.onclick = done;
      const key = e => {
        if (e.key === 'Escape') { e.preventDefault(); done(); }
        else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); ok.click(); }
      };
      document.addEventListener('keydown', key, true);
      ov.appendChild(d); document.body.appendChild(ov);
      ov.showModal();
    });
  }
}
