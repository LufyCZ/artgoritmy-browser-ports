import {f,int} from '../Java.js';
import {paintRoundTile,roundTileRows} from './RoundRaster.js';
import {ArtworkScrollAxis} from '../../../../../_runtime/artwork-scroll-axis.mjs';
import {installSwingWheelScrolling} from '../../../../../_runtime/swing-wheel.mjs';
export function tileGeometry(t){
  const width=f(t.getCanvasWidth()*f(t.getWidthPercent()/f(100))),height=f(t.getCanvasHeight()*f(t.getHeightPercent()/f(100)));
  const corners=f(f(f(t.getWidthPercent()+t.getHeightPercent())/f(130))*t.getRoundCorners());
  const x=int(f(f(t.getCanvasXPosition()+f(t.getCanvasWidth()/f(2)))-f(width/f(2)))),y=int(f(f(t.getCanvasYPosition()+f(t.getCanvasHeight()/f(2)))-f(height/f(2))));
  return {x,y,width:int(width),height:int(height),corners:int(corners)};
}
export class ExportRasterSizeError extends Error {}

// Java2D clearRect copies the background RGB to the opaque destination.
function fillRgb(data,start,end,color){
  const r=color>>>16&255,g=color>>>8&255,b=color&255;
  for(let i=start*4;i<end*4;i+=4){data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255;}
}

function visibleTile(t,clip){
  const bx=int(t.getCanvasXPosition()),by=int(t.getCanvasYPosition()),bw=int(t.getCanvasWidth()),bh=int(t.getCanvasHeight());
  if(bw<=0||bh<=0||clip.width<=0||clip.height<=0||bx+bw<=clip.x||by+bh<=clip.y||bx>=clip.x+clip.width||by>=clip.y+clip.height)return;
  const geometry=tileGeometry(t);
  if(geometry.width>0&&geometry.height>0)return geometry;
}

function* exportRows(model,clip){
  // ImageIO receives one full-image clip, so determine tile visibility once.
  const tiles=[];
  let coverageWidth=0;
  for(let y=0;y<model.getRows();y++)for(let x=0;x<model.getCols();x++){
    const tile=model.getTile(x,y),geometry=visibleTile(tile,clip);
    if(!geometry)continue;
    const rows=roundTileRows(clip,geometry,tile.getColor());
    if(!rows)continue;
    coverageWidth=Math.max(coverageWidth,rows.coverageWidth);
    tiles.push({rows,order:tiles.length});
  }
  tiles.sort((a,b)=>a.rows.top-b.rows.top);
  const row=new Uint8ClampedArray(clip.width*4),coverage=new Uint8Array(coverageWidth),active=[];
  const bg=model.getBgColor();
  let next=0;
  for(let y=0;y<clip.height;y++){
    for(let i=active.length-1;i>=0;i--)if(active[i].rows.bottom<=y)active.splice(i,1);
    if(tiles[next]?.rows.top===y){
      while(tiles[next]?.rows.top===y)active.push(tiles[next++]);
      // Overlapping tiles must still composite in the original model order.
      active.sort((a,b)=>a.order-b.order);
    }
    fillRgb(row,0,clip.width,bg);
    for(const tile of active)tile.rows.paintRow(row,0,y,coverage);
    yield row;
  }
}

export class PaintPanel {
  constructor(canvas,viewport,extent){
    this.canvas=canvas;this.viewport=viewport;this.model=null;
    this.horizontal=new ArtworkScrollAxis(viewport,extent,true);
    this.vertical=new ArtworkScrollAxis(viewport,extent,false);
    const scrollBy=(axis,distance)=>{
      axis.scrollTo(axis.position()+distance);
      if(axis.compressed)this.repaint();
    };
    viewport.addEventListener('scroll',()=>this.repaint());
    viewport.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.shiftKey)return;
      const step=e.key==='PageUp'?-1:e.key==='PageDown'?1:0;
      if(step){
        e.preventDefault();
        if(e.ctrlKey)scrollBy(this.horizontal,step*viewport.clientWidth);
        else scrollBy(this.vertical,step*viewport.clientHeight);
        return;
      }
      if(e.key==='Home'||e.key==='End'){
        e.preventDefault();
        if(e.ctrlKey){
          const atStart=e.key==='Home';
          this.horizontal.scrollTo(atStart?0:this.horizontal.maximum());
          this.vertical.scrollTo(atStart?0:this.vertical.maximum());
          if(this.horizontal.compressed||this.vertical.compressed)this.repaint();
        }
        return;
      }
      const shift={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
      if(!shift||e.ctrlKey)return;
      e.preventDefault();
      if(shift[0])scrollBy(this.horizontal,shift[0]);
      else scrollBy(this.vertical,shift[1]);
    });
    installSwingWheelScrolling(viewport,(horizontal,distance)=>scrollBy(horizontal?this.horizontal:this.vertical,distance));
    new ResizeObserver(()=>this.repaint()).observe(viewport);
  }
  setPreferredSize(w,h){this.horizontal.setSize(w);this.vertical.setSize(h);}
  repaint(){
    const {canvas,viewport}=this,w=viewport.clientWidth,h=viewport.clientHeight;
    if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    if(w===0||h===0)return;
    // Swing paints only the visible clip. The scroll extent is independent of
    // the bitmap, so a long document cannot exceed the Canvas size limit here.
    const clip={
      x:this.horizontal.position(),
      y:this.vertical.position(),
      width:w,height:h,
    };
    const {data}=this.rasterize(this.model,clip,0xeeeeee);
    canvas.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
  }
  rasterize(model,clip,gutter=0){
    const {width,height}=clip,data=new Uint8ClampedArray(width*height*4);
    const image={width,height,data};
    const left=Math.max(0,-clip.x),top=Math.max(0,-clip.y);
    const right=model?Math.min(width,model.getCanvasWidth()-clip.x):0;
    const bottom=model?Math.min(height,model.getCanvasHeight()-clip.y):0;
    const bg=model?.getBgColor()??0;
    if(left===0&&right===width&&top===0&&bottom===height)fillRgb(data,0,width*height,bg);
    else {
      fillRgb(data,0,width*height,gutter);
      if(left<right)for(let y=top;y<bottom;y++)fillRgb(data,y*width+left,y*width+right,bg);
    }
    if(model)for(let y=0;y<model.getRows();y++)for(let x=0;x<model.getCols();x++)this.paintTile(image,model.getTile(x,y),clip);
    return image;
  }
  paintTile(image,t,clip){
    const geometry=visibleTile(t,clip);
    // Swing's view transform moves the shape into device coordinates before
    // Pisces rounds edge steps. Keep the original model-space culling above.
    if(geometry)paintRoundTile(image.data,image.width,
      {x:0,y:0,width:clip.width,height:clip.height},geometry,t.getColor(),clip.x,clip.y);
  }
  export(model){
    const width=model.getCanvasWidth(),height=model.getCanvasHeight();
    if(width<=0||height<=0)throw new Error(`java.lang.IllegalArgumentException: Width (${width}) and height (${height}) cannot be <= 0`);
    // Java 8's TYPE_INT_RGB raster cannot address more than a signed int's
    // worth of pixels. Check before allocating either the bitmap or PNG rows.
    if(width*height>0x7fffffff){
      const sizeError=Math.imul(width,height)<0?'java.lang.NegativeArraySizeException':
        `java.lang.IllegalArgumentException: Dimensions (width=${width} height=${height}) are too large`;
      throw new ExportRasterSizeError(sizeError);
    }
    return {width,height,rows:exportRows(model,{x:0,y:0,width,height})};
  }
}
