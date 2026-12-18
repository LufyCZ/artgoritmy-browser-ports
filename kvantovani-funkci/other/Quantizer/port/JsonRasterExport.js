// ImageMagick 7.0.6-7's JSON description of a direct-class RGBA framebuffer.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {pdfSignature} from './PdfSignature.js';

const quantumRange=65535;
const doubleBits=new DataView(new ArrayBuffer(8));
function general(value) {
  if (Number.isNaN(value)) return '-nan(ind)';
  if (!Number.isFinite(value)) return value<0 ? '-inf' : 'inf';
  if (value===0) return Object.is(value,-0) ? '-0' : '0';
  const sign=value<0 ? '-' : '';
  value=Math.abs(value);
  let exponent=+value.toExponential().split('e')[1];
  // Windows printf rounds decimal ties to even and pads the exponent to
  // three digits. Round the exact binary value after scaling by 10^places.
  const places=5-exponent;
  doubleBits.setFloat64(0,value);
  const bits=doubleBits.getBigUint64(0);
  const biased=Number(bits>>52n);
  const power=(biased || 1)-1075+places;
  let numerator=(bits&0xfffffffffffffn)|(biased ? 1n<<52n : 0n);
  let denominator=1n;
  if (places>=0) numerator*=5n**BigInt(places);
  else denominator*=5n**BigInt(-places);
  if (power>=0) numerator<<=BigInt(power);
  else denominator<<=BigInt(-power);
  let rounded=numerator/denominator;
  const remainder=2n*(numerator%denominator);
  if (remainder>denominator || (remainder===denominator && (rounded&1n))) rounded++;
  if (rounded===1000000n) {
    rounded/=10n;
    exponent++;
  }
  const digits=String(rounded).replace(/0+$/,'');
  if (exponent>=-4 && exponent<6) {
    if (exponent<0) return sign+'0.'+'0'.repeat(-exponent-1)+digits;
    const point=exponent+1;
    if (point>=digits.length) return sign+digits.padEnd(point,'0');
    return sign+digits.slice(0,point)+'.'+digits.slice(point);
  }
  return sign+digits[0]+(digits.length>1 ? '.'+digits.slice(1) : '')+
    'e'+(exponent<0 ? '-' : '+')+String(Math.abs(exponent)).padStart(3,'0');
}
// A Q16 HDRI channel is representable only when it round-trips exactly.
const supportedDepth=Array.from({length:256},(_,byte)=>{
  const value=byte*257;
  let mask=1<<16;
  for (let d=1; d<16; d++) {
    const range=(1<<d)-1;
    const reduced=Math.trunc(range*value/quantumRange+0.5);
    if (Math.fround(quantumRange*reduced/range)===value) mask|=1<<d;
  }
  return mask;
});
const lowestDepth=mask=>31-Math.clz32(mask&-mask);

function emptyStats() {
  return {min:quantumRange,max:0,sum:0,square:0,cube:0,fourth:0,depth:1};
}
function add(stats,value,square,cube,fourth) {
  if (value<stats.min) stats.min=value;
  if (value>stats.max) stats.max=value;
  stats.sum+=value;
  stats.square+=square;
  stats.cube+=cube;
  stats.fourth+=fourth;
}
function inverse(value) {
  return Math.abs(value)>=1e-15 ? 1/value : (value<0 ? -1e15 : 1e15);
}
function report(stats,count) {
  const scale=1/count;
  const mean=stats.sum*scale, square=stats.square*scale;
  const cube=stats.cube*scale, fourth=stats.fourth*scale;
  const root=Math.sqrt(square-mean*mean);
  const deviation=Math.sqrt(inverse(count-1)*count*root*root);
  const reciprocal=inverse(deviation);
  const skew=(cube-3*mean*square+2*mean*mean*mean)*(reciprocal*reciprocal*reciprocal);
  const kurt=(fourth-4*mean*cube+6*mean*mean*square-3*mean*mean*mean*mean)*
    (reciprocal*reciprocal*reciprocal*reciprocal)-3;
  return {min:general(stats.min),max:general(stats.max),mean:general(mean),
    standardDeviation:general(deviation),kurtosis:general(kurt),skewness:general(skew)};
}

function inspect(data) {
  const channels=Array.from({length:4},emptyStats), overall=emptyStats();
  const colors=new Set();
  let gray=true, bilevel=true, imageDepth=1, firstClear=-1;
  for (let i=0; i<data.length; i+=4) {
    const r=data[i], g=data[i+1], b=data[i+2], a=data[i+3];
    gray&&=r===g && r===b;
    bilevel&&=r===0 || r===255;
    if (a===0 && firstClear<0) firstClear=i;
    if (colors.size<=256) colors.add(a===0 ? 0 : (r<<24)|(g<<16)|(b<<8)|a);
    let common=0x1fffe;
    for (let c=0; c<4; c++) {
      const byte=data[i+c], value=byte*257;
      const square=value*value, cube=square*value, fourth=cube*value;
      const allowed=supportedDepth[byte], channel=channels[c];
      channel.depth=lowestDepth(allowed&(-1<<channel.depth));
      common&=allowed;
      add(channel,value,square,cube,fourth);
      add(overall,value,square,cube,fourth);
    }
    imageDepth=lowestDepth(common&(-1<<imageDepth));
  }
  const count=data.length/4;
  const channelDepth={alpha:channels[3].depth};
  const channelStatistics={Alpha:report(channels[3],count)};
  const names=gray ? ['Gray'] : ['Red','Green','Blue'];
  // The writer uses the bit-mask constants 1, 2 and 4 as array indexes
  // for RGB depths. The values come from green, blue and alpha instead.
  const depthChannels=gray ? [0] : [1,2,3];
  for (let i=0; i<names.length; i++) {
    channelDepth[names[i].toLowerCase()]=channels[depthChannels[i]].depth;
    channelStatistics[names[i]]=report(channels[i],count);
  }
  return {
    type:gray ? (bilevel ? 'Bilevel' : 'GrayscaleAlpha') :
      (colors.size<=256 ? 'PaletteAlpha' : 'TrueColorAlpha'),
    depth:imageDepth, channelDepth, pixels:data.length,
    ...(gray ? {} : {imageStatistics:{Overall:report(overall,data.length)}}),
    channelStatistics,
    alpha:firstClear<0 ? undefined : '#'+Array.from(data.subarray(firstClear,firstClear+4),
      byte=>(byte*257).toString(16).padStart(4,'0').toUpperCase()).join(''),
  };
}

function decimalSize(value) {
  if (Number(general(value))===value) return String(value);
  let unit=0;
  while (value>=1000 && unit<8) {
    value/=1000;
    unit++;
  }
  return general(value)+' KMGTPEZY'[unit].trim();
}

function fields(object) {
  return JSON.stringify(object,null,2).split('\n').slice(1,-1)
    .map(line=>'  '+line).join('\r\n');
}

export function encodeJsonRaster(data,width,height,filename) {
  const start=performance.now();
  const {type,depth,channelDepth,pixels,imageStatistics,channelStatistics,alpha}=inspect(data);
  const report={
    name:filename,format:'JSON',formatDescription:'JSON',mimeType:'application/json',class:'DirectClass',
    geometry:{width,height,x:0,y:0},units:'Undefined',type,
    ...(type==='TrueColorAlpha' ? {} : {baseType:'TrueColorAlpha'}),
    endianess:'Undefined',colorspace:'sRGB',depth,baseDepth:16,channelDepth,pixels,
    ...(imageStatistics ? {imageStatistics} : {}),channelStatistics,alpha,
    renderingIntent:'Perceptual',gamma:0.454545,
    chromaticity:{
      redPrimary:{x:0.64,y:0.33},greenPrimary:{x:0.3,y:0.6},
      bluePrimary:{x:0.15,y:0.06},whitePrimary:{x:0.3127,y:0.329},
    },
    matteColor:'#BDBDBD',backgroundColor:'#FFFFFF',borderColor:'#DFDFDF',
    transparentColor:'#00000000',interlace:'None',intensity:'Undefined',
    compose:'Over',dispose:'Undefined',iterations:0,compression:'Undefined',orientation:'Undefined',
    properties:{signature:pdfSignature(data,false)},tainted:true,
  };
  const elapsed=Math.max(0.001,(performance.now()-start)/1000);
  const numberPixels=width*height;
  const pad=(value,digits)=>String(value).padStart(digits,'0');
  // The writer reports the stream position before emitting "filesize".
  const preamble='[{\r\n  "image": {\r\n'+fields(report)+',\r\n';
  const filesize=decimalSize(new TextEncoder().encode(preamble).length)+'B';
  const footer=fields({
    filesize,numberPixels:decimalSize(numberPixels),
    pixelsPerSecond:decimalSize(Math.round(numberPixels/elapsed))+'B',userTime:'0.000u',
    elapsedTime:Math.floor(elapsed/60)+':'+pad(Math.ceil(elapsed%60),2)+'.'+pad(Math.floor(elapsed%1*1000),3),
    version:'file:///mingw64/share/doc/ImageMagick-7/index.html',
  });
  return new Blob([preamble,footer,'\r\n  }\r\n}\r\n]'],{type:'application/json'});
}
