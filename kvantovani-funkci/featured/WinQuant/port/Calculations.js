import {TParser,EOverflow,EUnderflow,EParseError} from './UParser.js';
import {Single as S,pixel,RNG} from './Delphi.js';
import {sampleAxis,normalizeSingle} from './X87.js';
export class ECalcError extends Error {}

function resizeBitmap(bitmap,width,height) {
  if(bitmap.width===width&&bitmap.height===height)return;
  const {data:old, reserved:oldReserved, width:oldWidth, height:oldHeight}=bitmap;
  let data,reserved;
  try {
    data=new Uint8Array(width*height*4).fill(255);
    // The first Win32 bitmap starts white, including the reserved byte.
    // Later resizes keep the top-left overlap and pad with white and X=0.
    if(!old||oldReserved)reserved=new Uint8Array(width*height);
  } catch {
    throw new Error('Out of memory');
  }
  if(!old)reserved.fill(255);
  else {
    const w=Math.min(width,oldWidth),h=Math.min(height,oldHeight);
    for(let y=0;y<h;y++){
      data.set(old.subarray(y*oldWidth*4,(y*oldWidth+w)*4),y*width*4);
      if(oldReserved)reserved.set(oldReserved.subarray(y*oldWidth,y*oldWidth+w),y*width);
    }
  }
  Object.assign(bitmap,{width,height,data});
  if(reserved)bitmap.reserved=reserved;
  else delete bitmap.reserved;
}

export class TCalculator {
  constructor(random=RNG,randomize=true){this.Parser=new TParser(random,randomize);this.MinVal=0;this.MaxVal=0;this.StopIt=false;this.OnProgress=null;this.random=random;}
  async Calculate(bitmap,doc,yieldRows=()=>Promise.resolve()){
    try {
      this.Parser.ParseString=doc.Func;this.Parser.Prepare();
      const [XRes,YRes]=doc.GetRes();this.MaxVal=S(-3.4e38);this.MinVal=S(3.4e38);this.StopIt=false;
      if(XRes<0||YRes<0)throw new Error('Invalid bitmap size');
      resizeBitmap(bitmap,XRes,YRes);
      if(doc.RangeF===doc.RangeT)throw new ECalcError("ERROR: Value range 'from' and 'to' values must not be equal");
      if(doc.RangeF>doc.RangeT)[doc.RangeF,doc.RangeT]=[doc.RangeT,doc.RangeF];
      const XS=sampleAxis(doc.XF,doc.XT,XRes),YS=sampleAxis(doc.YF,doc.YT,YRes);
      for(let J=0;J<YRes;J++){
        for(let I=0;I<XRes;I++){
          const parser=this.Parser;parser.XVar=XS[I];parser.YVar=YS[J];let Value;
          try{parser.Evaluate();if(parser.MathError){pixel(bitmap,I,J,doc.UndefColor);continue;}Value=parser.Result;}
          catch(e){if(e instanceof EOverflow)Value=doc.RangeT;else if(e instanceof EUnderflow)Value=doc.RangeF;else throw e;}
          if(this.MinVal>Value)this.MinVal=S(Value);if(this.MaxVal<Value)this.MaxVal=S(Value);
          if(Value>doc.RangeT)Value=doc.RangeT;else if(Value<doc.RangeF)Value=doc.RangeF;
          pixel(bitmap,I,J,doc.GetColorGlobal(normalizeSingle(Value,doc.RangeF,doc.RangeT),{X:I,Y:J},this.random));
        }
        bitmap.reserved?.fill(0,J*XRes,(J+1)*XRes);
        if(J%5===0&&this.OnProgress)this.OnProgress(this,Math.trunc(J/YRes*100));
        await yieldRows(J);if(this.StopIt)return false;
      }
      delete bitmap.reserved;
      return true;
    }catch(e){if(e instanceof EParseError||e instanceof ECalcError){if(this.OnError)await this.OnError(e.message);else throw e;return false;}throw e;}
  }
}
