import { defaultMetafileFont } from './metafile-text.mjs';

const unsupported = feature => new Error('Unsupported scaled raw WMF '+feature+'.');

export function scaledMetafileTextStrike(font,sx,sy,aspect) {
  if(typeof OffscreenCanvas!=='function')throw unsupported('font '+font.face);
  const height=Math.abs(sy*(font.height||defaultMetafileFont.height));
  if(height>4096)throw unsupported('large metafile text');
  const canvas=new OffscreenCanvas(1,1);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const recordedFace=font.face.replace(/[\u0000-\u001f]/g,'').trim();
  // Scaled GDI+ playback substitutes Arial for the bitmap Courier face.
  const face=/^courier$/i.test(recordedFace)?'Arial':recordedFace||'Arial';
  const family=/mono|courier|terminal|fixed/i.test(face)?'monospace'
    :!/sans/i.test(face)&&/roman|serif/i.test(face)?'serif':'sans-serif';
  const setFont=size=>{
    ctx.font=(font.italic?'italic ':'')+(font.bold?'bold ':'')+size+'px '+JSON.stringify(face)+', '+family;
  };
  setFont(100);
  const sample=ctx.measureText('Mg');
  const emHeight=sample.fontBoundingBoxAscent+sample.fontBoundingBoxDescent||100;
  const size=Math.max(1,font.height<0?height:height*100/emHeight);
  setFont(size);
  const metrics=ctx.measureText('Mg');
  const ascent=Math.ceil(metrics.fontBoundingBoxAscent||size*.8);
  const descent=Math.ceil(metrics.fontBoundingBoxDescent||size*.2);
  // The converted text records express their horizontal and vertical
  // font scales in the reference DC's physical pixel units.
  const horizontal=font.width?Math.abs(sx*font.width)/ctx.measureText('x').width:Math.abs(sx/sy)*aspect;
  const decorated=font.underline||font.strikeout;
  const cells=new Map();
  const h=ascent+descent;
  return {height:h,ascent,get(letter){
    if(cells.has(letter))return cells.get(letter);
    setFont(size);
    const dimensions=ctx.measureText(letter);
    const advance=dimensions.width*horizontal;
    const inkLeft=-dimensions.actualBoundingBoxLeft*horizontal;
    const inkRight=dimensions.actualBoundingBoxRight*horizontal;
    const left=Math.floor(decorated?Math.min(0,inkLeft):inkLeft);
    const right=Math.ceil(decorated?Math.max(advance,inkRight):inkRight);
    const width=Math.max(1,right-left);
    if(width>4096||width*h>4_000_000)throw unsupported('large metafile glyph');
    canvas.width=width;
    canvas.height=h;
    setFont(size);
    ctx.setTransform(horizontal,0,0,1,-left,0);
    ctx.textBaseline='alphabetic';
    ctx.fillText(letter,0,ascent);
    if(font.underline)ctx.fillRect(0,Math.min(h-1,ascent+1),dimensions.width,1);
    if(font.strikeout)ctx.fillRect(0,Math.round(ascent*.65),dimensions.width,1);
    const data=ctx.getImageData(0,0,width,h).data;
    for(let i=3;i<data.length;i+=4)data[i]=data[i]>=128?255:0;
    const cell={w:Math.round(advance),h,left,paintWidth:width,data};
    cells.set(letter,cell);
    return cell;
  }};
}
