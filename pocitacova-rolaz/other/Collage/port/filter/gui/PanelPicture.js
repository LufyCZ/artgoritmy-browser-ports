import {element} from './Dialogs.js';
export function canvasFor(pic){const canvas=element('canvas',{width:pic.width,height:pic.height,ariaLabel:'Image'}),ctx=canvas.getContext('2d'),img=ctx.createImageData(pic.width,pic.height);for(let i=0,j=0;i<pic.data.length;i+=3,j+=4){img.data[j]=pic.data[i];img.data[j+1]=pic.data[i+1];img.data[j+2]=pic.data[i+2];img.data[j+3]=255;}ctx.putImageData(img,0,0);return canvas;}
export class PanelPicture{
 constructor(el){this.el=el;this.pic=null;this.observer=new ResizeObserver(()=>this.position());this.observer.observe(el);}
 position(){if(this.frame){this.frame.style.left=(Math.trunc(this.el.clientWidth/2-this.pic.width/2)-1)+'px';this.frame.style.top=(Math.trunc(this.el.clientHeight/2-this.pic.height/2)-1)+'px';}}
 updateView(pic){this.pic=pic?.clone()||null;this.el.replaceChildren();this.frame=null;if(pic){this.frame=element('span',{class:'imageFrame',style:{width:pic.width+'px',height:pic.height+'px'}},[canvasFor(pic)]);this.el.append(this.frame);this.position();}}
 getPicture(){return this.pic.clone();}
}
