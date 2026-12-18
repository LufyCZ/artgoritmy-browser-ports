import { paintMetafileGlyph } from './metafile-text.mjs';
import { paintPolygonFill } from './metafile-poly.mjs';
import { decodeMetafileTable } from './metafile-data.mjs';

const snap = x => Math.round(x*16)/16;
const floorFixed = x => Math.floor(x*16)/16;
let native;
let nativeWmf;

function decodeCell(encoded,w) {
  const data=atob(encoded), n=i=>data.charCodeAt(i), signed=i=>(n(i)<<24)>>24;
  if(!data.length)return {w,h:0};
  const h=(data.length-3)/3;
  const rows=Array.from({length:h},(_,i)=>n(3+i*3)|(n(4+i*3)<<8)|(n(5+i*3)<<16));
  return {w,h,left:signed(0),top:signed(1),paintWidth:n(2),rows,
    getInk:(row,x)=>Boolean(row&(1<<x))};
}

function turn(angle) {
  const radians=angle*Math.PI/1800;
  const exact=n=>Math.abs(n)<1e-10?0:n;
  return [exact(Math.cos(radians)),exact(Math.sin(radians))];
}

// For unmeasured fonts and angles, rotate the existing raster's pixel
// centers. Native outline fonts are hinted after rotation, so this is a
// visual fallback rather than a promise of exact glyphs.
function approximateCell(cell,ascent,c,s) {
  const {w,h}=cell, width=cell.paintWidth??w;
  if(!width || !h)return {w,h:0};
  const left=cell.left??0, top=-ascent;
  const corners=[[left-.5,top-.5],[left+width-.5,top-.5],[left-.5,top+h-.5],[left+width-.5,top+h-.5]]
    .map(([x,y])=>[c*x+s*y,c*y-s*x]);
  const l=Math.floor(Math.min(...corners.map(p=>p[0]))), r=Math.ceil(Math.max(...corners.map(p=>p[0])));
  const t=Math.floor(Math.min(...corners.map(p=>p[1]))), b=Math.ceil(Math.max(...corners.map(p=>p[1])));
  const paintWidth=r-l, data=new Uint8ClampedArray(paintWidth*(b-t)*4);
  for(let y=t;y<b;y++)for(let x=l;x<r;x++) {
    const u=Math.round(c*x-s*y)-left, v=Math.round(s*x+c*y)-top;
    if(u<0 || u>=width || v<0 || v>=h)continue;
    data[((y-t)*paintWidth+x-l)*4+3]=cell.data
      ?cell.data[(v*width+u)*4+3]
      :cell.getInk(cell.rows[v],u)?255:0;
  }
  return {w,h:b-t,left:l,top:t,paintWidth,data};
}

async function measuredStrike(font,base,sx,sy,aspect) {
  const angle=((font.angle%3600)+3600)%3600;
  if(font.face.toLowerCase()!=='ms sans serif' || font.height!==13 || font.width ||
      font.bold || font.italic || font.underline || font.strikeout ||
      sx<.985 || sx>1.005 || sy<.985 || sy>1.005) return null;
  if(aspect!==undefined && aspect>=.750 && aspect<=1.250) {
    nativeWmf??=import('./vcl-wmf-rotated-playback.mjs').then(m=>decodeMetafileTable(m.default));
    const [chars,aliases,profiles,masks]=await nativeWmf;
    const variants=aliases[`${font.charset}-${angle}`];
    if(variants) {
      const ratio=aspect*1000;
      const [,index]=variants.reduce((a,b)=>Math.abs(a[0]-ratio)<=Math.abs(b[0]-ratio)?a:b);
      const [unturned,height,ascent,cells]=profiles[index], [c,s]=turn(unturned?0:angle);
      return {height,ascent,angle:unturned?0:angle,get(letter){
        const i=chars.indexOf(letter), cell=base.get(letter);
        return i>=0?decodeCell(masks[cells[i]],cell.w):approximateCell(cell,base.ascent,c,s);
      }};
    }
  }
  native??=import('./metafile-rotated-strikes.mjs');
  const [aliases,profiles]=(await native).default;
  const match=profiles[aliases[`${font.charset}-${angle}`]];
  if(!match)return null;
  const [unturned,height,ascent,cells]=match, [c,s]=turn(unturned?0:angle);
  const scale=Math.hypot(c*sx,s*sy);
  return {height,ascent,angle:unturned?0:angle,get(letter){
    const cell=Object.hasOwn(cells,letter)?cells[letter]:null;
    return cell?decodeCell(cell[1],cell[0]/scale):approximateCell(base.get(letter),base.ascent,c,s);
  }};
}

export async function paintRotatedMetafileText(target,item,font,base,options) {
  const {align,origin:[ox,oy],scale:[sx,sy],opaque,color,background,clipBox}=options;
  const converted=options.aspect!==undefined;
  const measured=options.strike??await measuredStrike(font,base,sx,sy,options.aspect);
  const angle=measured?.angle ?? font.angle;
  const [c,s]=turn(angle);
  const strike=measured??{height:base.height,ascent:base.ascent,
    get:letter=>approximateCell(base.get(letter),base.ascent,c,s)};
  const cells=[], cache=new Map();
  let dx=0,dy=0;
  let u=0;
  for(const letter of item.text) {
    if(!cache.has(letter))cache.set(letter,strike.get(letter));
    const cell=cache.get(letter);
    cells.push({cell,dx,dy});
    const advance=item.advances?.[u];
    if(advance){dx+=advance[0];dy-=advance[1];}
    else dx+=cell.w;
    u+=letter.length;
  }
  const baseline=[c*sx,-s*sy];
  // Center an already-realized device advance. Halving before the
  // fixed-point conversion can move the far end of a diagonal run.
  const shift=baseline.map(axis=>(align&6)===6?-Math.trunc(axis*dx*16)/32
    :(align&6)===2?-axis*dx:0);
  const cross=(align&24)===24?0:align&8?strike.ascent-strike.height:strike.ascent;
  const position=(d,e)=>[shift[0]+d*baseline[0]+(cross+e)*s,shift[1]+d*baseline[1]+(cross+e)*c];
  if(opaque) {
    const top=-strike.ascent, bottom=top+strike.height;
    const points=[[0,top],[dx,top],[dx,bottom],[0,bottom]].map(([d,e])=>{
      if(c && s) {
        const x=shift[0]+d*baseline[0], y=shift[1]+d*baseline[1];
        return [
          converted?snap(ox+x+(cross+e)*s):floorFixed(ox+floorFixed(x)+(cross+e)*s),
          floorFixed(oy+floorFixed(y)+(cross+e)*c),
        ];
      }
      const [x,y]=position(d,e);
      return [ox+x,oy+y];
    });
    if(!c || !s) {
      const x=points.map(p=>p[0]), y=points.map(p=>p[1]);
      const [l,t,r,b]=[(c?Math.floor:Math.round)(Math.min(...x)),Math.round(Math.min(...y)),
        (c?Math.ceil:Math.round)(Math.max(...x)),(c?Math.round:Math.ceil)(Math.max(...y))];
      paintPolygonFill(target,[[[l,t],[r,t],[r,b],[l,b]]],background,false,clipBox);
    }else paintPolygonFill(target,[points],background,false,clipBox);
  }
  for(const entry of cells) {
    const [dx,dy]=position(entry.dx,entry.dy);
    // The converted left-baseline run projects its diagonal displacement
    // at the unsnapped origin. Other alignments position the run first.
    const direct=(align&6)===2 && !item.advances || converted && align===24 && c && s;
    const [x,y]=direct
      ? [ox+dx,oy+dy] : [snap(ox)+snap(dx),snap(oy)+snap(dy)];
    paintMetafileGlyph(target,entry.cell,Math.round(x),Math.round(y)+(entry.cell.top??0),color,clipBox);
  }
  return [dx*c+dy*s,dy*c-dx*s];
}
