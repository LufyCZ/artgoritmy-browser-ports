export class Picture {
  constructor(width,height,color=[0,0,0],data=null) {
    if(width<=0||height<=0) throw Error(`Width (${width}) and height (${height}) cannot be <= 0`);
    this.width=width; this.height=height; this.data=data ? new Uint8Array(data) : new Uint8Array(width*height*3);
    if(!data){
      // Java2D SrcOver fills an opaque black TYPE_INT_RGB buffer.
      const [r,g,b,a=255]=color;
      const rgb=a===255?[r,g,b]:[r,g,b].map(v=>Math.floor((v*a+127)/255));
      for(let i=0;i<this.data.length;i+=3)this.data.set(rgb,i);
    }
  }
  clone(){return new Picture(this.width,this.height,null,this.data);}
  getRGB(x,y){ if(x<0||y<0||x>=this.width||y>=this.height)throw Error('Coordinate out of bounds!'); const i=(y*this.width+x)*3; return this.data.slice(i,i+3); }
  setRGB(x,y,c){this.data.set(c,(y*this.width+x)*3);}
}
