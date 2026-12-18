import { jpegHeaderSegments } from '../../../../_runtime/libjpeg/header.mjs';
export { jpegFrame, jpegComponentCount } from '../../../../_runtime/libjpeg/header.mjs';

const ICC = [73,67,67,95,80,82,79,70,73,76,69,0]; // ICC_PROFILE\0

export function jpegProfile(bytes) {
  let total=0,length=0;
  const chunks=new Map();
  for(const [marker,segment] of jpegHeaderSegments(bytes)) {
    if(marker!==0xe2||segment.length<14||!ICC.every((b,i)=>segment[i]===b)) continue;
    const number=segment[12],count=segment[13];
    if(!count||(total&&total!==count)||number>count||chunks.has(number)) throw Error('Invalid JPEG ICC markers');
    const data=segment.subarray(14);
    total=count;
    length+=data.length;
    chunks.set(number,data);
  }
  if(!total) return null;
  if(chunks.size!==total||!length) throw Error('Incomplete JPEG ICC profile');
  const profile=new Uint8Array(length);
  // Java 8's native reader accepts both zero-based and one-based sequences.
  const first=chunks.has(0)?0:1;
  let dest=0;
  for(let n=first;n<first+total;n++) {
    const data=chunks.get(n);
    if(!data) throw Error('Incomplete JPEG ICC profile');
    profile.set(data,dest);
    dest+=data.length;
  }
  return length>=128?profile:null;
}
