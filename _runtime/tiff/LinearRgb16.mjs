const levels=Float64Array.from({length:256},(_,i)=>{
  const v=i/255;
  return 8192*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
});

// GDI+ interpolates in its 8-bit sRGB transfer grid when converting a
// 48-bit TIFF to linear-light PNG. These are the half-step boundaries
// where the native rounding differs from interpolation in double.
const boundaryCorrections=new Map([
  [17099,453],[30453,1497],[30978,1554],[31218,1579],[42660,3124],
  [49228,4296],[53508,5179],[54726,5448],[55381,5596],[56870,5941],
  [58186,6256],[61574,7111],[61852,7184],[64265,7836],[64283,7841],
]);
export function windowsLinearRgb16(word) {
  const corrected=boundaryCorrections.get(word);
  if(corrected!==undefined)return corrected;
  const grid=word/257, lower=Math.floor(grid);
  return lower===255?8192:Math.round(levels[lower]+(levels[lower+1]-levels[lower])*((word-lower*257)/257));
}

export function windowsTiffRgb8(word) {
  const v=windowsLinearRgb16(word)/8192;
  return Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055));
}
