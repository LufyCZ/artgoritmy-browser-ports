import {f,int} from '../Java.js';
import {Tile} from './Tile.js';
import {TileAlign} from './TileAlign.js';
import {TileFillStyle} from './TileFillStyle.js';
import {asColor,blackColor,setColorReference,colorReference} from './ColorReference.js';
export class TilesModel {
  static FLAG_FG=1; static FLAG_SIZE=2; static FLAG_ALIGN=4; static FLAG_FILL=8;
  constructor(cols,rows,width,height,spacing,margin,roundCorners) {
    if(arguments.length===1&&cols===null)throw new Error('java.lang.NullPointerException: Cannot invoke model.TilesModel.getCols() because model is null');
    if (cols instanceof TilesModel) {
      const model=cols; this.cols=model.cols; this.rows=model.rows; this.canvasWidth=model.canvasWidth; this.canvasHeight=model.canvasHeight; this.setBgColor(model.getBgColorReference());
      this.tiles=Array.from({length:this.rows},()=>Array(this.cols).fill(null));
      for(let x=0;x<this.cols;x++) for(let y=0;y<this.rows;y++) {const t=model.getTile(x,y); if(t!==null) this.tiles[y][x]=t.copy();}
      return;
    }
    if(rows<0 || cols<0) throw new Error('java.lang.NegativeArraySizeException: '+(rows<0?rows:cols));
    width=f(width);height=f(height);spacing=f(spacing);margin=f(margin);roundCorners=f(roundCorners);
    this.tiles=Array.from({length:rows},()=>Array(cols));
    for(let x=0;x<rows;x++) for(let y=0;y<cols;y++) this.tiles[x][y]=new Tile(f(margin+f(y*f(width+spacing))),f(margin+f(x*f(height+spacing))),width,height,roundCorners);
    this.canvasWidth=int(f(f(f(2*margin)+f(cols*width))+f((cols-1)*spacing)));
    this.canvasHeight=int(f(f(f(2*margin)+f(rows*height))+f((rows-1)*spacing)));
    this.cols=cols;this.rows=rows;this.setBgColor(blackColor);
  }
  getBgColor(){return this.bgColor;} setBgColor(c){setColorReference(this,'bgColor',c);}
  getBgColorReference(){return colorReference(this,'bgColor');}
  setFgColor(c){const ref=asColor(c);for(let x=0;x<this.rows;x++)for(let y=0;y<this.cols;y++)this.tiles[x][y].setColor(ref);}
  getCanvasWidth(){return this.canvasWidth;} getCanvasHeight(){return this.canvasHeight;}
  getTile(x,y){return x>=0&&x<this.cols&&y>=0&&y<this.rows?this.tiles[y][x]:null;}
  getCols(){return this.cols;} getRows(){return this.rows;}
  reset(flags){for(let x=0;x<this.rows;x++)for(let y=0;y<this.cols;y++){const t=this.tiles[x][y];if(flags&1)t.setColor(Tile.BASIC_COLOR_REFERENCE);if(flags&2){t.setWidthPercent(100);t.setHeightPercent(100);}if(flags&4)t.setAlign(TileAlign.ALIGN_CENTER);if(flags&8)t.setFill(TileFillStyle.FILL_SOLID);}}
}
