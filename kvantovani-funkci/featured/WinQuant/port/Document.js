import {Single as S,Trunc,RGB,RNG,setShortString,getShortString} from './Delphi.js';
import {normalizeSingle} from './X87.js';
export const MaxFunctionLength=255,MaxNameLength=100;
export const Patterns=[[[1,1,1,1],[1,0,1,0],[1,1,1,1],[1,0,1,0]],[[1,0,1,0],[0,1,0,1],[1,0,1,0],[0,1,0,1]],[[1,0,1,0],[0,0,0,0],[1,0,1,0],[0,0,0,0]],[[1,1,1,1],[1,0,0,0],[1,0,0,0],[1,0,0,0]],[[0,1,1,0],[1,0,0,1],[1,0,0,1],[0,1,1,0]],[[1,0,1,0],[1,0,1,0],[1,0,1,0],[1,0,1,0]],[[1,1,1,1],[0,0,0,0],[1,1,1,1],[0,0,0,0]],[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]]];
export class TDocument {
  constructor(){Object.defineProperties(this,{NameBytes:{value:new Uint8Array(101)},FuncBytes:{value:new Uint8Array(256)}});this.ColIntList=[];this.AddInt(0,0,1,255,65535,0,1,false,0,50);this.Name='Default';this.Func='x*y';this.XF=-1;this.XT=1;this.YF=-1;this.YT=1;this.XRes=300;this.YRes=300;this.RangeF=-1;this.RangeT=1;this.UndefColor=0;}
  get Name(){return getShortString(this.NameBytes);}
  set Name(value){setShortString(this.NameBytes,value);}
  get Func(){return getShortString(this.FuncBytes);}
  set Func(value){setShortString(this.FuncBytes,value);}
  ClearList(){this.ColIntList=[];}
  Copy(source){for(const key of ['Name','Func','XF','XT','YF','YT','XRes','YRes','RangeF','RangeT','UndefColor'])this[key]=source[key];this.ClearList();for(const i of source.ColIntList)this.AddInt(this.IntCount(),i);}
  SaveToStream(s){s.write(this.NameBytes);s.write(this.FuncBytes);for(const k of ['XF','XT','YF','YT','RangeF','RangeT'])s.put('f32',this[k]);for(const k of ['XRes','YRes','UndefColor'])s.put('i32',this[k]);s.put('i32',this.IntCount());for(const i of this.ColIntList){for(const k of ['FromPer','ToPer'])s.put('f32',i[k]);for(const k of ['LeftColor','RightColor'])s.put('i32',i[k]);s.put('u8',i.Effect);s.put('i32',i.Pattern);s.put('u8',+i.Invert);s.put('u8',i.IPStyle);s.put('f32',i.LevORRand);}}
  LoadFromStream(s){this.ClearList();this.NameBytes.set(s.read(101));this.FuncBytes.set(s.read(256));for(const k of ['XF','XT','YF','YT','RangeF','RangeT'])this[k]=s.number('f32');for(const k of ['XRes','YRes','UndefColor'])this[k]=s.number('i32');const n=s.number('i32');for(let j=0;j<n;j++){const i={};for(const k of ['FromPer','ToPer'])i[k]=s.number('f32');for(const k of ['LeftColor','RightColor'])i[k]=s.number('i32');i.Effect=s.number('u8');i.Pattern=s.number('i32');i.Invert=!!s.number('u8');i.IPStyle=s.number('u8');i.LevORRand=s.number('f32');this.AddInt(j,i);}}
  GetRes(){return [this.XRes,this.YRes];} GetXRes(){return this.XRes;} GetYRes(){return this.YRes;}
  SetRes(xr,yr){this.XRes=xr<=0?1:xr;this.YRes=yr<=0?1:yr;}
  IntCount(){return this.ColIntList.length;}
  GetInt(index){return this.ColIntList[index]??null;}
  RequiredInt(index){const i=this.GetInt(index);if(!i)throw new Error('Access violation');return i;}
  AddInt(Index,FromPer,ToPer,LeftColor,RightColor,Effect,Pattern,Invert,IPStyle,LevORRand){const i=typeof FromPer==='object'?{...FromPer}:{FromPer:S(FromPer),ToPer:S(ToPer),LeftColor,RightColor,Effect,Pattern,Invert,IPStyle,LevORRand:S(LevORRand)};if(Index<0||Index>this.IntCount())throw new Error('List index out of bounds ('+Index+')');this.ColIntList.splice(Index,0,i);}
  DelInt(index){if(!this.GetInt(index))throw new Error('List index out of bounds ('+index+')');this.ColIntList.splice(index,1);}
  DelAndResizeInt(index){if(this.IntCount()>1){if(index===0)this.RequiredInt(1).FromPer=this.RequiredInt(0).FromPer;else this.RequiredInt(index-1).ToPer=this.RequiredInt(index).ToPer;this.DelInt(index);}}
  SplitInt(index){const i=this.RequiredInt(index),mid=S((i.FromPer+i.ToPer)/2);this.AddInt(index+1,{...i,FromPer:mid});i.ToPer=mid;}
  ChangeFromInt(index,newrange){newrange=S(newrange);if(newrange>=0&&newrange<this.RequiredInt(index).ToPer){this.RequiredInt(index).FromPer=newrange;let i=index-1;while(this.RequiredInt(i).FromPer>newrange){this.DelInt(i);i--;}this.RequiredInt(i).ToPer=newrange;}}
  ChangeToInt(index,newrange){newrange=S(newrange);if(newrange<=1&&newrange>this.RequiredInt(index).FromPer){this.RequiredInt(index).ToPer=newrange;const i=index+1;while(this.RequiredInt(i).ToPer<newrange)this.DelInt(i);this.RequiredInt(i).FromPer=newrange;}}
  EqualizeIntLengths(){const count=this.IntCount();for(let j=0;j<count-1;j++){const range=S((j+1)/count);this.GetInt(j).ToPer=range;this.GetInt(j+1).FromPer=range;}}
  CopyIntColoring(index,source){const i=this.GetInt(index);if(i)for(const k of ['LeftColor','RightColor','Effect','Pattern','Invert','IPStyle','LevORRand'])i[k]=source[k];}
  GetColorAtInt(PercentPos,i,PatPos,random=RNG){
    let Par=S(PercentPos);if(PercentPos<0)Par=0;if(PercentPos>1)Par=1;
    if(i.IPStyle===1)Par=S(Par*Par);if(i.IPStyle===2)Par=S(Math.sqrt(Par));let NPar=S(1-Par);
    const blend=()=>RGB(...[0,8,16].map(shift=>Trunc(((i.LeftColor>>>shift)&255)*NPar+((i.RightColor>>>shift)&255)*Par)));
    const bit=()=>{const b=Patterns[i.Pattern]?.[PatPos.X%4]?.[PatPos.Y%4];if(b===undefined)throw new Error('Access violation');return !!b;};
    switch(i.Effect){
      case 0:return blend();case 1:return random.Random()<Par?i.RightColor:i.LeftColor;
      case 2:return bit()===i.Invert?i.LeftColor:i.RightColor;
      case 3:if(bit()!==i.Invert){NPar=Par;Par=S(1-NPar);}return blend();
      case 4:case 5:{const b=bit();if(b===i.Invert&&i.Effect===4)return i.LeftColor;if(b!==i.Invert&&i.Effect===5)return i.RightColor;return blend();}
      case 6:return Trunc(Par*i.LevORRand)%2===0?i.LeftColor:i.RightColor;
      case 7:case 8:return Trunc(Par*i.LevORRand)%2===0?(i.Effect===7?i.LeftColor:i.RightColor):blend();
      case 9:return random.Random()*i.LevORRand<1?i.LeftColor:i.RightColor;
      default:return 0;
    }
  }
  GetColorGlobal(PercentPos,PatPos,random=RNG){PercentPos=S(PercentPos);if(PercentPos<0)PercentPos=0;if(PercentPos>1)PercentPos=1;let index=0;while(this.RequiredInt(index).ToPer<PercentPos)index++;const i=this.RequiredInt(index);return i.ToPer-i.FromPer<=0?i.LeftColor:this.GetColorAtInt(normalizeSingle(PercentPos,i.FromPer,i.ToPer),i,PatPos,random);}
}
