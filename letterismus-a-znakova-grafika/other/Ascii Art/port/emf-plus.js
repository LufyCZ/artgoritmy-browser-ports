// Adapt EMF+ playback to System.Drawing.Bitmap(filename), whose output is
// the metafile's physical frame rather than the bounding box of its artwork.
export function hasEmfPlusRecords(buffer) {
  const view=new DataView(buffer);
  if(view.byteLength<88)return false;
  const start=view.getUint32(4,true),end=view.getUint32(48,true);
  if(start<88||start>end||end>view.byteLength)return false;
  for(let offset=start;offset+8<=end;){
    const type=view.getUint32(offset,true),size=view.getUint32(offset+4,true);
    if(size<8||size%4||offset+size>end)return false;
    const dataSize=type===70&&size>=20?view.getUint32(offset+8,true):0;
    if(dataSize>=8&&dataSize<=size-12&&
       view.getUint32(offset+12,true)===0x2b464d45&&view.getUint16(offset+16,true)===0x4001)return true;
    if(type===14)break;
    offset+=size;
  }
  return false;
}
function frameForBitmap(buffer) {
  const view=new DataView(buffer);
  const scaleX=view.getInt32(72,true)/(100*view.getInt32(80,true));
  const scaleY=view.getInt32(76,true)/(100*view.getInt32(84,true));
  const frame=[24,28,32,36].map(offset=>view.getInt32(offset,true));
  const round=n=>Math.sign(n)*Math.round(Math.abs(n));
  const left=round(frame[0]*scaleX),top=round(frame[1]*scaleY);
  const width=1+round((frame[2]-frame[0])*scaleX),height=1+round((frame[3]-frame[1])*scaleY);
  if(![left,top,width,height].every(Number.isSafeInteger)||scaleX<=0||scaleY<=0||
     width<1||height<1||width>4096||height>4096||width*height>4_000_000||
     Math.abs(left)+width>0x7fffffff||Math.abs(top)+height>0x7fffffff)throw Error('Invalid EMF+ bitmap frame');
  // The upstream renderer sizes its surface from these inclusive bounds.
  // Change a private playback copy, not the content saved with the project.
  const playback=buffer.slice(0), target=new DataView(playback);
  [left,top,left+width-1,top+height-1].forEach((value,i)=>target.setInt32(8+4*i,value,true));
  const deviceFrame=frame.map((value,i)=>value*(i%2===0?scaleX:scaleY));
  return {playback,width,height,deviceFrame};
}

// The upstream canvas selection is module-scoped. Serialize its scoped
// changes so two image loads cannot switch the other load's active backend.
let pending=Promise.resolve();
export function decodeEmfPlusBitmap(buffer,bitmapPlaybackX86=false,targetSize) {
  const render=pending.then(()=>renderBitmap(buffer,bitmapPlaybackX86,targetSize));
  pending=render.catch(()=>{});
  return render;
}
async function renderBitmap(buffer,bitmapPlaybackX86,targetSize) {
  const frame=frameForBitmap(buffer);
  const {playback,deviceFrame}=frame;
  const [width,height]=targetSize??[frame.width,frame.height];
  const {convertMetafileToImageData,setSoftwareCanvasOnly,setBitmapPlaybackX86}=await import('../../../../_runtime/emf-plus/render.js');
  const options={maxCanvasDimension:4096};
  if(targetSize){
    if(![width,height].every(Number.isSafeInteger)||width<2||height<2||
       width>4096||height>4096||width*height>4_000_000)throw Error('Invalid EMF+ playback size');
    // Graphics.DrawImage uses the physical recording bounds before rounding
    // to device pixels. Its destination spans the first and last centers.
    const [left,top,right,bottom]=deviceFrame;
    if(!(right>left&&bottom>top))throw Error('Invalid EMF+ bitmap frame');
    const sx=(width-1)/(right-left),sy=(height-1)/(bottom-top);
    options.rasterPlaybackSize=targetSize;
    options.plusBaseTransform=[sx,0,0,sy,-left*sx,-top*sy];
    // Bitmap records in Half mode scale the recording's pixel offset
    // with the destination transform. The resampler already applies a
    // half destination pixel, so translate by the difference.
    options.plusImagePixelOffset=[(1-sx)/2,(1-sy)/2];
  }
  let raster;
  setBitmapPlaybackX86(bitmapPlaybackX86);
  try {
    setSoftwareCanvasOnly(true);
    try { raster=await convertMetafileToImageData(playback,options); }
    finally { setSoftwareCanvasOnly(false); }
    // The software target refuses text when it has no suitable font or image
    // backend. The browser canvas can still play those files with local fonts.
    raster??=await convertMetafileToImageData(playback,options);
  } finally { setBitmapPlaybackX86(false); }
  if(!raster||raster.width!==width||raster.height!==height)throw Error('Unsupported EMF+ bitmap');
  const {data}=raster,bgra=new Uint8Array(data.length);
  // Bitmap exposes straight channels through a truncated fixed-point
  // reciprocal, whereas the portable renderer rounds to nearest.
  const windows=(component,alpha,reciprocal)=>(Math.floor((component*alpha+127)/255)*reciprocal)>>>16;
  for(let i=0;i<data.length;i+=4){
    const a=data[i+3];
    if(!a)continue;
    if(a===255){
      bgra[i]=data[i+2]; bgra[i+1]=data[i+1]; bgra[i+2]=data[i]; bgra[i+3]=255;
      continue;
    }
    const reciprocal=Math.floor(255*65536/a);
    bgra[i]=windows(data[i+2],a,reciprocal); bgra[i+1]=windows(data[i+1],a,reciprocal);
    bgra[i+2]=windows(data[i],a,reciprocal); bgra[i+3]=a;
  }
  return {width,height,bgra};
}
