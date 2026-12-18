import {FXRGB} from './functions.js';

// LogLuv conversion and the SGI chromaticity grid from libtiff 3.5.7
// (tif_luv.c and uvcode.h). See tiff-sgilog-LICENSE.txt.
// Each pair gives a row's first chromaticity code and its u coordinate.
const uvRows=[
  0,0.247663,4,0.243779,10,0.241684,17,0.237874,26,0.235906,
  36,0.232153,48,0.228352,62,0.226259,77,0.222371,94,0.220410,
  112,0.214710,133,0.212714,155,0.210721,178,0.204976,204,0.202986,
  231,0.199245,260,0.195525,291,0.193560,323,0.189878,357,0.186216,
  393,0.186216,429,0.182592,467,0.179003,507,0.175466,549,0.172001,
  593,0.172001,637,0.168612,683,0.168612,729,0.163575,778,0.158642,
  830,0.158642,882,0.158642,934,0.153815,989,0.153815,1044,0.149097,
  1102,0.149097,1160,0.142746,1222,0.142746,1284,0.142746,1346,0.138270,
  1411,0.138270,1476,0.138270,1541,0.132166,1610,0.132166,1679,0.126204,
  1752,0.126204,1825,0.126204,1898,0.120381,1975,0.120381,2052,0.120381,
  2129,0.120381,2206,0.112962,2288,0.112962,2370,0.112962,2452,0.107450,
  2538,0.107450,2624,0.107450,2710,0.107450,2796,0.100343,2887,0.100343,
  2978,0.100343,3069,0.095126,3164,0.095126,3259,0.095126,3354,0.095126,
  3449,0.088276,3549,0.088276,3649,0.088276,3749,0.088276,3849,0.081523,
  3954,0.081523,4059,0.081523,4164,0.081523,4269,0.074861,4379,0.074861,
  4489,0.074861,4599,0.074861,4709,0.068290,4824,0.068290,4939,0.068290,
  5054,0.068290,5169,0.063573,5288,0.063573,5407,0.063573,5526,0.063573,
  5645,0.057219,5769,0.057219,5893,0.057219,6017,0.057219,6141,0.050985,
  6270,0.050985,6399,0.050985,6528,0.050985,6657,0.050985,6786,0.044859,
  6920,0.044859,7054,0.044859,7188,0.044859,7322,0.040571,7460,0.040571,
  7598,0.040571,7736,0.040571,7874,0.036339,8016,0.036339,8158,0.036339,
  8300,0.036339,8442,0.032139,8588,0.032139,8734,0.032139,8880,0.032139,
  9026,0.027947,9176,0.027947,9326,0.027947,9476,0.023739,9630,0.023739,
  9784,0.023739,9938,0.023739,10092,0.019504,10250,0.019504,10408,0.019504,
  10566,0.016976,10727,0.016976,10888,0.016976,11049,0.016976,11210,0.012639,
  11375,0.012639,11540,0.012639,11705,0.009991,11873,0.009991,12041,0.009991,
  12209,0.009016,12379,0.009016,12549,0.009016,12719,0.006217,12892,0.006217,
  13065,0.005097,13240,0.005097,13415,0.005097,13590,0.003909,13767,0.003909,
  13944,0.002340,14121,0.002389,14291,0.001068,14455,0.001653,14612,0.000717,
  14762,0.001614,14905,0.000270,15041,0.000484,15170,0.001103,15293,0.001242,
  15408,0.001188,15517,0.001011,15620,0.000709,15717,0.000301,15806,0.002416,
  15888,0.003251,15964,0.003246,16033,0.004141,16095,0.005963,16150,0.008839,
  16197,0.010490,16237,0.016994,16268,0.023659,
];
const uvStep=Math.fround(.0035),vStart=Math.fround(.01694);
function chromaticity(code){
  if(code>=16289)return [.210526316,.473684211];
  let first=0,last=uvRows.length/2;
  while(last-first>1){
    const mid=(first+last)>>>1;
    if(code>=uvRows[mid*2])first=mid;else last=mid;
  }
  return [Math.fround(uvRows[first*2+1])+(code-uvRows[first*2]+.5)*uvStep,
    vStart+(first+.5)*uvStep];
}
const gamma=n=>n<=0?0:n>=1?255:Math.floor(256*Math.sqrt(n));
function logL16(word){
  const magnitude=word&0x7fff;
  return (word&0x8000)||!magnitude?0:Math.exp(Math.LN2/256*(magnitude+.5)-Math.LN2*64);
}
function displayPixel(word,gray,packed){
  const code=word>>>14;
  const light=packed?(code?Math.exp(Math.LN2/64*(code+.5)-Math.LN2*12):0):logL16(gray?word:word>>>16);
  if(!light)return FXRGB(0,0,0);
  if(gray){const k=gamma(light);return FXRGB(k,k,k);}
  const [u,v]=packed?chromaticity(word&0x3fff):[((word>>>8&255)+.5)/410,((word&255)+.5)/410];
  const s=1/(6*u-16*v+12),x=9*u*s,y=4*v*s;
  const X=Math.fround(x/y*light),Y=Math.fround(light),Z=Math.fround((1-x-y)/y*light);
  return FXRGB(gamma(2.690*X-1.276*Y-.414*Z),gamma(-1.022*X+1.978*Y+.044*Z),gamma(.061*X-.224*Y+1.163*Z));
}

// SGILog restart markers are implicit: each scanline contains a complete
// RLE stream for each significant byte, or three raw bytes per LogLuv24 pixel.
export function putSgiLog(out,raw,{x,y,width,height,gray,packed}){
  const invalid=()=>{throw new Error('Invalid TIFF SGILog scanline.');};
  const bytePlanes=gray?2:4;
  const minBytes=packed?width*3:Math.ceil(width/129)*2*bytePlanes;
  if(minBytes*height>raw.length)invalid();
  const row=packed?null:new Uint32Array(width);
  const visibleWidth=Math.min(width,out.width-x),visibleHeight=Math.min(height,out.height-y);
  let p=0;
  for(let v=0;v<height;v++){
    const start=(y+v)*out.width+x;
    if(packed){
      if(v<visibleHeight)for(let u=0;u<visibleWidth;u++){
        const i=p+u*3;
        out.data[start+u]=displayPixel(raw[i]<<16|raw[i+1]<<8|raw[i+2],false,true);
      }
      p+=width*3;
      continue;
    }
    row.fill(0);
    for(let shift=(bytePlanes-1)*8;shift>=0;shift-=8){
      for(let u=0;u<width;){
        if(p>=raw.length)invalid();
        const count=raw[p++];
        if(count>=128){
          const end=u+count-126;
          if(end>width||p>=raw.length)invalid();
          const bits=raw[p++]<<shift;
          while(u<end)row[u++]|=bits;
        }else{
          const end=u+count;
          if(end>width||p+count>raw.length)invalid();
          while(u<end)row[u++]|=raw[p++]<<shift;
        }
      }
    }
    if(v<visibleHeight)for(let u=0;u<visibleWidth;u++)out.data[start+u]=displayPixel(row[u],gray,false);
  }
}
