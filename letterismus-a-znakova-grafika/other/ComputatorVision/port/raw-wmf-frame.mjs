import {readMetafilePolygons} from './metafile-poly.mjs';
import {readMetafileTransfer,readWmfTransferFrame} from './metafile-dib.mjs';
import {readMetafileFont,defaultMetafileFont,metafileTextRaster} from './metafile-text.mjs';
import {shapeRawWmfText} from './raw-wmf-text.mjs';
import {readWmfRegion} from './metafile-region.mjs';
import {rawClipSelect,rawClipRect,rawClipOffset,rawClipBounds} from './raw-wmf-clip.mjs';

// A raw WMF has no physical frame. Windows first records it on the
// reference display DC, then GDI+ Bitmap crops to that recording's inclusive
// device bounds. Use the paired Windows runner's logical display metrics
// to give the browser a stable reference DC.
export const wmfReferenceDisplay = Object.freeze([1280,900]);
const reference = wmfReferenceDisplay;
const mm = [1000,1000];
const malformed = () => Error('Metafile is not valid.');
const unsupported = type => Error('Unsupported raw WMF frame record '+type.toString(16));
const initial = viewport => ({
  mode:8, windowOrigin:[0,0], viewportOrigin:[0,0],
  windowExtent:viewport, viewportExtent:viewport, cursor:[0,0],
  penWidth:0,nullPen:false,font:defaultMetafileFont,align:0,opaque:true,clip:null,
});
const scales = (state,recording,display) => {
  const {mode,windowExtent,viewportExtent}=state;
  if(mode===1)return [1,1];
  if(mode>=2&&mode<=6){
    const units=[10,100,100/25.4,1000/25.4,1440/25.4][mode-2];
    return [display[0]/mm[0]/units,-display[1]/mm[1]/units];
  }
  const ratio=viewportExtent.map((n,i)=>n/windowExtent[i]);
  if(mode===8)return ratio;
  if(recording) {
    // The converter records an isotropic frame on a square-pixel grid.
    // Playback then uses the display DC's physical pixel aspect below.
    const scale=Math.min(...ratio.map(Math.abs));
    return [Math.sign(ratio[0])*scale,-Math.sign(ratio[1])*scale];
  }
  const limiting=Math.abs(ratio[0])*mm[0]/display[0]<=Math.abs(ratio[1])*mm[1]/display[1]?0:1;
  return ratio.map((n,i)=>Math.sign(n)*Math.abs(viewportExtent[limiting]*mm[limiting]*display[i]/
    (windowExtent[limiting]*display[limiting]*mm[i]))*(i===1?-1:1));
};
export function rawWmfPoint(axes,x,y) {
  const [[sx,sy],[wx,wy],[vx,vy]]=axes;
  return [(x-wx)*sx+vx,(y-wy)*sy+vy];
}

export async function frameRawWmf(records,retainRecords=true,{referenceDisplay=reference,viewport=referenceDisplay,textStrike}={}) {
  let state=initial(viewport);
  const axisState=(state,recording=false)=>[scales(state,recording,referenceDisplay),state.windowOrigin,state.viewportOrigin];
  const stack=[], objects=new Map(), mapped=[];
  let bounds=null,pending=null,emptyRecord=false;
  const strikeFor=textStrike??metafileTextRaster();
  function extendBounds(box) {
    if(!box.every(Number.isSafeInteger)||box.some(n=>Math.abs(n)>0x7fffffff))throw malformed();
    if(box[2]<box[0]||box[3]<box[1])return;
    if(!pending)pending=box;
    else for(let i=0;i<4;i++)pending[i]=(i<2?Math.min:Math.max)(pending[i],box[i]);
  }
  function flush() {
    if(!pending)return;
    const [l,t,r,b]=pending;
    const visible=rawClipBounds(state.clip,[l,t,r+1,b+1]);
    pending=null;
    if(!visible){emptyRecord=true;return;}
    const box=[visible[0],visible[1],visible[2]-1,visible[3]-1];
    if(!bounds)bounds=box;
    else for(let i=0;i<4;i++)bounds[i]=(i<2?Math.min:Math.max)(bounds[i],box[i]);
  }
  function add(points,stroke=false,rectangle=false,excluded=false) {
    if(!points.length)return;
    const axes=axisState(state,true);
    const box=[Infinity,Infinity,-Infinity,-Infinity];
    for(const point of points) {
      const [x,y]=rawWmfPoint(axes,...point).map(Math.round);
      box[0]=Math.min(box[0],x); box[1]=Math.min(box[1],y);
      box[2]=Math.max(box[2],x); box[3]=Math.max(box[3],y);
    }
    if(excluded){
      if(box[2]<=box[0]||box[3]<=box[1])return;
      const inset=rectangle&&state.nullPen?2:1;
      box[2]-=inset;box[3]-=inset;
    }
    if(stroke&&state.penWidth>0) {
      const width=axes[0].map(scale=>Math.abs(scale*state.penWidth));
      if(width.some(value=>Math.round(value)>=2)) {
        const margin=width.map(value=>rectangle?Math.ceil(value*5)+10:Math.floor((Math.round(value)+3)/2));
        box[0]-=margin[0]; box[1]-=margin[1];
        box[2]+=margin[0]; box[3]+=margin[1];
      }
    }
    extendBounds(box);
  }
  function addTransfer(args,type) {
    const {x,y,dw,dh}=readWmfTransferFrame(args,type);
    const axes=axisState(state,true);
    const from=rawWmfPoint(axes,x,y).map(Math.round);
    const to=rawWmfPoint(axes,x+dw,y+dh).map(Math.round);
    if(from.some((n,i)=>n===to[i]))return;
    // Recorded bitmap bounds include the origin edge but not the far
    // edge, even when the destination reflects one of the recorded axes.
    const box=[...from.map((n,i)=>n<to[i]?n:to[i]+1),
               ...from.map((n,i)=>n<to[i]?to[i]-1:n)];
    extendBounds(box);
  }
  for(const record of records) {
    const {type,args}=record;
    let rawTransfer,rawText;
    const s=i=>args.getInt16(i,true), w=i=>args.getUint16(i,true);
    const pair=(at=0)=>[s(at+2),s(at)];
    const setExtent=(key,value)=>{
      if(state.mode>=7&&value.every(n=>n&&Number.isFinite(n)))state[key]=value;
    };
    switch(type) {
      case 0x001e: stack.push({...state}); break;
      case 0x0127: {
        const relative=s(0), target=relative<0?stack.length+relative:relative-1;
        if(target>=0&&target<stack.length){flush();state=stack[target];stack.length=target;}
        break;
      }
      case 0x0103: if(w(0)>=1&&w(0)<=8)state.mode=w(0);break;
      case 0x020b: state.windowOrigin=pair();break;
      case 0x020c: setExtent('windowExtent',pair());break;
      case 0x020d: state.viewportOrigin=pair();break;
      case 0x020e: setExtent('viewportExtent',pair());break;
      case 0x020f: state.windowOrigin=pair().map((n,i)=>n+state.windowOrigin[i]);break;
      case 0x0211: state.viewportOrigin=pair().map((n,i)=>n+state.viewportOrigin[i]);break;
      case 0x0410: case 0x0412: {
        const key=type===0x0410?'windowExtent':'viewportExtent';
        setExtent(key,[s(6)/s(4),s(2)/s(0)].map((n,i)=>Math.trunc(n*state[key][i])));
        break;
      }
      case 0x02fa: case 0x02fb: case 0x02fc: case 0x06ff: {
        let i=0;while(objects.has(i))i++;
        objects.set(i,type===0x02fa?{width:w(0)===5?0:Math.abs(s(2)),nullPen:w(0)===5}
          : type===0x02fb?readMetafileFont(args,false)
          : type===0x06ff?{region:readWmfRegion(args)}:{});
        break;
      }
      case 0x012d: {
        const selected=objects.get(w(0));
        if(selected?.width!==undefined){state.penWidth=selected.width;state.nullPen=selected.nullPen;}
        if(selected?.font)state.font=selected.font;
        if(selected?.region){flush();state.clip=rawClipSelect(selected.region);emptyRecord=true;}
        break;
      }
      case 0x012c: {
        const selected=objects.get(w(0))?.region;
        if(!w(0)||selected){flush();state.clip=rawClipSelect(w(0)?selected:[]);emptyRecord=true;}
        break;
      }
      case 0x0220: {
        const [x,y]=pair().map((n,i)=>n*scales(state,true)[i]);
        if(!x&&!y)break;
        flush();
        const dx=Math.sign(x)*Math.round(Math.abs(x)),dy=Math.sign(y)*Math.round(Math.abs(y));
        const moved=rawClipOffset(state.clip,dx,dy,x,y);
        const shared=state.clip&&stack.filter(save=>save.clip===state.clip);
        if(shared?.length){
          // On the first offset after SaveDC the recording updates the
          // shared saved region, but detaches and keeps the current clip.
          for(const save of shared)save.clip=moved;
          state.clip={...state.clip};
        }else state.clip=moved;
        break;
      }
      case 0x0415: case 0x0416: {
        flush();
        const axes=axisState(state,true);
        const [x0,y0]=rawWmfPoint(axes,...pair(4)).map(Math.round),[x1,y1]=rawWmfPoint(axes,...pair()).map(Math.round);
        state.clip=rawClipRect(state.clip,[Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)],type===0x0415);
        emptyRecord=true;
        break;
      }
      case 0x012a: case 0x012b: case 0x0228: case 0x0429: {
        const boxes=objects.get(w(0))?.region;
        if(boxes)for(const [l,t,r,b] of boxes)add([[l,t],[r,b]],false,false,true);
        break;
      }
      case 0x012e: state.align=w(0);break;
      case 0x0102: if(w(0)===1||w(0)===2)state.opaque=w(0)===2;break;
      case 0x01f0: objects.delete(w(0));break;
      case 0x0214: state.cursor=pair();break;
      case 0x0213: {const end=pair();add([state.cursor,end],true);state.cursor=end;break;}
      case 0x0418: case 0x041b: case 0x061c: {
        const off=type===0x061c?4:0;
        add([pair(off),pair(off+4)],true,type===0x041b,true);
        break;
      }
      case 0x0817: case 0x081a: case 0x0830: add([pair(8),pair(12)],true,false,true);break;
      case 0x0324: case 0x0325: case 0x0538: add(readMetafilePolygons(args,false,type).flat(),true);break;
      case 0x041f: add([pair(4)]);break;
      case 0x0b41: case 0x0f43: addTransfer(args,type);break;
      case 0x0d33:
        rawTransfer=readMetafileTransfer(args,false,type);
        if(rawTransfer.bitmap.skipped)emptyRecord=true;
        else addTransfer(args,type);
        break;
      case 0x0521: case 0x0a32: {
        const axes=axisState(state);
        const recording=state.mode===7
          ? await shapeRawWmfText(args,type,state,axisState(state,true),rawWmfPoint,strikeFor,!!textStrike)
          : null;
        rawText=await shapeRawWmfText(args,type,state,axes,rawWmfPoint,strikeFor,!!textStrike);
        const layout=recording??rawText;
        for(const [l,t,r,b] of layout.boxes)extendBounds([l,t,r-1,b-1]);
        if(!layout.boxes.length)emptyRecord=true;
        if(rawText.cursor)state.cursor=rawText.cursor;
        break;
      }
      case 0: case 0x0106: case 0x0107: case 0x0201: case 0x0209:
        break;
      default: throw unsupported(type);
    }
    if(retainRecords)mapped.push({...record,rawAxes:axisState(state),rawTransfer,rawText,rawClip:state.clip});
  }
  flush();
  if(!bounds&&emptyRecord)bounds=[-1,-1,0,0]; // Windows' empty-conversion frame.
  if(!bounds)throw malformed();
  const [left,top,right,bottom]=bounds;
  return {
    width:right-left+1,height:bottom-top+1,coordinateFrame:[left,top,right+1,bottom+1],
    rawWmf:true,records:mapped,referenceDisplay,
  };
}
