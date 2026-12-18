import {encodeJpeg} from './Jpeg.mjs';

// Delphi's encoder follows the AA&N float transform rather than the IJG
// integer transform used in WinQuant. This software is based in part on the
// work of the Independent JPEG Group (jfdctflt.c, Thomas G. Lane).
// See the shared encoder's README.ijg.
const aan = [1,1.387039845,1.306562965,1.175875602,1,.785694958,.541196100,.275899379];
const f = Math.fround;
const c4 = f(.707106781), c6 = f(.382683433);
const c2MinusC6 = f(.541196100), c2PlusC6 = f(1.306562965);

function transformLine(work,p,s) {
  const a=f(work[p]+work[p+7*s]), d=f(work[p]-work[p+7*s]);
  const b=f(work[p+s]+work[p+6*s]), c=f(work[p+s]-work[p+6*s]);
  const e=f(work[p+2*s]+work[p+5*s]), t=f(work[p+2*s]-work[p+5*s]);
  const g=f(work[p+3*s]+work[p+4*s]), h=f(work[p+3*s]-work[p+4*s]);
  const u=f(a+g),j=f(b+e),k=f(b-e),l=f(a-g);
  // The Delphi binary's x87 code stores each named intermediate as float32,
  // while combined multiply/add or subtract/multiply pairs stay on stack.
  const z=f((k+l)*c4);
  work[p]=u+j; work[p+4*s]=u-j;
  work[p+2*s]=l+z; work[p+6*s]=l-z;

  const m=f(h+t),n=f(t+c),o=f(c+d);
  const z5=f((m-o)*c6),z2=f(m*c2MinusC6+z5),z4=f(o*c2PlusC6+z5);
  const z3=f(n*c4),z11=f(d+z3),z13=f(d-z3);
  work[p+5*s]=z13+z2; work[p+3*s]=z13-z2;
  work[p+s]=z11+z4; work[p+7*s]=z11-z4;
}

export function encodeDelphiJpeg(bitmap,quality,{onChunk}={}) {
  const work = new Float32Array(64), scales = new Map();
  function transform(block, table) {
    let reciprocals=scales.get(table);
    if(!reciprocals) {
      reciprocals=Float32Array.from(table,(q,i)=>1/(q*8*aan[i>>>3]*aan[i&7]));
      scales.set(table,reciprocals);
    }
    work.set(block);
    for(let i=0;i<8;i++) transformLine(work,i*8,1);
    for(let i=0;i<8;i++) transformLine(work,i,8);
    for(let i=0;i<64;i++) block[i]=Math.round(f(work[i]*reciprocals[i]));
  }
  return encodeJpeg(bitmap,quality,{transform,onChunk});
}
