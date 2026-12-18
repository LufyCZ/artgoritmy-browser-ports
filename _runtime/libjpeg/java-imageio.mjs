import {frameFromSegment,isFrame,jpegHeaderSegments,usesVerticalChromaOnly} from './header.mjs';

export {decodeJpegWithEofRecovery as decodeJavaJpegRaster,jpegHasStartOfScan} from './recovery.mjs';

const JFIF = [74,70,73,70,0];
const ADOBE = [65,100,111,98,101];

export function jpegImageIOInput(bytes) {
  let frame=null,jfif=false,adobe,firstSavedMarker;
  for(const [marker,data] of jpegHeaderSegments(bytes)) {
    if(isFrame(marker)) frame=frameFromSegment(data);
    if(marker===0xe0&&data.length>=14&&JFIF.every((b,i)=>data[i]===b)) jfif=true;
    if(marker===0xee&&data.length>=12&&ADOBE.every((b,i)=>data[i]===b)) adobe=data[11];
    if(marker===0xe1||marker===0xe2) firstSavedMarker??=marker;
  }
  const unsupported=()=>new Error('javax.imageio.IIOException: Unsupported Image Type');
  // ImageIO replicates chroma rows in the vertical-only 4:4:0 layout.
  const boxUpsampling=usesVerticalChromaOnly(frame);
  if(frame?.count===4) throw unsupported();
  if(frame?.count!==3) return {bytes,boxUpsampling};
  if(adobe!==undefined) {
    if(adobe!==1&&(adobe!==0||jfif)) throw unsupported();
    return {bytes,boxUpsampling};
  }
  // Java 8 treats a first saved APP1 as Exif. Without that or JFIF,
  // equally sampled components with nonstandard IDs imply RGB.
  const {components,sampling}=frame;
  const numeric=[1,2,3].every((id,i)=>components[i]===id);
  const rgb=[82,71,66].every((id,i)=>components[i]===id);
  if(jfif||firstSavedMarker===0xe1||numeric||rgb||sampling.length!==3||
     !sampling.every(factor=>factor===sampling[0])) return {bytes,boxUpsampling};

  // Set a private libjpeg input hint. The original component IDs, scan
  // data and ICC markers remain unchanged.
  const hint=[255,238,0,14,...ADOBE,0,100,0,0,0,0,0];
  const input=new Uint8Array(bytes.length+hint.length);
  input.set(bytes.subarray(0,2));
  input.set(hint,2);
  input.set(bytes.subarray(2),2+hint.length);
  return {bytes:input,boxUpsampling};
}
