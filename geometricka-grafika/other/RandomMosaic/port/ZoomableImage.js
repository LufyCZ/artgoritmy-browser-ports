import { el, int, scaledRGBA } from './swing.js';
import { ScrollPane } from './ScrollPane.js';
import { ArtworkScrollAxis } from '../../../../_runtime/artwork-scroll-axis.mjs';

export class ZoomableImage {
 constructor(bi) {
  const view = el('div', 'zoomable');
  // Swing's artwork viewport leaves focus with the current editor.
  view.addEventListener('mousedown', event => {
   if (event.button === 0) event.preventDefault();
  });
  this.zimg = new ZImage(view);
  this.pane = new ScrollPane(view, this.zimg.extent, {
   id: 'preview', name: 'Náhled mozaiky', zoom: direction => this.mouseWheelMoved(direction),
   axes: this.zimg.axes, onScrollPositionChange: this.zimg.schedulePaint
  });
  this.el = this.pane.el;
  this.setImg(bi);
 }
 setImg(bi) { this.zimg.setImg(bi); this.pane.layout(); }
 mouseWheelMoved(direction) {
  // Swing scrolls first, then changes scale once per wheel event.
  this.zimg.scale *= direction > 0 ? 0.9 : 1.1;
  this.zimg.resize();
  this.pane.layout();
 }
 dispose() { this.zimg.dispose(); this.pane.dispose(); }
}
class ZImage {
 constructor(view) {
  this.view = view;
  this.img = null; this.scale = 1.0; this.w = 0; this.h = 0;
  this.extent = el('div', 'zoom-extent', view);
  this.canvas = el('canvas', '', this.extent);
  // The viewport bitmap is sticky. Keep the physical scroll offsets within
  // the range of exact browser integers and paint using logical coordinates.
  this.axes = {
   horizontal: new ArtworkScrollAxis(view, this.extent, true, {exactPhysicalRange:true}),
   vertical: new ArtworkScrollAxis(view, this.extent, false, {exactPhysicalRange:true}),
  };
  this.frame = 0;
  this.schedulePaint = () => {
   if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.paint(); });
  };
  view.addEventListener('scroll', this.schedulePaint);
  this.observer = new ResizeObserver(this.schedulePaint);
  this.observer.observe(view);
 }
 setImg(bi) { this.img = bi; this.w = bi.w; this.h = bi.h; this.resize(); }
 resize() {
  this.width = int(this.w * this.scale);
  this.height = int(this.h * this.scale);
  this.axes.horizontal.setSize(this.width);
  this.axes.vertical.setSize(this.height);
  this.schedulePaint();
 }
 paint() {
  const {view, canvas, img} = this;
  if (!img) return;
  const x = Math.round(this.axes.horizontal.position()), y = Math.round(this.axes.vertical.position());
  const width = Math.max(0, Math.min(this.width - x, view.clientWidth));
  const height = Math.max(0, Math.min(this.height - y, view.clientHeight));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  if (!width || !height) return;
  // Sample the clip in the full scaled coordinate system, including Java2D's fixed-point tiles.
  const pixels = scaledRGBA(img, this.width, this.height, undefined, {x, y, width, height});
  canvas.getContext('2d').putImageData(new ImageData(pixels, width, height), 0, 0);
 }
 dispose() {
  this.view.removeEventListener('scroll', this.schedulePaint);
  this.observer.disconnect();
  if (this.frame) cancelAnimationFrame(this.frame);
 }
}
