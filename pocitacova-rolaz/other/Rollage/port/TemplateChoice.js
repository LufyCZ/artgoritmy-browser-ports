// Keep the browser select as the focusable control and selection model.
// Render its popup in-page because an open native HTML select defers arrow
// changes until confirmation, unlike the AWT Choice used by Rollage.
export class TemplateChoice {
  constructor(select, panel) {
    this.select = select;
    this.layer = document.createElement('div');
    this.layer.className = 'template-choice-layer';
    this.layer.hidden = true;
    this.popup = document.createElement('div');
    this.popup.className = 'template-choice-popup';
    this.popup.id = `${select.id}-popup`;
    this.popup.setAttribute('role', 'listbox');
    this.popup.setAttribute('aria-label', 'Segment templates');
    this.items = Array.from(select.options, (option, index) => {
      const item = document.createElement('div');
      item.id = `${select.id}-option-${index}`;
      item.dataset.choiceIndex = index;
      item.setAttribute('role', 'option');
      item.textContent = option.text;
      this.popup.append(item);
      return item;
    });
    this.layer.append(this.popup);
    panel.append(this.layer);
    select.setAttribute('aria-controls', this.popup.id);
    select.setAttribute('aria-expanded', 'false');

    this.onWindowChange = () => this.close();
    select.addEventListener('keydown', event => this.key(event));
    select.addEventListener('blur', () => this.close());
    select.addEventListener('change', () => { if (!this.layer.hidden) this.highlight(select.selectedIndex); });
    select.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !this.items.length) return;
      event.preventDefault();
      select.focus({ preventScroll: true });
      this.open();
      this.begin(event, true);
    });
    this.layer.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.gesture) return;
      event.preventDefault();
      this.begin(event, false);
    });
    this.layer.addEventListener('pointermove', event => {
      const gesture = this.gesture;
      if (event.pointerId !== gesture?.pointer) return;
      if (event.clientX !== gesture.x || event.clientY !== gesture.y) gesture.moved = true;
      if (gesture.moved) this.highlight(this.at(event) ?? this.select.selectedIndex);
    });
    this.layer.addEventListener('pointerup', event => {
      const gesture = this.gesture;
      if (event.pointerId !== gesture?.pointer) return;
      this.endGesture();
      if (gesture.fromSelect && !gesture.moved) return;
      const index = this.at(event);
      if (index != null) this.commit(index);
      this.close();
    });
    for (const kind of ['pointercancel', 'lostpointercapture']) {
      this.layer.addEventListener(kind, event => { if (event.pointerId === this.gesture?.pointer) this.close(); });
    }
    this.layer.addEventListener('wheel', event => event.preventDefault(), { passive: false });
  }

  key(event) {
    if (event.isComposing || event.key === 'Tab') return;
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      const count = this.items.length, step = key === 'ArrowDown' ? 1 : -1;
      if (count) this.commit((this.select.selectedIndex + count + step) % count);
    } else if (key === 'Escape' || key === 'Enter') {
      event.preventDefault();
      if (key === 'Enter' && this.gesture?.moved) this.commit(this.activeIndex);
      this.close();
    } else if (key.length === 1 || /^(Arrow|Page|Home|End)/.test(key)) {
      // These keys must not invoke HTML type-ahead or open the HTML popup.
      event.preventDefault();
    }
  }

  open() {
    this.layer.hidden = false;
    this.select.setAttribute('aria-expanded', 'true');
    const rect = this.select.getBoundingClientRect();
    this.popup.style.width = `${rect.width}px`;
    this.popup.style.left = `${Math.max(0, Math.min(rect.left, innerWidth - rect.width))}px`;
    this.popup.style.top = `${Math.max(0, Math.min(rect.bottom, innerHeight - this.popup.offsetHeight))}px`;
    this.highlight(this.select.selectedIndex);
    window.addEventListener('resize', this.onWindowChange);
    window.addEventListener('blur', this.onWindowChange);
  }

  close() {
    if (this.layer.hidden) return;
    this.endGesture();
    this.layer.hidden = true;
    this.select.setAttribute('aria-expanded', 'false');
    this.select.removeAttribute('aria-activedescendant');
    window.removeEventListener('resize', this.onWindowChange);
    window.removeEventListener('blur', this.onWindowChange);
  }

  at(event) {
    const item = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-choice-index]');
    return item && this.popup.contains(item) ? Number(item.dataset.choiceIndex) : null;
  }

  begin(event, fromSelect) {
    this.gesture = { pointer: event.pointerId, fromSelect, x: event.clientX, y: event.clientY, moved: false };
    this.layer.setPointerCapture(event.pointerId);
    if (!fromSelect) this.highlight(this.at(event) ?? this.select.selectedIndex);
  }

  endGesture() {
    const pointer = this.gesture?.pointer;
    this.gesture = null;
    if (pointer != null && this.layer.hasPointerCapture(pointer)) this.layer.releasePointerCapture(pointer);
  }

  highlight(index) {
    this.activeIndex = index;
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].classList.toggle('active', i === index);
      this.items[i].setAttribute('aria-selected', String(i === this.select.selectedIndex));
    }
    if (this.items[index]) this.select.setAttribute('aria-activedescendant', this.items[index].id);
  }

  commit(index) {
    if (!this.items[index]) return;
    const changed = index !== this.select.selectedIndex;
    this.select.selectedIndex = index;
    if (!this.layer.hidden) this.highlight(index);
    if (changed) {
      this.select.dispatchEvent(new Event('input', { bubbles: true }));
      this.select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
}
