import {hsl2rgb} from './SDIMain.files.js';
export function symetriebmp(sym,img){
 const {width:w,height:h,pixels:p}=img;
 const swap=(x,y,u,v)=>{let a=(y*w+x)*4,b=(v*w+u)*4;for(let k=0;k<4;k++){let c=p[a+k];p[a+k]=p[b+k];p[b+k]=c;}};
 switch(sym){case 1:for(let j=0;j<Math.trunc(h/2);j++)for(let i=0;i<w;i++)swap(i,j,i,h-1-j);break;case 2:for(let i=0;i<Math.trunc(w/2);i++)for(let j=0;j<h;j++)swap(i,j,w-1-i,j);break;case 3:for(let j=0;j<Math.trunc(h/2);j++)for(let i=0;i<w;i++)swap(i,j,w-1-i,h-1-j);break;}
}
export function rotacebmp(rot,img){
 const {width:w,height:h,pixels:p}=img;
 const get=(x,y)=>p.slice((y*w+x)*4,(y*w+x)*4+4),put=(x,y,c)=>p.set(c,(y*w+x)*4);
 if(rot===1||rot===2)for(let j=0;j<Math.trunc(h/2);j++)for(let i=j;i<w-1-j;i++){
  const col=get(i,j);
  if(rot===1){put(i,j,get(j,h-1-i));put(j,h-1-i,get(w-1-i,h-1-j));put(w-1-i,h-1-j,get(w-1-j,i));put(w-1-j,i,col);}
  else{put(i,j,get(w-1-j,i));put(w-1-j,i,get(w-1-i,h-1-j));put(w-1-i,h-1-j,get(j,h-1-i));put(j,h-1-i,col);}
 }
 if(rot===3)symetriebmp(3,img);
}
export function akcebmp(akce,kolik,img,koefztmavnuti=0.2){const p=img.pixels,k=Math.trunc(255*koefztmavnuti*kolik);for(let i=0;i<p.length;i+=4)for(let j=0;j<3;j++){if(akce===1&&(kolik&1))p[i+j]^=255;if(akce===2&&kolik>0)p[i+j]=Math.min(255,p[i+j]+k);if(akce===3&&kolik>0)p[i+j]=Math.max(0,p[i+j]-k);}}
export function monochrome(k,rgb){const pixels=new Uint8Array(k*k*4);for(let i=0;i<pixels.length;i+=4)pixels.set([...rgb,255],i);return {width:k,height:k,pixels};}
function invert(img,x,y){if(x<0||y<0||x>=img.width||y>=img.height)return;let i=(y*img.width+x)*4;for(let j=0;j<3;j++)img.pixels[i+j]^=255;}
// Win32 LineTo excludes the final point; each crossing is inverted independently.
export function lineTo(img,x,y,u,v,width=1){x=Math.trunc(x);y=Math.trunc(y);u=Math.trunc(u);v=Math.trunc(v);const dx=Math.abs(u-x),dy=-Math.abs(v-y),sx=x<u?1:-1,sy=y<v?1:-1;let err=dx+dy;while(x!==u||y!==v){if(width===1)invert(img,x,y);else{for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if((dx===0&&j===0)||(dy===0&&i===0)||(dx!==0&&dy!==0&&i===0))invert(img,x+i,y+j);}const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}}
// A 3px GDI pen on Arthur's 45° corner-to-corner axes covers four columns per
// scanline, biased left by half a pixel. The bitmap clips both endpoint caps.
function diagonalAxis(img,v,slash){for(let y=0;y<v;y++){const x=slash?v-y:y;for(let i=-2;i<=1;i++)invert(img,x+i,y);}}
export function vykreslitosy(img,o){const v=o.rozmermatice*o.rozmerprvku;switch(o.symetrie){case 3:case 1:lineTo(img,0,v/2,v,v/2,3);if(o.symetrie===1)break;case 2:lineTo(img,v/2,0,v/2,v,3);break;case 6:case 4:diagonalAxis(img,v,false);if(o.symetrie===4)break;case 5:diagonalAxis(img,v,true);break;}}
export function render(proj,rastr=false,osy=false){
 const o=proj.obraz,k=o.rozmerprvku,n=o.rozmermatice,v=k*n;
 if(v<1||v>32767||v*v>67108864)throw new RangeError('Out of memory.');
 const img=monochrome(v,hsl2rgb(proj,o.barvapozadi));
 for(let x=0;x<n;x++)for(let y=0;y<n;y++){
  const p=o.obsazeni(x,y);if(!p)continue;let tile;
  if(p.index<0)tile=monochrome(k,hsl2rgb(proj,p.barva));
  else{const s=proj.symboly[p.index];if(!s)throw Error('Access violation');tile={width:s.width,height:s.height,pixels:s.pixels.slice()};symetriebmp(p.symetrie,tile);rotacebmp(p.otoceni,tile);}
  akcebmp(p.akce,p.pocetakci,tile);
  for(let j=0;j<Math.min(k,tile.height);j++){const row=tile.pixels.subarray(j*tile.width*4,(j*tile.width+Math.min(k,tile.width))*4);img.pixels.set(row,((y*k+j)*v+x*k)*4);}
 }
 if(rastr)for(let i=0;i<n;i++)for(let j=0;j<n;j++){let x=i*k,y=j*k;lineTo(img,x,y,x,y+k);lineTo(img,x,y,x+k,y);}
 if(osy)vykreslitosy(img,o);return img;
}
export function blit(canvas,img){canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.pixels),img.width,img.height),0,0);}
// Persistent display bitmap: Show applies the same deferred repaint bits as Form2.
export class TForm2 {
 constructor(projekt){this.projekt=projekt;this.rastr=false;this.osysymetrie=false;this.prekreslit=0;this.zmenarozmeruobrazu();}
 get p(){return this.projekt();}
 zmenarozmeruobrazu(){this.rastr=this.osysymetrie=false;const o=this.p.obraz;this.image=monochrome(o.rozmermatice*o.rozmerprvku,hsl2rgb(this.p,o.barvapozadi));this.vykreslitbarvyvobrazu();this.vykreslitpozadiobrazu();}
 vykreslitosy(){vykreslitosy(this.image,this.p.obraz);}
 cells(x,y,fn){const n=this.p.obraz.rozmermatice;if(x>=0)fn(x,y);else for(let i=0;i<n;i++)for(let j=0;j<n;j++)fn(i,j);}
 tile(x,y,img){const k=this.p.obraz.rozmerprvku;for(let j=0;j<img.height;j++){const row=img.pixels.subarray(j*img.width*4,(j+1)*img.width*4);this.image.pixels.set(row,((y*k+j)*this.image.width+x*k)*4);}}
 grid(x,y){if(this.rastr){const k=this.p.obraz.rozmerprvku;lineTo(this.image,x*k,y*k,x*k,y*k+k);lineTo(this.image,x*k,y*k,x*k+k,y*k);}}
 vykreslitpozadiobrazu(x=-1,y=-1){const p=this.p,o=p.obraz,k=o.rozmerprvku;if(this.osysymetrie)this.vykreslitosy();const tile=monochrome(k,hsl2rgb(p,o.barvapozadi));this.cells(x,y,(x,y)=>{if(o.obsazeni(x,y)===null){this.tile(x,y,tile);this.grid(x,y);}});if(this.osysymetrie)this.vykreslitosy();}
 prvky(x,y,colorsOnly){const p=this.p,o=p.obraz,k=o.rozmerprvku;if(this.osysymetrie)this.vykreslitosy();this.cells(x,y,(x,y)=>{const element=o.obsazeni(x,y);if(!element||(colorsOnly&&element.index>=0))return;let tile;if(element.index<0)tile=monochrome(k,hsl2rgb(p,element.barva));else{const s=p.symboly[element.index];tile={width:s.width,height:s.height,pixels:s.pixels.slice()};symetriebmp(element.symetrie,tile);rotacebmp(element.otoceni,tile);}akcebmp(element.akce,element.pocetakci,tile);this.tile(x,y,tile);this.grid(x,y);});if(this.osysymetrie)this.vykreslitosy();}
 vykreslitprvkyobrazu(x=-1,y=-1){this.prvky(x,y,false);} vykreslitbarvyvobrazu(x=-1,y=-1){this.prvky(x,y,true);}
 vykreslitobraz(){this.vykreslitprvkyobrazu();this.vykreslitpozadiobrazu();}
 zobrazit(){if(this.prekreslit&1)this.vykreslitprvkyobrazu();if(this.prekreslit&2)this.vykreslitpozadiobrazu();this.prekreslit=0;}
 prepnutirastru(){const o=this.p.obraz;if(o.rozmerprvku<=3)return false;this.rastr=!this.rastr;for(let i=0;i<o.rozmermatice;i++)for(let j=0;j<o.rozmermatice;j++){const k=o.rozmerprvku;lineTo(this.image,i*k,j*k,i*k,j*k+k);lineTo(this.image,i*k,j*k,i*k+k,j*k);}return true;}
 prepnutiossymetrie(){if(this.image.width<=10)return false;this.osysymetrie=!this.osysymetrie;this.vykreslitosy();return true;}
 exportImage(){const grid=this.rastr,axes=this.osysymetrie;if(grid)this.prepnutirastru();if(axes)this.prepnutiossymetrie();const image={width:this.image.width,height:this.image.height,pixels:this.image.pixels.slice()};if(grid)this.prepnutirastru();if(axes)this.prepnutiossymetrie();return image;}
}
