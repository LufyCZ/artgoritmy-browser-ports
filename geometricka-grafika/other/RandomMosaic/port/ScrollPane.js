import { el } from './swing.js';
import { swingWheelDistance } from '../../../../_runtime/swing-wheel.mjs';

const railSize = 15, minimumThumb = 17;
const clamp = (n, max) => Math.min(max, Math.max(0, n));
let viewID = 0;

class ScrollBar {
 constructor(pane, vertical) {
  this.pane = pane;
  this.vertical = vertical;
  this.axis = vertical ? pane.axes?.vertical : pane.axes?.horizontal;
  this.el = el('div', 'swing-scrollbar ' + (vertical ? 'swing-vertical' : 'swing-horizontal'), pane.el);
  this.el.setAttribute('role', 'scrollbar');
  this.el.setAttribute('aria-controls', pane.view.id);
  this.el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
  this.el.setAttribute('aria-label', pane.name + (vertical ? ' — svislý posuvník' : ' — vodorovný posuvník'));
  this.el.setAttribute('aria-valuemin', '0');
  this.el.hidden = true;
  const arrow = (direction, label) => {
   const button = el('button', 'scroll-arrow ' + (direction > 0 ? 'advance' : 'retreat'));
   button.type = 'button';
   button.setAttribute('aria-label', label);
   button.tabIndex = -1;
   button.addEventListener('pointerdown', event => this.begin(event, 'unit', direction));
   return button;
  };
  this.previous = arrow(-1, vertical ? 'Posun nahoru' : 'Posun doleva');
  this.next = arrow(1, vertical ? 'Posun dolů' : 'Posun doprava');
  this.track = el('div', 'scroll-track');
  this.thumb = el('div', 'scroll-thumb', this.track);
  for (const child of [this.previous, this.track, this.next]) this.el.appendChild(child);
  this.track.addEventListener('pointerdown', event => {
   const p = this.coord(event), {start, length} = this.metrics();
   if (event.target === this.thumb) this.begin(event, 'drag', 0, p - start);
   else this.begin(event, 'block', p < start ? -1 : 1, p);
  });
  this.el.addEventListener('pointermove', event => this.move(event));
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) {
   this.el.addEventListener(kind, event => {
    if (this.gesture?.pointer === event.pointerId) this.end();
   });
  }
 }
 coord(event) {
  const box = this.track.getBoundingClientRect();
  return this.vertical ? event.clientY - box.top : event.clientX - box.left;
 }
 metrics() {
  const view = this.pane.view;
  const extent = this.vertical ? view.clientHeight : view.clientWidth;
  const track = this.vertical ? this.track.clientHeight : this.track.clientWidth;
  const max = this.axis?.maximum() ?? Math.max(0, (this.vertical ? view.scrollHeight : view.scrollWidth) - extent);
  const total = max + extent;
  const value = this.axis?.position() ?? (this.vertical ? view.scrollTop : view.scrollLeft);
  const length = max && total ? Math.min(track, Math.max(minimumThumb, Math.floor(track * extent / total))) : 0;
  const travel = track - length;
  const start = max ? Math.round(travel * value / max) : 0;
  return {extent, max, value, length, travel, start};
 }
 sync() {
  if (this.el.hidden) return;
  const m = this.metrics();
  this.thumb.hidden = !m.length;
  this.previous.disabled = this.next.disabled = !m.max;
  this.el.setAttribute('aria-valuemax', m.max);
  this.el.setAttribute('aria-valuenow', m.value);
  if (this.vertical) {
   this.thumb.style.height = m.length + 'px';
   this.thumb.style.top = m.start + 'px';
  } else {
   this.thumb.style.width = m.length + 'px';
   this.thumb.style.left = m.start + 'px';
  }
 }
 set(value) {
  const next = clamp(value, this.metrics().max);
  if (this.axis) {
   this.axis.scrollTo(next);
   this.pane.onScrollPositionChange?.();
  } else if (this.vertical) this.pane.view.scrollTop = next;
  else this.pane.view.scrollLeft = next;
  this.sync();
 }
 step(direction, page) {
  const m = this.metrics();
  this.set(m.value + direction * (page ? this.pane.block ?? m.extent : this.pane.unit));
 }
 begin(event, kind, direction, position = 0) {
  if (event.button !== 0 || !this.metrics().max || this.gesture) return;
  event.preventDefault();
  const capture = event.currentTarget;
  this.gesture = { pointer: event.pointerId, capture, kind, direction, position };
  capture.setPointerCapture(event.pointerId);
  if (kind === 'drag') return;
  this.step(direction, kind === 'block');
  const repeat = () => {
   const g = this.gesture;
   if (!g) return;
   if (!this.el.isConnected || this.el.hidden) { this.end(); return; }
   const m = this.metrics();
   const beyondThumb = direction > 0 ? g.position >= m.start + m.length : g.position < m.start;
   if (kind !== 'block' || beyondThumb) this.step(direction, kind === 'block');
   const next = this.metrics();
   if (direction > 0 ? next.value < next.max : next.value > 0) this.timer = setTimeout(repeat, 60);
  };
  this.timer = setTimeout(repeat, 300);
 }
 move(event) {
  const g = this.gesture;
  if (!g || g.pointer !== event.pointerId || g.kind === 'unit') return;
  const p = this.coord(event), m = this.metrics();
  if (g.kind === 'drag' && m.travel > 0) this.set(Math.round((p - g.position) * m.max / m.travel));
  if (g.kind === 'block') g.position = p;
 }
 end() {
  const g = this.gesture;
  if (!g) return;
  this.gesture = null;
  clearTimeout(this.timer);
  if (g.capture.hasPointerCapture(g.pointer)) g.capture.releasePointerCapture(g.pointer);
 }
}

export class ScrollPane {
 constructor(view, content, { id, name, verticalAlways = false, horizontal = true,
                         unit = 1, block, zoom, axes, onScrollPositionChange } = {}) {
  this.name = name;
  this.view = view;
  this.content = content;
  this.verticalAlways = verticalAlways;
  this.allowHorizontal = horizontal;
  this.unit = unit;
  this.block = block;
  this.axes = axes;
  this.onScrollPositionChange = onScrollPositionChange;
  this.el = el('div', 'swing-scroll-pane');
  this.el.setAttribute('data-scroll-pane', id);
  view.className = (view.className ? view.className + ' ' : '') + 'swing-viewport';
  view.id ||= 'scroll-view-' + ++viewID;
  this.el.appendChild(view);
  this.v = new ScrollBar(this, true);
  this.h = new ScrollBar(this, false);
  this.corner = el('div', 'scroll-corner', this.el);
  this.corner.hidden = true;
  this.corner.addEventListener('mousedown', event => {
   if (event.button === 0) event.preventDefault();
  });
  view.addEventListener('scroll', () => { this.v.sync(); this.h.sync(); });
  this.el.addEventListener('wheel', event => {
   const mode = event.deltaMode;
   const delta = event.deltaY || event.deltaX;
   if (!delta) return;
   const direction = Math.sign(delta);
   const bar = event.deltaY && !event.shiftKey && !this.v.el.hidden ? this.v :
     !this.h.el.hidden ? this.h : null;
   const metrics = bar?.metrics();
   if (metrics?.max) {
    event.preventDefault();
    const step = swingWheelDistance(mode, delta, this.block ?? metrics.extent, this.unit);
    bar.set(metrics.value + step);
   }
   if (zoom) { event.preventDefault(); zoom(direction); }
  }, { passive: false });
  this.frame = 0;
  // Adding a rail can resize the observed list itself. Apply that change
  // outside observer delivery, just like the thumbnail renderer.
  this.observer = new ResizeObserver(() => {
   if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.layout(); });
  });
  this.observer.observe(this.el);
  this.observer.observe(content);
 }
 dispose() {
  this.observer.disconnect();
  if (this.frame) cancelAnimationFrame(this.frame);
  this.v.end();
  this.h.end();
 }
 layout() {
  const w = this.el.clientWidth, h = this.el.clientHeight;
  if (!w || !h) return;
  // Base auto-rail visibility on the full pane budget rather than the
  // existing viewport, whose rails may outlive the content after a resize.
  const naturalW = Math.max(this.content.offsetWidth, this.content.scrollWidth);
  const naturalH = Math.max(this.content.offsetHeight, this.content.scrollHeight);
  let vertical = this.verticalAlways || naturalH > h;
  const horizontal = this.allowHorizontal && naturalW > w - (vertical ? railSize : 0);
  if (horizontal && naturalH > h - railSize) vertical = true;
  this.v.el.hidden = !vertical;
  this.h.el.hidden = !horizontal;
  this.corner.hidden = !(vertical && horizontal);
  if (!vertical) this.v.end();
  if (!horizontal) this.h.end();
  this.v.sync();
  this.h.sync();
 }
}
