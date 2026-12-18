let atlas;

const nonempty = box => box&&box[2]>box[0]&&box[3]>box[1];
const intersection = (a,b) => [Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
const trim = value => Math.abs(value)<1e-10?0:value;

export async function shapeRawWmfRotation(item,state,axes,point,clip,background) {
  const {font,align,opaque,cursor}=state;
  const [[sx,sy]]=axes;
  if(sx!==sy || ![1,1.5].includes(sx) || font.orientation!==font.angle ||
      font.face.toLowerCase()!=='ms sans serif' || font.height!==13 || font.width ||
      font.bold || font.italic || font.underline || font.strikeout)
    throw Error('Unsupported raw WMF rotated strike.');
  atlas??=import('./raw-wmf-rotated-strikes.mjs');
  const key=[font.charset,((font.angle%3600)+3600)%3600,sx];
  const profile=(await atlas).default[key];
  if(!profile)throw Error('Unsupported raw WMF rotated strike.');
  const [recordAngle,playAngle,ascent,descent,templates,glyphs]=profile;
  const [rx,ry]=align&1?cursor:[item.x,item.y];
  const origin=point(axes,rx,ry);
  const [x,y]=origin.map(Math.round);
  const radians=recordAngle*Math.PI/1800, c=trim(Math.cos(radians)), s=trim(Math.sin(radians));
  const cells=Array.from(item.text,letter=>{
    if(!Object.hasOwn(glyphs,letter))throw Error('Unsupported raw WMF rotated character.');
    return glyphs[letter];
  });
  let total=0,last=0;
  const advances=item.advances??cells.map(([fixed])=>{
    total+=fixed/16;
    const next=Math.round(total/sx), dx=next-last;
    last=next;
    return [dx,0];
  });
  const extent=item.advances?advances.reduce((sum,[dx])=>sum+dx*sx,0):total;
  // An axial run rounds the device extent before applying its direction.
  // Rounding the signed far edge instead loses a pixel on negative ties.
  const width=c&&s?extent:Math.round(extent);
  const shift=(align&6)===6?-width/2:(align&6)===2?-width:0;
  const delta=width-18*sx;
  const pose=(align&24)===24?0:align&8?2:1, [l,t,r,b]=templates[pose];
  const lower=c&&s?Math.floor:Math.round, upper=c&&s?Math.ceil:Math.round;
  // The recorder and GDI+ need not realize the same font. Its frame uses
  // the recording angle and extents even if playback rotates elsewhere.
  const frame=[
    x+l+lower(c*(shift+(c<0?delta:0))),
    y+t+lower(-s*(shift+(s>0?delta:0))),
    x+r+upper(c*(shift+(c>0?delta:0)))+1,
    y+b+upper(-s*(shift+(s<0?delta:0)))+1,
  ];
  const visible=clip?intersection(frame,clip):frame;
  const fillFrame=opaque && !background && recordAngle===playAngle && recordAngle%900===0;
  return {
    background:fillFrame?visible:background,clip,boxes:[background,visible].filter(nonempty),
    cursor:align&1?[rx+width*c/sx,ry-width*s/sy]:null,
    rotation:{
      origin,scale:[sx,sy],align,opaque:opaque&&!(item.options&2)&&!fillFrame,
      item:{...item,advances},font,
      strike:{angle:playAngle,ascent,height:ascent+descent,get(letter){
        const [w,left,top,rows]=glyphs[letter];
        const paintWidth=32-Math.clz32(rows.reduce((a,b)=>a|b,0));
        return {w:w/16,left,top,rows,paintWidth,h:rows.length,
          getInk:(row,x)=>Boolean(row&(1<<x))};
      }},
    },
  };
}
