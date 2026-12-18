import {cols,rgba} from './colors.js';
import {paintAggImage} from './agg-image.js';

export const isImageStyle=style=>style===1||style===4;
// AxesImage transforms the two extent corners before resampling. Its
// extent starts at -0.5 on both axes, so a masked logarithm poisons the
// image transform even if both edges of the current view are positive.
export const maskedImageExtent=figure=>isImageStyle(figure.style)&&
  (figure.logAxes?.x||figure.logAxes?.y);

export function polarCircle(box) {
  const x=box.left+box.width/2,y=box.top+box.height/2,r=Math.min(box.width,box.height)/2;
  const k=.2652031;
  const turn=([a,b],i)=>{
    for(let n=0;n<i;n++)[a,b]=[-b,a];
    return [x+r*a,y+r*b];
  };
  const arc=[[k,1],[Math.SQRT1_2-k*Math.SQRT1_2,Math.SQRT1_2+k*Math.SQRT1_2],[Math.SQRT1_2,Math.SQRT1_2]];
  const arc2=arc.slice(0,2).reverse().map(([a,b])=>[b,a]).concat([[1,0]]);
  const curves=[];
  // Start at the bottom of the polar axes, then travel towards the right.
  for(const i of [0,3,2,1])curves.push(arc.map(p=>turn(p,i)),arc2.map(p=>turn(p,i)));
  return {start:turn([0,1],0),curves};
}

export function plotImageLayer(figure,box,view,pageHeight) {
  const scale=figure.dpi/72;
  const width=Math.round((box.left+box.width)*scale)-Math.round(box.left*scale)+1;
  const height=Math.round((pageHeight-box.top)*scale)-Math.round((pageHeight-box.top-box.height)*scale)+1;
  const clip={left:0,top:0,width:width-1,height:height-1};
  const image={width,height,data:new Uint8Array(width*height*4)};
  if(maskedImageExtent(figure)){
    // The native sampled image retains the transparent axes background.
    for(let i=0;i<image.data.length;i+=4)image.data.fill(255,i,i+3);
    return {...image,scale};
  }
  const transformed={left:clip.width*view.x,top:clip.height*view.y,width:clip.width*view.scaleX,height:clip.height*view.scaleY};
  const {grid,color}=figure;
  paintAggImage(image,rgba(grid.data,cols[color]),grid.width,grid.height,transformed,clip,true,view.flipY);
  return {...image,scale};
}

// The vector writer uses significant digits. JS toPrecision rounds true
// halfway values upwards, while C's %g rounds those to an even digit.
const floatBits=new DataView(new ArrayBuffer(8));
function isHalfway(value,base,decimalExponent){
  floatBits.setFloat64(0,value);
  const bits=floatBits.getBigUint64(0),exponent=Number(bits>>52n)&2047;
  const mantissa=(bits&0xfffffffffffffn)|(exponent?1n<<52n:0n);
  const scale=exponent?exponent-1075:-1074;
  const num=scale<0?mantissa:mantissa<<BigInt(scale);
  const den=scale<0?1n<<BigInt(-scale):1n;
  const decimalBase=BigInt(base)*2n+1n;
  return decimalExponent<0?
    num*2n*10n**BigInt(-decimalExponent)===decimalBase*den:
    num*2n===decimalBase*10n**BigInt(decimalExponent)*den;
}
export function vectorNumber(n, precision=6) {
  if(n===0)return '0';
  if(!Number.isFinite(n))throw new Error('Nonfinite vector coordinate');
  const abs=Math.abs(n);
  const exponent=Number(abs.toExponential().split('e')[1]),decimalExponent=exponent-precision+1;
  const unit=10**decimalExponent,scaled=abs/unit,base=Math.floor(scaled);
  let rounded=abs.toPrecision(precision);
  if(base%2===0&&Math.abs(scaled-base-.5)<.001&&isHalfway(abs,base,decimalExponent))
    rounded=(base*unit).toPrecision(precision);
  const value=Number(rounded);
  if(value!==0&&(value<.0001||value>=10**precision)){
    const [digits,exp]=value.toExponential().split('e');
    return (n<0?'-':'')+digits+'e'+(exp[0]==='-'?'-':'+')+String(Math.abs(Number(exp))).padStart(2,'0');
  }
  return (n<0?'-':'')+String(value);
}
