import {readMetafileText,textEncoding,defaultMetafileFont} from './metafile-text.mjs';
import {shapeRawWmfRotation} from './raw-wmf-rotation.mjs';

const intersect = (a,b) => [Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
const nonempty = box => box&&box[2]>box[0]&&box[3]>box[1];
let atlas;

async function recordRotated(item,strike,align,axes,point,rx,ry,clip,background) {
  const radians=strike.recordAngle*Math.PI/1800;
  const normalize=n=>Math.abs(n)<1e-10?0:n;
  const c=normalize(Math.cos(radians)),s=normalize(Math.sin(radians));
  const [[sx,sy]]=axes;
  // The recorder spaces the glyphs along a device-angle baseline. To
  // express those distances in the generated EMF's logical advances,
  // project the unit vector through the inverse mapping.
  const logicalPerPixel=Math.hypot(c/sx,s/sy);
  const recordedAdvances=item.advances?null:[];
  let width=0,logical=0;
  for(const [i,char] of Array.from(item.text).entries()) {
    if(item.advances?.[i])logical+=item.advances[i][0];
    else {
      width+=(await strike.get(char)).w;
      const next=Math.round(width*logicalPerPixel);
      recordedAdvances.push(next-logical);
      logical=next;
    }
  }
  if(item.advances)width=logical/logicalPerPixel;
  const [x,y]=point(axes,rx,ry).map(Math.round);
  const along=(align&6)===6?-width/2:(align&6)===2?-width:0;
  const cross=(align&24)===24?-strike.ascent:align&8?-strike.height:0;
  const corners=[[0,0],[width,0],[width,strike.height],[0,strike.height]]
    .map(([u,v])=>[x+(u+along)*c+(v+cross)*s,y-(u+along)*s+(v+cross)*c]);
  const xs=corners.map(v=>v[0]),ys=corners.map(v=>v[1]);
  const bounds=[Math.floor(Math.min(...xs)),Math.floor(Math.min(...ys)),
    Math.floor(Math.max(...xs))+1,Math.floor(Math.max(...ys))+1];
  const clipped=clip?intersect(bounds,clip):bounds;
  return {recordedAdvances,boxes:[background,clipped].filter(nonempty),
    cursor:align&1?[rx+width*c/sx,ry-width*s/sy]:null};
}
async function measuredStrike(font,sx,sy,strikeFor,height) {
  const scale=sx===sy&&[1,1.5].includes(sx)?sx:0;
  const key=[font.face.toLowerCase(),font.charset,font.height,scale].join('|');
  if(scale&&['ms sans serif','courier'].includes(font.face.toLowerCase())&&
     !font.width&&!font.bold&&!font.italic&&!font.underline&&!font.strikeout) {
    atlas??=import('./raw-wmf-font-strikes.mjs');
    const data=(await atlas).default[key];
    if(data) {
      const [h,ascent,baselineShift,glyphs]=data;
      let fallback;
      return {height:h,ascent,baselineShift,get:async c=>{
        const glyph=Object.hasOwn(glyphs,c)?glyphs[c]:null;
        if(!glyph) {
          fallback??=await strikeFor(font,height);
          return fallback.get(c);
        }
        const [w,left,top,rows]=glyph;
        const paintWidth=32-Math.clz32(rows.reduce((a,b)=>a|b,0));
        return {w,left,top,rows,paintWidth,h:rows.length,
          getInk:(row,x)=>Boolean(row&(1<<x))};
      }};
    }
  }
  return strikeFor({...font,width:Math.abs(Math.round(sx*(font.width||0)))},height);
}

export async function shapeRawWmfText(args,type,state,axes,point,strikeFor,recordAdvances=false) {
  const {font,align,opaque,cursor}=state;
  if(align&~31)
    throw Error('Unsupported raw WMF text layout.');
  const item=readMetafileText(args,false,type,textEncoding(font));
  const [[sx,sy]]=axes;
  const position=(x,y)=>point(axes,x,y).map(Math.round);
  let box=null;
  if(item.box) {
    const [x0,y0]=position(item.box[0],item.box[1]),[x1,y1]=position(item.box[2],item.box[3]);
    box=[Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)];
  }
  const clip=item.options&4?box:null;
  const background=item.options&2?box:null;
  if(!item.text)return {shaped:[],clip,background,boxes:nonempty(background)?[background]:[]};
  if(!recordAdvances && (font.angle||font.orientation))
    return shapeRawWmfRotation(item,state,axes,point,clip,background);
  const height=Math.abs(Math.round(sy*(font.height||defaultMetafileFont.height)));
  if(height>512)throw Error('Large metafile text.');
  const strike=recordAdvances
    ? await strikeFor(font,Math.max(1,height),{sx,sy})
    : await measuredStrike(font,sx,sy,strikeFor,Math.max(1,height));
  const [rx,ry]=align&1?cursor:[item.x,item.y];
  if(strike.recordAngle)
    return recordRotated(item,strike,align,axes,point,rx,ry,clip,background);
  const [x,y]=position(rx,ry);
  // The recorder quantizes cumulative device widths to logical advances.
  // Playback then maps those advances at the fractional run origin.
  const phaseX=point(axes,rx,ry)[0]-x;
  const shaped=[];
  const recordedAdvances=recordAdvances&&!item.advances?[]:null;
  let previousLogical=0;
  let advance=0,logical=0,device=0;
  for(const [i,c] of Array.from(item.text).entries()){
    const cell=await strike.get(c);
    shaped.push({cell,letter:c,x:advance});
    if(item.advances?.[i])logical+=item.advances[i][0];
    else device+=cell.w;
    if(recordedAdvances){
      // The reference converter rounds device-to-logical half ties down.
      const current=strike.recordAngle===0 ? Math.round(device/Math.abs(sx))
        : Math.ceil(device/Math.abs(sx)-.5);
      recordedAdvances.push(current-previousLogical);
      previousLogical=current;
    }
    advance=Math.round((logical+Math.round(device/Math.abs(sx)))*sx+phaseX);
  }
  // The recording frame instead uses the original device extent.
  const width=item.advances?Math.round(logical*sx):device;
  const left=x-((align&6)===6?Math.ceil(width/2):align&2?width:0);
  const top=y-((align&24)===24?strike.ascent:align&8?strike.height:0);
  const band=[left,top,left+width,top+strike.height];
  const clipped=clip?intersect(band,clip):band;
  return {
    left,top,shaped,clip,recordedAdvances,baselineShift:(align&24)===24?strike.baselineShift??0:0,
    background:background??(opaque?clipped:null),
    boxes:[background,clipped].filter(nonempty),
    cursor:align&1?[rx+logical+Math.round(device/Math.abs(sx)),ry]:null,
  };
}
