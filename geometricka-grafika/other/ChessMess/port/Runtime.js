import * as D from './Delphi.js';
import * as E from './Extended.js';
export function runtime() {
  const R={...D,...E,...D.colors,g:{},ready:false,z:1};
  R.i32=x=>x|0;R.tick=()=>{};R.IntToStr=x=>String(x);R.Point=(x,y)=>[x|0,y|0];R.Rect=(...a)=>a;
  R.ExtractFilePath=()=>'';R.Application={ExeName:''};
  for(const x of ['psClear','psSolid','WINDING','mbLeft','mbRight','mbYes','mbNo','mbOk','mtConfirmation','mtInformation','ofOverwritePrompt','ofNoChangeDir','ofPathMustExist','ofNoReadOnlyReturn','ofFileMustExist'])R[x]=x;
  R.mrYes=1;
  R.BeginPath=h=>h.BeginPath();R.EndPath=h=>h.EndPath();R.SetPolyFillMode=(h,m)=>{h.winding=m==='WINDING';return 1;};R.StrokeAndFillPath=h=>h.StrokeAndFillPath();
  return R;
}
