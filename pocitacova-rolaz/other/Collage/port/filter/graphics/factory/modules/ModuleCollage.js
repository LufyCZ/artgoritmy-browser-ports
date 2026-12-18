import {AModule} from './AModule.js';
import {Picture} from '../../Picture.js';
import {Random,f} from '../../../../Java.js';
import {affineTile} from '../../../../Java2D.js';
export class ModuleCollage extends AModule {
 constructor(){super([['inputImage','PICTURE'],['backgroundColor','COLOR'],['repeats','INT'],['scaleLim','FLOAT']],'Collage');}
 getModuleResult(v,rand=new Random()){
 const inputImage=v.inputImage.value,resImage=new Picture(inputImage.width,inputImage.height,v.backgroundColor.value),scaleLim=v.scaleLim.value;
 for(let i=0;i<v.repeats.value;i++){
 const x=rand.nextInt(inputImage.width),y=rand.nextInt(inputImage.height);
 const w=Math.max(1,rand.nextInt(inputImage.width-x)),h=Math.max(1,rand.nextInt(inputImage.height-y));
 const scale=f(rand.nextFloat()+scaleLim),angle=rand.nextDouble()*2*Math.PI;
 const dx=rand.nextInt(resImage.width)-Math.trunc(w/2),dy=rand.nextInt(resImage.height)-Math.trunc(h/2);
 affineTile(inputImage,x,y,w,h,scale,angle,resImage,dx,dy);
 }
 return resImage;
 }
}
