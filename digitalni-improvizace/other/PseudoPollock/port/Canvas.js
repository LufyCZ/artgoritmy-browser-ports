import { BCurveList } from './BCurveList.js';
import { Color } from './Java.js';
import { Raster } from './Raster.js';
import { CanvasScrollbar } from './CanvasScrollbar.js';
import { ArtworkScrollAxis } from '../../../../_runtime/artwork-scroll-axis.mjs';
import { swingWheelDistance } from '../../../../_runtime/swing-wheel.mjs';
export class Canvas {
  constructor(element) {
    this.element = element;
    this.bcList = new BCurveList();
    this.width = 400; this.height = 300; this.background = Color.WHITE;
    this.pending = false;
    this.viewport = element.parentElement.querySelector('#desk');
    const extent = this.viewport.querySelector('#canvasExtent');
    this.horizontal = new ArtworkScrollAxis(this.viewport, extent, true);
    this.vertical = new ArtworkScrollAxis(this.viewport, extent, false);
    this.horizontalBar = new CanvasScrollbar(this.viewport,this.horizontal,true,() => this.repaint());
    this.verticalBar = new CanvasScrollbar(this.viewport,this.vertical,false,() => this.repaint());
    this.viewport.addEventListener('scroll', () => this.repaint());
    this.viewport.addEventListener('wheel', event => this.scrollWheel(event), {passive: false});
    new ResizeObserver(() => this.repaint()).observe(this.viewport);
  }
  scrollWheel(event) {
    const pane = this.viewport;
    const mode = event.deltaMode;
    const horizontal = event.shiftKey || !event.deltaY || pane.style.overflowY !== 'scroll';
    const delta = horizontal ? event.deltaX || event.deltaY : event.deltaY;
    const overflow = horizontal ? pane.style.overflowX : pane.style.overflowY;
    if (!delta || overflow !== 'scroll') return;
    event.preventDefault();
    const advance = swingWheelDistance(mode, delta, horizontal ? pane.clientWidth : pane.clientHeight);
    const axis = horizontal ? this.horizontal : this.vertical;
    axis.scrollTo(axis.position() + advance);
    if (axis.compressed) this.repaint();
  }
  setbcList(bcl) { this.bcList = bcl; }
  setSize(d) { this.width = d.width; this.height = d.height; this.repaint(); }
  setMinimumSize(d) { this.minimumSize = d; }
  setPreferredSize(d) { this.preferredSize = d; }
  setMaximumSize(d) { this.maximumSize = d; }
  getWidth() { return this.width; }
  getHeight() { return this.height; }
  getBackground() { return this.background; }
  setBackground(c) { this.background = c; this.repaint(); }
  resizeViewport(maxWidth, maxHeight) {
    const pane = this.viewport;
    const x = this.horizontal.position(), y = this.vertical.position();
    const horizontal = this.width > maxWidth, vertical = this.height > maxHeight;
    const width = Math.max(0,Math.min(this.width,maxWidth) - (vertical ? CanvasScrollbar.thickness : 0));
    const height = Math.max(0,Math.min(this.height,maxHeight) - (horizontal ? CanvasScrollbar.thickness : 0));
    pane.style.width = width + 'px';
    pane.style.height = height + 'px';
    pane.style.overflowX = horizontal ? 'scroll' : 'hidden';
    pane.style.overflowY = vertical ? 'scroll' : 'hidden';
    // Swing clamps against the new viewport and drawing together. Avoid
    // letting the browser clamp against the previous drawing in between.
    this.updateExtent();
    this.horizontal.scrollTo(x);
    this.vertical.scrollTo(y);
    this.horizontalBar.layout(width,height,horizontal);
    this.verticalBar.layout(width,height,vertical);
  }
  updateExtent() {
    this.horizontal.setSize(this.width);
    this.vertical.setSize(this.height);
  }
  repaint() {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      try { this.paintComponent(); } catch (e) { this.onError(e); }
    });
  }
  paintComponent() {
    const width = Math.max(0, this.width), height = Math.max(0, this.height);
    this.updateExtent();
    this.horizontalBar.update();
    this.verticalBar.update();
    // Swing clips painting to its JScrollPane. Keep the document extent without
    // allocating an HTML Canvas or WebAssembly raster as large as the project.
    const w = Math.min(width, this.viewport.clientWidth), h = Math.min(height, this.viewport.clientHeight);
    if (this.element.width !== w) this.element.width = w;
    if (this.element.height !== h) this.element.height = h;
    if (w === 0 || h === 0) return;
    const g = new Raster(w, h, this.background, this.horizontal.position(), this.vertical.position());
    try {
      this.bcList.drawCurves(g);
      // Paint owns a copy because a following raster call can grow WASM memory.
      const copy = new Uint8ClampedArray(g.pixels);
      this.element.getContext('2d').putImageData(new ImageData(copy, w, h), 0, 0);
    } finally {
      g.dispose();
    }
  }
}
