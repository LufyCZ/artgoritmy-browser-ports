import { el, int, scaledRGBA } from './swing.js';
import { previewUsesAlpha } from './pixels.js';

export class Img {
 constructor(i) {
  this.img = null; this.pw = 0; this.ph = 0;
  this.el = el('div', 'img'); this.canvas = el('canvas', '', this.el);
  // Painting changes the observed height; defer it to avoid ResizeObserver loop errors.
  this.resize = new ResizeObserver(() => requestAnimationFrame(() => this.paint()));
  this.resize.observe(this.el);
  if (i) this.setImg(i);
 }
 setImg(i) {
  this.img = i;
  if (i === null) {
   // Swing leaves the preview area empty when the null image repaints.
   this.canvas.getContext('2d').clearRect(0, 0, this.canvas.width, this.canvas.height);
   throw new Error('java.lang.NullPointerException');
  }
  this.pw = i.getWidth(); this.ph = i.getHeight();
  this.paint();
 }
 paint() {
  if (this.img === null) return;
  const gw = this.el.clientWidth, iw = this.img.w, ih = this.img.h;
  if (gw === 0) return;
  let drawWidth;
  if (gw < iw) {
   this.pw = gw; this.ph = int(Math.imul(ih, gw) / iw);
   drawWidth = gw - 5;
  } else { this.pw = iw; this.ph = ih; drawWidth = iw; }
  this.el.style.height = Math.max(0, this.ph) + 'px';
  this.canvas.width = Math.max(0, drawWidth); this.canvas.height = Math.max(0, this.ph);
  if (drawWidth > 0 && this.ph > 0) {
   const g = this.canvas.getContext('2d');
   const data = g.createImageData(drawWidth, this.ph);
   const color = previewUsesAlpha(this.img) ? getComputedStyle(this.el).backgroundColor : '';
   const backdrop = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/)?.slice(1).map(Number);
   data.data.set(scaledRGBA(this.img, drawWidth, this.ph, backdrop)); g.putImageData(data, 0, 0);
  }
 }
}
