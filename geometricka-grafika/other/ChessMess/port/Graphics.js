export function stretchSampleIndices(sourceSize,destinationSize){
  return Uint32Array.from({length:destinationSize},(_,index)=>
    Math.floor((2*index+1)*sourceSize/(2*destinationSize)));
}

export class GDI {
  constructor(width, height) {
    this.width=width;this.height=height;this.pixels=new Uint32Array(width*height).fill(0xffffff);
    this.Brush={Color:0xffffff};this.Pen={Color:0,Style:'psSolid'};this.Handle=this;
    this.current=[0,0];this.recording=false;this.path=[];this.winding=false;
  }
  pixel(x,y,color) { if(x>=0&&y>=0&&x<this.width&&y<this.height)this.pixels[y*this.width+x]=color&0xffffff; }
  FillRect([l,t,r,b]) {
    for(let y=Math.max(0,t);y<Math.min(this.height,b);y++)this.pixels.fill(this.Brush.Color&0xffffff,y*this.width+Math.max(0,l),y*this.width+Math.min(this.width,r));
  }
  MoveTo(x,y) { this.current=[x,y]; }
  LineTo(x,y) {this.line(this.current,[x,y],false);this.current=[x,y];}
  line([x,y],[ex,ey],includeEnd=false) {
    if(this.Pen.Style==='psClear')return;
    const dx=Math.abs(ex-x),dy=Math.abs(ey-y),sx=x<ex?1:-1,sy=y<ey?1:-1;
    let err=dx-dy;
    while(x!==ex||y!==ey) {
      this.pixel(x,y,this.Pen.Color);
      const e=err*2;
      // GDI's cosmetic line takes the left or upper pixel at a tie,
      // including when the polygon edge runs in the negative direction.
      if(e>-dy||(e===-dy&&sx<0)){err-=dy;x+=sx;}
      if(e<dx||(e===dx&&sy<0)){err+=dx;y+=sy;}
    }
    if(includeEnd)this.pixel(ex,ey,this.Pen.Color);
  }
  fill(points,winding=false) {
    if(points.length<3)return;
    const minY=Math.max(0,Math.min(...points.map(p=>p[1]))),maxY=Math.min(this.height,Math.max(...points.map(p=>p[1])));
    for(let y=Math.ceil(minY);y<maxY;y++) {
      const hits=[];
      for(let i=0,j=points.length-1;i<points.length;j=i++) {
        const a=points[j],b=points[i];
        if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))hits.push([a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]),b[1]>a[1]?1:-1]);
      }
      hits.sort((a,b)=>a[0]-b[0]);let count=0,start=0;
      for(const [x,delta] of hits) {
        const prev=count;count=winding?count+delta:count^1;
        if(prev===0&&count!==0)start=x;
        if(prev!==0&&count===0) {
          const l=Math.max(0,Math.ceil(start)),r=Math.min(this.width,Math.ceil(x));
          if(r>l)this.pixels.fill(this.Brush.Color&0xffffff,y*this.width+l,y*this.width+r);
        }
      }
    }
  }
  Polygon(points) {
    this.fill(points,this.winding);
    for(let i=0;i<points.length;i++)this.line(points[i],points[(i+1)%points.length]);
  }
  curveLine(a,b,previous) {
    if(this.Pen.Style==='psClear')return;
    // GIQ tests pixel diamonds before rounding vertices, retaining the 28.4 fractions.
    const u=a[0]+a[1],v=a[0]-a[1],du=b[0]+b[1]-u,dv=b[0]-b[1]-v;
    for(let y=Math.max(0,Math.ceil(Math.min(a[1],b[1])-.5));y<=Math.min(this.height-1,Math.floor(Math.max(a[1],b[1])+.5));y++)
    for(let x=Math.max(0,Math.ceil(Math.min(a[0],b[0])-.5));x<=Math.min(this.width-1,Math.floor(Math.max(a[0],b[0])+.5));x++) {
      let enter=0,exit=1;
      for(const [z,d,c] of [[u,du,x+y],[v,dv,x-y]]) {
        if(d===0) {if(z<=c-.5||z>=c+.5){exit=-1;break;}}
        else {
          let t0=(c-.5-z)/d,t1=(c+.5-z)/d;
          if(t0>t1)[t0,t1]=[t1,t0];
          enter=Math.max(enter,t0);exit=Math.min(exit,t1);
        }
      }
      // The next chord owns a shared boundary exit only if the previous one
      // approached through the interior. An exterior tangent only touches it.
      const approaches=(z,c,p)=>z===c-.5?p>z:z===c+.5?p<z:true;
      const sharedExit=enter===0&&exit===0&&previous&&
        approaches(u,x+y,previous[0]+previous[1])&&approaches(v,x-y,previous[0]-previous[1]);
      // At an interior half-pixel tie, GIQ takes the upper or left pixel
      // independently of traversal direction. The selected diamond is only
      // touched at its bottom or right tip, rather than crossed.
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const interiorTie=enter===exit&&enter>0&&enter<1&&(
        Math.abs(dx)>Math.abs(dy) ? (y+.5-a[1])*dx===(x-a[0])*dy :
        Math.abs(dy)>Math.abs(dx) && (x+.5-a[0])*dy===(y-a[1])*dx
      );
      if((enter<exit||sharedExit||interiorTie)&&exit<1)this.pixel(x,y,this.Pen.Color);
    }
  }
  PolyBezier(points) {
    const flat=[points[0]];
    const subdivide=(a,b,c,d,depth=0)=>{
      // The second derivative bound of 4 limits chord error to half a pixel.
      const error=Math.max(...a.map((v,k)=>Math.max(Math.abs(v-2*b[k]+c[k]),Math.abs(b[k]-2*c[k]+d[k]))));
      if(depth>=16||error<=2/3) {flat.push(d.map(v=>Math.floor(v*16+.5)/16));return;}
      const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
      const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),m=mid(abc,bcd);
      subdivide(a,ab,abc,m,depth+1);subdivide(m,bcd,cd,d,depth+1);
    };
    for(let i=1;i+2<points.length;i+=3)subdivide(points[i-1],points[i],points[i+1],points[i+2]);
    if(this.recording)this.path=flat;
    else for(let i=1;i<flat.length;i++)this.curveLine(flat[i-1],flat[i],flat[i-2]);
  }
  BeginPath(){this.recording=true;this.path=[];return true;}
  EndPath(){this.recording=false;return true;}
  StrokeAndFillPath(){this.fill(this.path,this.winding);for(let i=1;i<this.path.length;i++)this.curveLine(this.path[i-1],this.path[i],this.path[i-2]);this.path=[];return true;}
  rgba() {
    const a=new Uint8ClampedArray(this.pixels.length*4);
    for(let i=0;i<this.pixels.length;i++){const c=this.pixels[i];a[4*i]=c&255;a[4*i+1]=c>>>8&255;a[4*i+2]=c>>>16&255;a[4*i+3]=255;}
    return a;
  }
  bmp() {
    const stride=this.width*4, a=new Uint8Array(54+stride*this.height),v=new DataView(a.buffer);
    a[0]=66;a[1]=77;v.setUint32(2,a.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);
    v.setInt32(18,this.width,true);v.setInt32(22,this.height,true);v.setUint16(26,1,true);v.setUint16(28,32,true);v.setUint32(34,stride*this.height,true);
    for(let y=0;y<this.height;y++)for(let x=0;x<this.width;x++){
      const c=this.pixels[y*this.width+x],i=54+(this.height-1-y)*stride+x*4;a[i]=c>>>16&255;a[i+1]=c>>>8&255;a[i+2]=c&255;
    }
    return a;
  }
}
