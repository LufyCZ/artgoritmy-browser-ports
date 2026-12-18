import { Miniature } from './Miniature.js';
import { listGet, imageRequired } from './BufferedImage.js';

export class MiniGroup {
  constructor(h,w) {
    this.minH=h; this.minW=w; this.wPicture=0; this.hPicture=0;
    this.miniCount=6; this.miniList=[];
    for(let i=0;i<this.miniCount;i++) this.createOneMini(i);
  }
  createOneMini(i) { this.miniList.push(new Miniature(this.minW,this.minH)); }
  getMiniature(i) { return listGet(this.miniList,i); }
  horizontalFlip(index) { this.getMiniature(index).flipHorizontal(); this.getMiniature(index).repaint(); }
  verticalFlip(index) { this.getMiniature(index).flipVertical(); this.getMiniature(index).repaint(); }
  swap(index1,index2) {
    const tmp=this.getMiniature(index1).getImage();
    this.getMiniature(index1).setImage(this.getMiniature(index2).getImage());
    this.getMiniature(index2).setImage(tmp);
    this.getMiniature(index1).repaint(); this.getMiniature(index2).repaint();
  }
  deleteItem(i) {
    const last=this.getFirstEmptyIndex();
    for(let u=i;u<=last-1;u++) {
      if(u===last-1) this.getMiniature(u).resetMini();
      else this.getMiniature(u).setImage(this.getMiniature(u+1).getImage());
      this.getMiniature(u).repaint();
    }
  }
  getMiniCount() { return this.miniCount; }
  getFirstEmptyIndex() {
    for(let i=0;i<this.miniCount;i++) if(!this.getMiniature(i).getIsSet()) return i;
    return this.miniCount;
  }
  checkSet(i) { return this.getMiniature(i).getIsSet(); }
  getSizeW() { return this.wPicture; }
  getSizeH() { return this.hPicture; }
  setPictureSize() {
    const sizeCoord=[0,1,2,3,4,5];
    let i=0;
    while(i<this.miniList.length) {
      if(i+1!==this.miniCount) {
        if(this.getMiniature(i).getSizeCount()!==-1) {
          if(this.getMiniature(i+1).getSizeCount()!==-1) {
            if(this.getMiniature(i).getSizeCount()<this.getMiniature(i+1).getSizeCount()) sizeCoord[i+1]=-1;
            else sizeCoord[i]=-1;
          } else sizeCoord[i+1]=-1;
        } else { sizeCoord[i]=-1; sizeCoord[i+1]=-1; }
      }
      i+=2;
    }
    let index, last=0, ii=0;
    for(let u=0;u<sizeCoord.length;u++) if(sizeCoord[u]!==-1) last++;
    while(last>1) {
      if(ii<sizeCoord.length) {
        if(sizeCoord[ii]!==-1) {
          if((index=this.getNextArrayVal(sizeCoord,ii+1))!==-1) {
            // Preserve the original ii+1 (which is not always index).
            if(this.getMiniature(ii).getSizeCount()<this.getMiniature(index).getSizeCount()) sizeCoord[ii+1]=-1;
            else sizeCoord[ii]=-1;
            last--;
          }
        } else ii++;
      }
    }
    for(let u=0;u<sizeCoord.length;u++) if(sizeCoord[u]!==-1) {
      imageRequired(this.getMiniature(u).getImage());
      this.hPicture=this.getMiniature(u).getImage().height;
      this.wPicture=this.getMiniature(u).getImage().width;
      break;
    }
  }
  getNextArrayVal(sizeCoord,i) {
    for(let e=i;e<sizeCoord.length;e++) if(sizeCoord[e]!==-1) return e;
    return -1;
  }
}
