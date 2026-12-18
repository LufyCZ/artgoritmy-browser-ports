import { f, jint, div, ratio } from './Java.js';
import { frame } from './AlertDialog.js';

// Java 8's Linux XRender viewer uses a 16.16 inverse transform. Its
// nearest filter selects the lower pixel at an exact source-pixel boundary.
function viewerSamples(sw, sh, width, height) {
  const unit = 1 << 16;
  const axis = (length, source) => {
    const step = Math.floor(source / length * unit);
    return Int32Array.from({ length }, (_, x) => {
      const centre = Math.floor((x + 0.5) * step);
      return Math.max(0, Math.min(source - 1, Math.floor((centre - 1) / unit)));
    });
  };
  return [axis(width, sw), axis(height, sh)];
}

const mul8 = (x, y) => Math.floor((x * y + 127) / 255);

export class ImageViewer {
  constructor(myImg, raiseWindow) {
    if (!myImg) throw new Error('java.lang.NullPointerException');
    this.myImg = myImg;
    this.width = Math.min(800, Math.max(100, myImg.width));
    this.height = Math.min(600, Math.max(100, myImg.height));
    const { element, bar, close } = frame(`Rollage - Image Viewer "${myImg.source}" [${myImg.width}:${myImg.height}]`, 'viewer');
    this.element = element;
    element.setAttribute('role', 'dialog');
    element.tabIndex = -1;
    element.style.width = `${this.width}px`; element.style.height = `${this.height}px`;
    this.canvas = document.createElement('canvas'); element.append(this.canvas);
    document.body.append(element);
    raiseWindow(element);
    element.focus({ preventScroll: true });
    element.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      raiseWindow(element);
      if (!event.target.closest('button')) element.focus({ preventScroll: true });
    }, { capture: true });
    this.bindTitleDrag(bar);
    this.observer = new ResizeObserver(() => {
      this.width = element.clientWidth; this.height = element.clientHeight; this.paint();
    });
    this.observer.observe(element);
    close.onclick = () => { this.observer.disconnect(); element.remove(); };
    this.paint();
  }
  bindTitleDrag(bar) {
    let drag;
    bar.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
      const { left, top } = this.element.getBoundingClientRect();
      drag = { id: event.pointerId, x: event.clientX - left, y: event.clientY - top };
      bar.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    bar.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      const left = Math.max(0, Math.min(event.clientX - drag.x, innerWidth - bar.offsetHeight));
      const top = Math.max(0, Math.min(event.clientY - drag.y, innerHeight - bar.offsetHeight));
      this.element.style.left = `${left}px`;
      this.element.style.top = `${top}px`;
    });
    bar.addEventListener('lostpointercapture', event => {
      if (event.pointerId === drag?.id) drag = null;
    });
  }
  paint() {
    const cmpRatio = ratio(this.width, this.height);
    const imgRatio = ratio(this.myImg.width, this.myImg.height);
    let imgY = 0, imgX = 0, imgWidth = this.width, imgHeight = this.height;
    if (cmpRatio < imgRatio) {
      imgHeight = jint(f(f(this.width) / imgRatio));
      imgY = div(this.height - imgHeight, 2);
    } else {
      imgWidth = jint(f(f(this.height) * imgRatio));
      imgX = div(this.width - imgWidth, 2);
    }
    this.canvas.width = this.width; this.canvas.height = this.height;
    const ctx = this.canvas.getContext('2d');
    const data = ctx.createImageData(this.width, this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = (y * this.width + x) * 4;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = 192;
        data.data[i + 3] = 255;
      }
    }
    const [xs, ys] = viewerSamples(this.myImg.width, this.myImg.height, imgWidth, imgHeight);
    for (let y = 0; y < imgHeight; y++) {
      for (let x = 0; x < imgWidth; x++) {
        const px = this.myImg.getPixel(xs[x], ys[y]), a = px >>> 24;
        const i = ((y + imgY) * this.width + x + imgX) * 4;
        const background = mul8(255 - a, 192);
        data.data[i] = mul8(a, (px >> 16) & 255) + background;
        data.data[i + 1] = mul8(a, (px >> 8) & 255) + background;
        data.data[i + 2] = mul8(a, px & 255) + background;
      }
    }
    ctx.putImageData(data, 0, 0);
  }
}
