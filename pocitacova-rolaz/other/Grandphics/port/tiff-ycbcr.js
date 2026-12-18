// TIFF 6.0 YCbCr equations with the archived decoder's fixed-point rounding.
// This build ignores ReferenceBlackWhite and centers chroma at 128.
export function makeTiffYcbcr(coefficients=[.299,.587,.114]) {
 const [red,green,blue]=coefficients;
 if(coefficients.length!==3||!coefficients.every(k=>Number.isFinite(k)&&k>=0&&k<=1)||green===0)
  throw new Error('Unsupported TIFF YCbCr coefficients.');
 const clamp=n=>Math.min(255,Math.max(0,n)),fixed=n=>Math.round(n*65536);
 const rGain=2-2*red,bGain=2-2*blue;
 const rc=fixed(rGain),bc=fixed(bGain),gcR=fixed(red*rGain/green),gcB=fixed(blue*bGain/green);
 const offR=new Int32Array(256),offB=new Int32Array(256);
 for(let c=0;c<256;c++){offR[c]=(rc*(c-128)+32768)>>16;offB[c]=(bc*(c-128)+32768)>>16;}
 return (y,cb,cr)=>{
  const r=clamp(y+offR[cr]),b=clamp(y+offB[cb]);
  const g=clamp(y+Math.floor((32768-gcR*(cr-128)-gcB*(cb-128))/65536));
  return (r|(g<<8)|(b<<16)|0xff000000)>>>0;
 };
}
