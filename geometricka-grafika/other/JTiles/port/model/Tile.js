import {f,opaque} from '../Java.js';
import {TileAlign} from './TileAlign.js';
import {TileFillStyle} from './TileFillStyle.js';
import {newColor,setColorReference,colorReference} from './ColorReference.js';
export class Tile {
  static BASIC_COLOR = opaque(0xaaaaaa);
  static BASIC_COLOR_REFERENCE = newColor(Tile.BASIC_COLOR);
  constructor(x,y,width,height,roundCorners) {
    this.canvasX=f(x); this.canvasY=f(y); this.canvasWidth=f(width); this.canvasHeight=f(height);
    this.widthPercent=f(100); this.heightPercent=f(100); this.align=TileAlign.ALIGN_CENTER;
    this.setColor(Tile.BASIC_COLOR_REFERENCE); this.fill=TileFillStyle.FILL_SOLID; this.contour=f(0); this.insideBlock=f(0); this.roundCorners=f(roundCorners);
  }
  copy() { const clone=Object.assign(Object.create(Tile.prototype),this);clone.setColor(colorReference(this,'color'));return clone; }
  getCanvasXPosition() { return this.canvasX; } setCanvasXPosition(v) { this.canvasX=f(v); }
  getCanvasYPosition() { return this.canvasY; } setCanvasYPosition(v) { this.canvasY=f(v); }
  getCanvasWidth() { return this.canvasWidth; } setCanvasWidth(v) { this.canvasWidth=f(v); }
  getCanvasHeight() { return this.canvasHeight; } setCanvasHeight(v) { this.canvasHeight=f(v); }
  getWidthPercent() { return this.widthPercent; } setWidthPercent(v) { this.widthPercent=f(v); }
  getHeightPercent() { return this.heightPercent; } setHeightPercent(v) { this.heightPercent=f(v); }
  getAlign() { return this.align; } setAlign(v) { this.align=v; }
  getColor() { return this.color; } setColor(v) { setColorReference(this,'color',v); }
  getFill() { return this.fill; } setFill(v) { this.fill=v; }
  getContour() { return this.contour; } setContour(v) { this.contour=f(v); }
  getInsideBlock() { return this.insideBlock; } setInsideBlock(v) { this.insideBlock=f(v); }
  getRoundCorners() { return this.roundCorners; } setRoundCorners(v) { this.roundCorners=f(v); }
}
