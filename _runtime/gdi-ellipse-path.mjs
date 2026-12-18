import {deviceBezierChords} from './gdi-cubic.mjs';
import {measuredRoundPen,outsideOffset,penSupport} from './gdi-round-pen.mjs';
import {roundRing} from './gdi-round-ring.mjs';

// GDI's cosmetic Ellipse goes through a flattened Bézier path. Path
// coordinates here use its 1/16-pixel device grid. The subdivision
// threshold and half-open scan rules are verified against the Win32
// GetPath/FlattenPath probe in _work/test/Letterist.
export const unit=16;
const kappa=4*(Math.sqrt(2)-1)/3;
const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
function flatten(a,b,c,d,points){
  // Scaled endpoint second differences are the two curve error
  // terms of the adaptive forward-difference basis.
  const deviation=Math.max(...a.map((v,i)=>Math.max(6*Math.abs(v-2*b[i]+c[i]),6*Math.abs(b[i]-2*c[i]+d[i]))));
  if(deviation<=64){points.push(d.map(Math.round));return;}
  const ab=midpoint(a,b),bc=midpoint(b,c),cd=midpoint(c,d);
  const x=midpoint(ab,bc),y=midpoint(bc,cd),z=midpoint(x,y);
  flatten(a,ab,x,z,points);flatten(z,y,cd,d,points);
}
export function ellipsePath(l,t,r,b,fixedStep=false){
  const x=(l+r-1)*8,y=(t+b-1)*8;
  l*=unit;t*=unit;r=(r-1)*unit;b=(b-1)*unit;
  const dx=Math.ceil((r-x)*kappa),dy=Math.floor((b-y)*kappa);
  const controls=[[r,y],[r,y-dy],[x+dx,t],[x,t],[x-dx,t],[l,y-dy],[l,y],
    [l,y+dy],[x-dx,b],[x,b],[x+dx,b],[r,y+dy],[r,y]];
  const points=[controls[0]];
  for(let i=0;i<12;i+=3){
    const section=controls.slice(i,i+4);
    if(fixedStep){
      const chords=deviceBezierChords(section.flat().map(n=>n/unit));
      for(const [x,y] of chords.slice(1))points.push([x*unit,y*unit]);
    }else flatten(...section,points);
  }
  return points;
}

export function polygonFootprint(bitmap,bounds,color){
  const first=Math.max(0,Math.ceil(Math.min(...bounds.map(p=>p[1]))/unit));
  const last=Math.min(bitmap.height,Math.ceil(Math.max(...bounds.map(p=>p[1]))/unit));
  if(first>=last)return;
  const left=new Float64Array(last-first).fill(Infinity);
  const right=new Float64Array(last-first).fill(-Infinity);
  for(let i=0;i<bounds.length;i++){
    const [x0,y0]=bounds[i],[x1,y1]=bounds[(i+1)%bounds.length];
    if(y0===y1)continue;
    for(let row=Math.max(first,Math.ceil(Math.min(y0,y1)/unit));row<Math.min(last,Math.ceil(Math.max(y0,y1)/unit));row++){
      const x=x0+(row*unit-y0)*(x1-x0)/(y1-y0),y=row-first;
      left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x);
    }
  }
  for(let y=0;y<left.length;y++)if(left[y]<right[y]){
    bitmap.rectangle(Math.ceil(left[y]/unit),first+y,Math.ceil(right[y]/unit),first+y+1,color);
  }
}

const penBoundaries=new Map();
export function penBoundary(width){
  if(penBoundaries.has(width))return penBoundaries.get(width);
  const measured=measuredRoundPen(width);
  let boundary;
  if(measured){
    const counterclockwise=measured.slice().reverse();
    const contacts=counterclockwise.map(([x,y])=>[x,y]);
    const caps=counterclockwise.map(([, ,x,y])=>[x,y]);
    const outside=caps.map(point=>point.map(outsideOffset));
    boundary={contacts,caps,outside};
  }else{
    // The swept ellipse traverses the same cap vertices in reverse angle order.
    const caps=roundRing(width).reverse();
    const outside=caps.map(point=>point.map(outsideOffset));
    const contacts=caps.map(point=>point.map(penSupport));
    boundary={contacts,caps,outside};
  }
  penBoundaries.set(width,boundary);
  return boundary;
}

function edgeContacts(points,{outside,contacts}){
  return points.map(([x,y],i)=>{
    const [nextX,nextY]=points[(i+1)%points.length];
    const nx=y-nextY,ny=nextX-x;
    let best=0,bestDot=-Infinity;
    for(let j=0;j<outside.length;j++){
      const [dx,dy]=outside[j],dot=dx*nx+dy*ny;
      const [ax,ay]=contacts[j],[bx,by]=contacts[best];
      // The tie rule follows the direction of this closed contour.
      // At a horizontal-axis tangent, compare y before x.
      const axisTie=(ax!==0&&ay===0)!==(bx!==0&&by===0);
      const earlier=axisTie?ay<by||ay===by&&ax<bx:ax<bx||ax===bx&&ay<by;
      if(dot>bestDot||(dot===bestDot&&earlier)){
        best=j;bestDot=dot;
      }
    }
    return best;
  });
}

export function sweptContour(points,boundary,support=edgeContacts(points,boundary)){
  const {outside,contacts,caps}=boundary;
  const polygon=[];
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],first=support[(i+points.length-1)%points.length],last=support[i];
    const ring=x%unit===0&&y%unit===0?caps:outside;
    for(let at=first;;at=(at+1)%outside.length){
      // The straight edges meet half-pixel contacts. Vertices between
      // them use the inset cap at an integer join and the outside arc
      // at a fractional join.
      const [dx,dy]=(at===first||at===last?contacts:ring)[at];
      polygon.push([x+dx,y+dy]);
      if(at===last)break;
    }
  }
  return polygon;
}

export function drawNullPenEllipse(bitmap,l,t,r,b,color){
  if(r-l<=1||b-t<=1)return;
  // The null pen contracts the path by a further device pixel. A
  // quarter-pixel outset preserves the brush's original boundary coverage.
  const path=ellipsePath(l-1/4,t-1/4,r-3/4,b-3/4,true);
  polygonFootprint(bitmap,path,color);
}

function drawInnerBrush(bitmap,path,contacts,support,brush){
  // The widened path joins the two inner contacts by going back through
  // the centerline vertex. In forward order this contour cancels the
  // outer pen winding only where its own winding is exactly one.
  const contour=[];
  for(let i=0;i<path.length;i++){
    const [x,y]=path[i];
    const [prevX,prevY]=contacts[support[(i+path.length-1)%path.length]];
    const [nextX,nextY]=contacts[support[i]];
    contour.push([x-prevX,y-prevY]);
    if(prevX!==nextX||prevY!==nextY)contour.push([x,y],[x-nextX,y-nextY]);
  }
  const crossings=new Map();
  for(let i=0;i<contour.length;i++){
    const [x0,y0]=contour[i],[x1,y1]=contour[(i+1)%contour.length];
    if(y0===y1)continue;
    const first=Math.max(0,Math.ceil(Math.min(y0,y1)/unit));
    const last=Math.min(bitmap.height,Math.ceil(Math.max(y0,y1)/unit));
    const direction=Math.sign(y1-y0);
    for(let row=first;row<last;row++){
      const x=Math.ceil((x0+(row*unit-y0)*(x1-x0)/(y1-y0))/unit);
      let events=crossings.get(row);
      if(!events)crossings.set(row,events=[]);
      events.push([x,direction]);
    }
  }
  for(const [row,events] of crossings){
    events.sort((a,b)=>a[0]-b[0]);
    let winding=0,left=0;
    for(let i=0;i<events.length;){
      const x=events[i][0],previous=winding;
      do {winding+=events[i++][1];} while(i<events.length&&events[i][0]===x);
      if(previous===1&&winding!==1)bitmap.rectangle(left,row,x,row+1,brush);
      else if(previous!==1&&winding===1)left=x;
    }
  }
}

export function drawInsideFrameEllipse(bitmap,l,t,r,b,width,pen,brush){
  // PS_INSIDEFRAME places the pen centerline half a pen width inside
  // the bounds. Compensate for the cosmetic path's right/bottom exclusion.
  const inset=width/2;
  const path=ellipsePath(l+inset,t+inset,r-inset+1,b-inset+1,true).slice(0,-1);
  const boundary=penBoundary(width), support=edgeContacts(path,boundary);
  polygonFootprint(bitmap,sweptContour(path,boundary,support),pen);
  drawInnerBrush(bitmap,path,boundary.contacts,support,brush);
}
