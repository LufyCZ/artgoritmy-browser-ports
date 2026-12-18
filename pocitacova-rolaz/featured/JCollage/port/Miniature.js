import { d2i, drawImage, imageRequired, javaError } from './BufferedImage.js';
import { PictureRotateOperations } from './PictureRotateOperations.js';
import { readImage } from './ImageIO.js';

export class Miniature {
  constructor(w,h) {
    this.name = '';
    this.panelH = h; this.panelW = w;
    this.img = null;
    this.isSet = false; this.scaleCoef = 1; this.sizeCount = -1;
    this.rotOper = new PictureRotateOperations();
  }
  async loadImage(file, filename = file?.name) {
    if (!filename) return false;
    this.fileName = file; this.name = filename;
    if (!file) throw javaError('IIOException', 'Cant read miniature image!');
    try { this.img = await readImage(file); }
    catch (error) {
      if (error.name === 'IIOException') throw javaError('IIOException', 'Cant read miniature image!');
      throw error;
    }
    this.isSet = true;
    // ImageIO has replaced the source with null. Swing's next repaint
    // clears the thumbnail even though reading the dimensions fails.
    if (this.img === null) this.repaint();
    imageRequired(this.img);
    this.sizeCount = (this.img.height + this.img.width) | 0;
    this.setScaleCoef();
    return true;
  }
  setScaleCoef() {
    const w = d2i(this.panelW / this.img.width * 1000);
    const h = d2i(this.panelH / this.img.height * 1000);
    this.scaleCoef = (w > h ? h : w) / 1000;
  }
  getImage() { return this.img; }
  setImage(img) {
    this.img = img;
    imageRequired(img);
    this.sizeCount = (img.height + img.width) | 0;
    this.setScaleCoef();
  }
  getIsSet() { return this.isSet; }
  getSizeCount() { return this.sizeCount; }
  resetMini() { this.img = null; this.isSet = false; this.name = ''; this.scaleCoef = 1; this.sizeCount = -1; }
  flipHorizontal() { this.img = this.rotOper.imageFlipHorizontal(this.img); }
  flipVertical() { this.img = this.rotOper.imageFlipVertical(this.img); }
  doDrawing(canvas) { drawImage(this.isSet ? this.img : null, canvas, this.scaleCoef); }
  repaint() { if (this.canvas) this.doDrawing(this.canvas); }
}
