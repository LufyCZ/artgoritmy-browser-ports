import { el } from './swing.js';

const KEYBOARD_STEP = 3;
// Swing's top GridBag panel and the Metal tile scroll pane reserve these
// heights during dragging. Keyboard resizing can collapse either panel.
const TOP_MINIMUM = 127;
const BOTTOM_MINIMUM = 22;

export class SplitDivider {
 constructor(split, top) {
  this.split = split;
  this.top = top;
  this.el = el('div', 'divider', split);
  this.el.tabIndex = -1;
  this.el.setAttribute('role', 'separator');
  this.el.setAttribute('aria-orientation', 'horizontal');
  this.el.setAttribute('aria-label', 'Rozdělení náhledu a dlaždic');
  this.el.setAttribute('aria-valuemin', '0');
  this.preview = el('div', 'split-drag-preview', split);
  this.preview.hidden = true;
  this.preview.setAttribute('aria-hidden', 'true');
  this.observer = new ResizeObserver(() => this.syncValue());
  this.observer.observe(split);
  this.observer.observe(top);

  split.addEventListener('keydown', event => {
   if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
   if (event.key === 'F8') {
    this.el.focus();
   } else if (event.target === this.el) {
    const [min, max] = this.limits();
    const now = this.location();
    if (event.key === 'Home') this.place(min);
    else if (event.key === 'End') this.place(max);
    else if (['ArrowLeft', 'ArrowUp'].includes(event.key)) this.place(now - KEYBOARD_STEP);
    else if (['ArrowRight', 'ArrowDown'].includes(event.key)) this.place(now + KEYBOARD_STEP);
    else return;
   } else return;
   event.preventDefault();
  });
  this.el.addEventListener('pointerdown', event => {
   if (event.button !== 0 || this.drag) return;
   const [min, max] = this.limits();
   if (min + TOP_MINIMUM >= max - BOTTOM_MINIMUM) return;
   event.preventDefault();
   this.drag = { pointer: event.pointerId, y: event.clientY, location: this.location(),
    min: min + TOP_MINIMUM, max: max - BOTTOM_MINIMUM };
   this.el.setPointerCapture(event.pointerId);
   this.showDrag(event);
  });
  this.el.addEventListener('pointermove', event => {
   if (event.pointerId === this.drag?.pointer) this.showDrag(event);
  });
  this.el.addEventListener('pointerup', event => {
   if (event.pointerId !== this.drag?.pointer) return;
   this.place(this.dragLocation(event));
   this.endDrag();
  });
  for (const kind of ['pointercancel', 'lostpointercapture']) {
   this.el.addEventListener(kind, event => {
    if (event.pointerId === this.drag?.pointer) this.endDrag();
   });
  }
 }
 limits() {
  const min = this.split.clientTop;
  return [min, min + Math.max(0, this.split.clientHeight - this.el.offsetHeight)];
 }
 location() {
  return Math.round(this.el.getBoundingClientRect().top - this.split.getBoundingClientRect().top);
 }
 syncValue() {
  const [min, max] = this.limits();
  const location = this.location();
  // CSS borders would otherwise leave a two-pixel tile pane at End.
  this.split.toggleAttribute('data-tile-borderless', max - location < 2);
  this.el.setAttribute('aria-valuemax', String(max - min));
  this.el.setAttribute('aria-valuenow', String(Math.max(0, location - min)));
 }
 place(location) {
  const [min, max] = this.limits();
  this.top.style.height = Math.min(max - min, Math.max(0, location - min)) + 'px';
  this.syncValue();
 }
 dragLocation(event) {
  const { y, location, min, max } = this.drag;
  return Math.min(max, Math.max(min, location + Math.round(event.clientY - y)));
 }
 showDrag(event) {
  this.preview.style.top = (this.dragLocation(event) - this.split.clientTop) + 'px';
  this.preview.hidden = false;
 }
 endDrag() {
  const pointer = this.drag?.pointer;
  this.drag = null;
  this.preview.hidden = true;
  if (pointer != null && this.el.hasPointerCapture(pointer)) this.el.releasePointerCapture(pointer);
 }
 dispose() {
  this.observer.disconnect();
  this.endDrag();
 }
}
