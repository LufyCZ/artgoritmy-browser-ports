// Tiny floating-window helper imitating WinForms tool windows.
let z = 20;
export class Window {
  constructor(title, cw, ch, o = {}) {
    const w = this.el = document.createElement('div');
    w.className = 'wnd'; w.style.width = cw + 'px';
    const tb = document.createElement('div'); tb.className = 'wtitle'; tb.textContent = title;
    const body = this.body = document.createElement('div'); body.className = 'wbody';
    body.style.width = cw + 'px'; body.style.height = ch + 'px';
    w.append(tb, body);
    body.style.overflow = 'hidden';
    if (o.resizable) {
      body.style.resize = 'both';
      new ResizeObserver(() => w.style.width = body.offsetWidth + 'px').observe(body);
    }
    this.o = o; this.title = title;
    let drag = null;
    tb.addEventListener('pointerdown', e => { if (e.button !== 0) return; drag = [e.clientX - w.offsetLeft, e.clientY - w.offsetTop]; tb.setPointerCapture(e.pointerId); w.style.zIndex = ++z; });
    tb.addEventListener('pointermove', e => { if (drag) { w.style.left = (e.clientX - drag[0]) + 'px'; w.style.top = (e.clientY - drag[1]) + 'px'; } });
    tb.addEventListener('pointerup', () => drag = null);
    w.addEventListener('pointerdown', () => w.style.zIndex = ++z);
  }
  show() {
    document.body.appendChild(this.el);
    const o = this.o, r = this.el.getBoundingClientRect();
    if (o.right !== undefined) this.el.style.left = Math.max(0, innerWidth - r.width - o.right) + 'px';
    if (o.left !== undefined) this.el.style.left = o.left + 'px';
    if (o.bottom !== undefined) this.el.style.top = Math.max(0, innerHeight - r.height - o.bottom) + 'px';
    if (o.top !== undefined) this.el.style.top = o.top + 'px';
    this.el.style.zIndex = ++z;
  }
  close() { this.el.remove(); }
}

export function showError(message, { caption = 'Error', dismiss = 'OK' } = {}) {
  const dialog = document.createElement('dialog'); dialog.className = 'modal error'; dialog.setAttribute('aria-label', caption);
  const box = document.createElement('div'); box.className = 'wnd dlg';
  const title = document.createElement('div'); title.className = 'wtitle'; title.textContent = caption;
  const body = document.createElement('div'); body.className = 'errorbody'; body.textContent = message;
  const ok = document.createElement('button'); ok.textContent = dismiss; ok.onclick = () => dialog.remove();
  body.appendChild(ok); box.append(title, body); dialog.appendChild(box); document.body.appendChild(dialog);
  dialog.addEventListener('cancel', e => { e.preventDefault(); dialog.remove(); }); dialog.showModal();
}
