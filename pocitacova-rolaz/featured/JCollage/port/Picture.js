import { ImageTransform } from './ImageTransform.js';
import { PictureRotateOperations } from './PictureRotateOperations.js';
import { d2i, drawImage, scaleBilinear } from './BufferedImage.js';
import { encodePNG } from './ImageIO.js';

export class Picture {
  constructor(h,w) {
    this.panelH=h; this.panelW=w; this.imgW=0; this.imgH=0;
    this.img=null; this.isSet=false; this.scaleCoef=0.1;
    this.transform=new ImageTransform(); this.rotOper=new PictureRotateOperations();
    this.prolnuti=0; this.scale=0; this.smer=0; this.casti=0; this.roh=0; this.stred=0;
  }
  setPictureSize(h,w) { this.imgH=h; this.imgW=w; }
  setPictureOpt(prol,sm,sc,from,cast,roh,stred) {
    this.prolnuti=prol; this.smer=sm; this.scale=sc; this.casti=cast;
    this.zacatek=from-1; this.roh=roh; this.stred=stred;
  }
  setScaleCoef() {
    const w=d2i(this.panelW/this.imgW*1000), h=d2i(this.panelH/this.imgH*1000);
    this.scaleCoef=(w>h?h:w)/1000;
  }
  setAndScaleImageList(ImageList,miniGroup) {
    for(let i=0;i<miniGroup.getFirstEmptyIndex();i++) {
      const imgNew=miniGroup.getMiniature(i).getImage();
      ImageList.push(scaleBilinear(imgNew,this.imgW,this.imgH));
    }
  }
  proccesPictureMix(miniGroup) {
    const ImageList=[];
    this.setScaleCoef(); this.setAndScaleImageList(ImageList,miniGroup);
    switch(this.prolnuti) {
      case 0: this.img=this.transform.cihlovityObr(this.casti,ImageList,this.imgW,this.imgH,this.scale); this.isSet=true; break;
      case 1: this.img=this.transform.paprskovityObr(this.casti,ImageList,this.imgW,this.imgH,this.stred); this.isSet=true; break;
      case 2: this.img=this.transform.pruhovanyObr(this.casti,ImageList,this.smer,this.imgW,this.imgH,this.zacatek,this.scale); this.isSet=true; break;
      case 3: this.img=this.transform.kruznicovityObr(this.casti,ImageList,this.imgW,this.imgH,this.stred,this.scale); this.isSet=true; break;
      case 4: this.img=this.transform.rohovyObr(this.casti,ImageList,this.imgW,this.imgH,this.roh,this.scale); this.isSet=true; break;
      case 5: this.img=this.transform.schodoviteObr(this.casti,ImageList,this.imgW,this.imgH,this.smer,this.scale); this.isSet=true; break;
      case 6: this.img=this.transform.trojuhelnickyObr(this.casti,ImageList,this.imgW,this.imgH,this.smer,this.scale); this.isSet=true; break;
    }
  }
  savePicture() { return this.img===null?null:encodePNG(this.img); }
  flipSvisle() { this.img=this.rotOper.imageFlipVertical(this.img); }
  flipVodorovne() { this.img=this.rotOper.imageFlipHorizontal(this.img); }
  doDrawing(canvas) { drawImage(this.isSet?this.img:null,canvas,this.scaleCoef); }
  repaint() { if(this.canvas) this.doDrawing(this.canvas); }
}
