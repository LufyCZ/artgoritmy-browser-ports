import {f} from '../Java.js';

const SUB = 8, COVERAGE = SUB * SUB;
const K = 0.5522847498307933;
const mask = n => Math.floor((255*n+16)/COVERAGE);
const mul255 = (n,a) => Math.floor((n*a+127)/255);

// Java 8's Java2D Pisces rounds cubic flattening and edge stepping to binary32.
// Use finite differences per axis, allowing two steps to merge on shallow
// sections and one step to split where the change in slope is too large.
function differences(p0,p1,p2,p3){
  // Algebraically equivalent polynomial forms produce different float
  // coefficients. Preserve Pisces Curve's Java evaluation order.
  const c=f(3*f(p1-p0)), b=f(3*f(f(p0-f(2*p1))+p2));
  const a=f(f(f(3*f(p1-p2))+p3)-p0);
  const third=f(f(2*f(3*a))/512);
  return [f(f(a/512+b/64)+c/8),f(third+f(2*b)/64),third];
}
function flatten(points,edge){
  let [x,y]=points[0], left=8;
  const dx=differences(...points.map(p=>p[0])),dy=differences(...points.map(p=>p[1]));
  while(left){
    while(Math.max(Math.abs(dx[1]),Math.abs(dy[1]))>20){
      for(const d of [dx,dy]){
        d[2]=f(d[2]/8); d[1]=f(d[1]/4-d[2]); d[0]=f(f(d[0]-d[1])/2);
      }
      left*=2;
    }
    while(left%2===0 && Math.max(Math.abs(dx[0]),Math.abs(dy[0]))<=8){
      for(const d of [dx,dy]){
        d[0]=f(2*d[0]+d[1]); d[1]=f(4*f(d[1]+d[2])); d[2]=f(8*d[2]);
      }
      left/=2;
    }
    left--;
    const nx=left?f(x+dx[0]):points[3][0],ny=left?f(y+dy[0]):points[3][1];
    edge(x,y,nx,ny);x=nx;y=ny;
    for(const d of [dx,dy]){d[0]=f(d[0]+d[1]);d[1]=f(d[1]+d[2]);}
  }
}

export function roundTileRows(clip,{x,y,width,height,corners},color,scrollX=0,scrollY=0){
  const a=color>>>24;
  if(!a)return;
  // Java2D builds a RoundRectangle2D.Float even when its corner size is zero.
  x=f(x);y=f(y);width=f(width);height=f(height);corners=f(corners);
  const right=x+width,bottom=y+height;
  const viewX=px=>f(f(px)-scrollX),viewY=py=>f(f(py)-scrollY);
  const x0=Math.max(clip.x,viewX(x)),x1=Math.min(clip.x+clip.width,viewX(right));
  const y0=Math.max(clip.y,viewY(y)),y1=Math.min(clip.y+clip.height,viewY(bottom));
  if(x0>=x1||y0>=y1)return;
  const rgb=[color>>>16&255,color>>>8&255,color&255];
  // Java2D's RGB destination MaskFill premultiplies the source before applying coverage.
  const premultiplied=rgb.map(channel=>mul255(channel,a));
  const pixel=(data,i,coverage)=>{
    const coverageAlpha=mask(coverage),alpha=mul255(coverageAlpha,a);
    if(!alpha)return;
    for(let c=0;c<3;c++)data[i+c]=mul255(premultiplied[c],coverageAlpha)+mul255(data[i+c],255-alpha);
    data[i+3]=255;
  };
  const rowWidth=x1-x0;
  if(!corners){
    return {top:y0,bottom:y1,coverageWidth:0,paintRow(data,offset){
      for(let i=offset+4*(x0-clip.x),end=i+4*rowWidth;i<end;i+=4)pixel(data,i,COVERAGE);
    }};
  }
  const rx=Math.min(width,Math.abs(corners))/2,ry=Math.min(height,Math.abs(corners))/2;
  const r=right,b=bottom,kx=K*rx,ky=K*ry;
  const edges=[];
  function edge(ax,ay,bx,by){
    if(ay>by){[ax,bx]=[bx,ax];[ay,by]=[by,ay];}
    const start=Math.max(y0*SUB,Math.ceil(ay)),end=Math.min(y1*SUB,Math.ceil(by));
    if(start>=end)return;
    const dx=f(f(bx-ax)/f(by-ay));
    edges.push({start,end,dx,x:f(ax+f(f(start-ay)*dx))});
  }
  // RoundRectIterator first writes float coordinates, then applies the view
  // translation. Preserve that order before entering Pisces sample space.
  const device=([px,py])=>[f(viewX(px)*SUB),f(viewY(py)*SUB)];
  function line(a,b){edge(...device(a),...device(b));}
  function curve(...p){flatten(p.map(device),edge);}
  // RoundRectangle2D visits the left edge first, then the lower corners.
  line([x,y+ry],[x,b-ry]);
  curve([x,b-ry],[x,b-ry+ky],[x+rx-kx,b],[x+rx,b]);
  line([x+rx,b],[r-rx,b]);
  curve([r-rx,b],[r-rx+kx,b],[r,b-ry+ky],[r,b-ry]);
  line([r,b-ry],[r,y+ry]);
  curve([r,y+ry],[r,y+ry-ky],[r-rx+kx,y],[r-rx,y]);
  line([r-rx,y],[x+rx,y]);
  curve([x+rx,y],[x+rx-kx,y],[x,y+ry-ky],[x,y+ry]);
  edges.sort((a,b)=>a.start-b.start);
  const active=[];
  let next=0;
  return {top:y0,bottom:y1,coverageWidth:rowWidth,paintRow(data,offset,py,coverage){
    // Keep active edges and their rounded X positions from the previous row.
    // Restarting at a strip boundary changes Pisces' cumulative edge steps.
    coverage.fill(0,0,rowWidth);
    for(let sy=py*SUB;sy<(py+1)*SUB;sy++){
      for(let j=active.length-1;j>=0;j--)if(active[j].end<=sy)active.splice(j,1);
      while(edges[next]?.start===sy)active.push(edges[next++]);
      let l=x1*SUB,h=x0*SUB;
      for(const e of active){
        const crossing=Math.trunc(e.x);
        l=Math.min(l,crossing);h=Math.max(h,crossing);e.x=f(e.x+e.dx);
      }
      l=Math.max(l,x0*SUB);h=Math.min(h,x1*SUB);
      for(let px=Math.floor(l/SUB);px<Math.ceil(h/SUB);px++){
        coverage[px-x0]+=Math.min(h,(px+1)*SUB)-Math.max(l,px*SUB);
      }
    }
    offset+=4*(x0-clip.x);
    for(let i=0;i<rowWidth;i++)if(coverage[i])pixel(data,offset+4*i,coverage[i]);
  }};
}

export function paintRoundTile(data,stride,clip,geometry,color,scrollX=0,scrollY=0){
  const tile=roundTileRows(clip,geometry,color,scrollX,scrollY);
  if(!tile)return;
  const coverage=new Uint8Array(tile.coverageWidth);
  for(let y=tile.top;y<tile.bottom;y++)tile.paintRow(data,4*(y-clip.y)*stride,y,coverage);
}
