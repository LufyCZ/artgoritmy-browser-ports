export class AwtMenuBar {
  constructor(owner, entries) {
    this.element = document.createElement('nav');
    this.element.className = 'menu';
    this.element.setAttribute('aria-label', 'Menu');
    this.menus = entries.map(([text, label, action]) => {
      const menu = document.createElement('details');
      const heading = document.createElement('summary');
      heading.textContent = text;
      heading.tabIndex = -1;
      const item = document.createElement('button');
      item.textContent = label;
      item.tabIndex = -1;
      heading.onclick = event => {
        event.preventDefault();
        if (this.active === menu) this.close();
        else this.open(menu);
      };
      item.onclick = () => {
        this.close();
        action();
      };
      menu.append(heading, item);
      this.element.append(menu);
      return menu;
    });
    this.events = new AbortController();
    const options = { capture: true, signal: this.events.signal };
    document.addEventListener('pointerdown', event => this.pointerDown(event), options);
    document.addEventListener('pointermove', event => {
      if (!this.press || this.press.dismiss || event.pointerType !== 'mouse') return;
      const heading = this.headingAt(event.target);
      if (heading && heading !== this.active) this.open(heading);
    }, options);
    document.addEventListener('pointerup', event => this.pointerUp(event), options);
    document.addEventListener('pointercancel', () => this.close(), options);
    document.addEventListener('click', event => {
      if (!this.interceptClick || event.pointerType !== 'mouse') return;
      this.interceptClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, options);
    document.addEventListener('keydown', event => this.keyDown(event, owner), options);
    window.addEventListener('blur', () => this.close(false), { signal: this.events.signal });
  }

  headingAt(target) {
    return this.menus.find(menu => menu.firstElementChild === target);
  }

  open(menu) {
    if (!this.active) this.previousFocus = document.activeElement;
    if (this.active) this.active.open = false;
    this.active = menu;
    menu.open = true;
    menu.lastElementChild.focus({ preventScroll: true });
  }

  close(restoreFocus = true) {
    if (this.active) this.active.open = false;
    this.active = null;
    this.press = null;
    if (restoreFocus && this.previousFocus?.isConnected && this.previousFocus !== document.body)
      this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }

  dispose() {
    this.events.abort();
    this.close(false);
  }

  pointerDown(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    this.interceptClick = false;
    const heading = this.headingAt(event.target);
    if (!heading && !this.active) return;
    this.interceptClick = true;
    event.preventDefault();
    event.stopPropagation();
    if (heading) {
      this.press = { toggle: this.active === heading ? heading : null };
      if (this.active !== heading) this.open(heading);
    } else if (this.active.lastElementChild.contains(event.target)) {
      this.press = {};
    } else {
      this.close();
      this.press = { dismiss: true };
    }
  }

  pointerUp(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !this.press) return;
    const { dismiss, toggle } = this.press;
    this.press = null;
    event.preventDefault();
    event.stopPropagation();
    if (dismiss) return;
    const item = this.active.lastElementChild;
    const heading = this.headingAt(event.target);
    if (item.contains(event.target)) item.click();
    else if (heading !== this.active || heading === toggle) this.close();
  }

  keyDown(event, owner) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        (event.shiftKey && event.key !== 'Tab')) return;
    if (!this.active) {
      if (event.key !== 'F10' || document.querySelector('dialog[open]') ||
          (event.target !== document.body && !owner.contains(event.target))) return;
      this.open(this.menus[0]);
    } else {
      switch (event.key) {
        case 'Escape': case 'F10': this.close(); break;
        case 'ArrowLeft': case 'ArrowRight':
          this.open(this.menus.find(menu => menu !== this.active));
          break;
        case 'ArrowUp': case 'ArrowDown': case 'Tab': break;
        case 'Enter': case ' ': this.active.lastElementChild.click(); break;
        default: return;
      }
    }
    event.preventDefault();
    event.stopPropagation();
  }
}
