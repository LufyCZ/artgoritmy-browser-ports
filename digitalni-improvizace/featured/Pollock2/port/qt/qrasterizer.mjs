// Based on Qt 4.8.1 qrasterizer.cpp, Copyright (C) 2012 Nokia Corporation.
// License terms are included in grayraster-source/.
import {clamp,productError,sumError} from '../core/utils.mjs';

// Aliased QScanConverter: 26.6 vertices, 16.16 edges, winding spans.
export function pathSpans(contours,width,height){
  const rows=new Map(),fixed=p=>({x:Math.trunc(p.x*64),y:Math.trunc(p.y*64)});
  function line(a,b){
    let winding=1;if(a.y>b.y){[a,b]=[b,a];winding=-1;}
    a={x:a.x+32,y:a.y+32};b={x:b.x+32,y:b.y+32};
    const top=Math.max(0,(a.y+31)>>6),bottom=Math.min(height-1,(b.y-33)>>6);
    if(top>bottom)return;
    const slope=Math.trunc((b.x-a.x)/(b.y-a.y)*65536),start=32767+a.x*1024+Math.floor(slope*(top*65536+32768-a.y*1024)/65536);
    for(let y=top,x=start;y<=bottom;y++,x+=slope){if(!rows.has(y))rows.set(y,[]);rows.get(y).push([Math.max(0,Math.min(width,Math.floor(x/65536))),winding]);}
  }
  function curve(p,depth=0){
    const [a,b,c,d]=p,dx=d.x-a.x,dy=d.y-a.y,l=Math.abs(dx)+Math.abs(dy),distance=l>64?Math.abs((b.x-a.x)*dy-(b.y-a.y)*dx)+Math.abs((c.x-a.x)*dy-(c.y-a.y)*dx):Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.x-c.x)+Math.abs(a.y-c.y);
    if(distance<=16*(l>64?l:1)||depth===32){line(a,d);return;}
    const mid=(a,b)=>({x:Math.trunc((a.x+b.x)/2),y:Math.trunc((a.y+b.y)/2)}),ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),m=mid(abc,bcd);
    curve([a,ab,abc,m],depth+1);curve([m,bcd,cd,d],depth+1);
  }
  for(const contour of contours){for(const segment of contour){const p=segment.map(fixed);if(p.length===4)curve(p);else line(...p);}if(contour.length){const first=fixed(contour[0][0]),last=fixed(contour.at(-1).at(-1));if(first.x!==last.x||first.y!==last.y)line(last,first);}}
  for(const [y,hits]of rows){
    hits.sort((a,b)=>a[0]-b[0]);let winding=0,last=0;const spans=[];
    for(const [x,delta]of hits){if(winding&&x>last){const previous=spans.at(-1);if(previous&&previous[1]===last)previous[1]=x;else spans.push([last,x]);}winding+=delta;last=x;}
    if(spans.length)rows.set(y,spans);else rows.delete(y);
  }
  return rows;
}

// QRasterizer's antialiased axis-aligned fill uses 16.16 edge positions.
export function rectCoverage(width,height,left,top,rectWidth,rectHeight,paint){
  if(!(rectWidth>0&&rectHeight>0))return;
  const right=left+rectWidth,bottom=top+rectHeight;
  const x=(left+right)*.5,y=(top+bottom)*.5;
  const ratio=rectHeight/rectWidth,dx=(right-left)*.5,halfHeight=ratio*dx;
  const start=y-halfHeight,end=y+halfHeight;
  const halfWidth=.5/ratio*(end-start);
  const one=65536;
  // On the Windows build the vertical endpoints can stay in an x87
  // register until conversion. Preserve the low part at exact 16.16 ties.
  const yTail=sumError(top,bottom,2*y)*.5;
  const heightTail=productError(ratio,dx,halfHeight);
  const fixed=(value,limit,tail=0)=>{
    const scaled=value*one;
    const floor=Math.floor(scaled)-(Number.isInteger(scaled)&&tail<0?1:0);
    return clamp(floor,0,limit*one);
  };
  const x0=fixed(x-halfWidth,width),x1=fixed(x+halfWidth,width);
  const y0=fixed(start,height,yTail-heightTail+sumError(y,-halfHeight,start));
  const y1=fixed(end,height,yTail+heightTail+sumError(y,halfHeight,end));
  for(let y=Math.floor(y0/one);y<Math.ceil(y1/one);y++){
    const dy=Math.min(y1,(y+1)*one)-Math.max(y0,y*one);
    for(let x=Math.floor(x0/one);x<Math.ceil(x1/one);x++){
      const dx=Math.min(x1,(x+1)*one)-Math.max(x0,x*one);
      paint(y*width+x,Math.floor(255*dx*dy/(one*one)));
    }
  }
}

// The antialiased raster line snaps the four square-cap corners down to
// 26.6 before converting the covered fraction of each pixel to a byte.
export function squareLineCoverage(a,b,penWidth,width,height,paint){
  const vx=b.x-a.x,vy=b.y-a.y,half=penWidth/(2*Math.sqrt(vx*vx+vy*vy));
  const dx=vx*half,dy=vy*half;
  const fixed=value=>Math.floor(value*64)/64;
  const corners=[
    [a.x-dx-dy,a.y-dy+dx],[a.x-dx+dy,a.y-dy-dx],
    [b.x+dx+dy,b.y+dy-dx],[b.x+dx-dy,b.y+dy+dx],
  ].map(point=>point.map(fixed));
  const xs=corners.map(point=>point[0]),ys=corners.map(point=>point[1]);
  const left=Math.max(0,Math.floor(Math.min(...xs))),right=Math.min(width,Math.ceil(Math.max(...xs)));
  const top=Math.max(0,Math.floor(Math.min(...ys))),bottom=Math.min(height,Math.ceil(Math.max(...ys)));

  function clip(polygon,axis,bound,sign){
    const clipped=[];
    for(let i=0;i<polygon.length;i++){
      const p=polygon[i],q=polygon[(i+1)%polygon.length];
      const pd=(p[axis]-bound)*sign,qd=(q[axis]-bound)*sign;
      if(pd>=0)clipped.push(p);
      if((pd>=0)!==(qd>=0)){
        const t=pd/(pd-qd),other=1-axis,point=[];
        point[axis]=bound;
        point[other]=p[other]+t*(q[other]-p[other]);
        clipped.push(point);
      }
    }
    return clipped;
  }
  for(let y=top;y<bottom;y++){
    const row=clip(clip(corners,1,y,1),1,y+1,-1);
    for(let x=left;x<right;x++){
      const pixel=clip(clip(row,0,x,1),0,x+1,-1);
      let area=0;
      for(let i=0;i<pixel.length;i++){
        const [px,py]=pixel[i], [qx,qy]=pixel[(i+1)%pixel.length];
        area+=(px-x)*(qy-y)-(qx-x)*(py-y);
      }
      const coverage=Math.min(255,Math.floor(Math.abs(area)*127.5));
      if(coverage)paint(x,y,coverage);
    }
  }
}
