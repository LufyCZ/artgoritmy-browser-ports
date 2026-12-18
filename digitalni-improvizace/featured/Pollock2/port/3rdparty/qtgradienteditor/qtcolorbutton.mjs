// The bundled Qt color button uses QColorDialog with ShowAlphaChannel.
// Picker geometry follows Qt 4.8.1 qcolordialog.cpp, Copyright (C) 2012 Nokia Corporation.
// Qt license terms are included in ../../qt/grayraster-source/.
import {el,button,dialog,bindSpinButtons} from '../../gui/widgets.mjs';
import {name,rgba,toHsvF,fromHsvF} from '../../qt/color.mjs';
import {QCosmeticStroker} from '../../qt/qcosmeticstroker.mjs';
import {pathSpans} from '../../qt/qrasterizer.mjs';
import {clamp,qRound} from '../../core/utils.mjs';

const width=220,height=200,customKey='Pollock2/customColors';
const colorMime='application/x-pollock2-color';
const planeInset=1;
const valueInset=4,valueFrameWidth=15,valueWidth=20,valueHeight=height+2*valueInset;
const standard=Array.from({length:48},(_,i)=>[Math.trunc(i/3)%4*85,Math.trunc(i/12)*85,[0,127,255][i%3]]);
const hex=rgb=>name(rgb.map(v=>v*257));
const integerHsv=rgb=>{
  const [h,s,v]=toHsvF([...rgb.slice(0,3).map(n=>n*257),65535]);
  return [Math.max(0,Math.trunc(qRound(h*36000)/100)),qRound(s*65535)>>>8,qRound(v*65535)>>>8];
};
const hsvRgb=(h,s,v)=>fromHsvF(h/360,s/255,v/255).slice(0,3).map(n=>n>>>8);
const hueAt=x=>360-Math.trunc(x*360/(width-1));
const satAt=y=>255-Math.trunc(y*255/(height-1));
let spectrum;
function pickerCanvas(width,height,label){
  return el('canvas',{width,height,'aria-label':label});
}
function pointerPicker(canvas,apply){
  const at=e=>{
    const rect=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-rect.left)*canvas.width/rect.width);
    const y=Math.floor((e.clientY-rect.top)*canvas.height/rect.height);
    apply(x,y);
  };
  canvas.onpointerdown=e=>{
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    at(e);
  };
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))at(e);};
  canvas.oncontextmenu=e=>e.preventDefault();
}

function shadeFrame(context,x,y,w,h){
  context.fillStyle='#a0a0a0';
  context.fillRect(x,y,w-1,1);
  context.fillRect(x,y+1,1,h-2);
  context.fillStyle='#fff';
  context.fillRect(x+w-1,y,1,h);
  context.fillRect(x,y+h-1,w-1,1);
}

function paintValue(context,h,s,v){
  context.fillStyle='#f0f0f0';
  context.fillRect(0,0,valueWidth,valueHeight);
  shadeFrame(context,0,valueInset-1,valueFrameWidth,height+2);
  for(let y=0;y<height;y++){
    context.fillStyle=hex(hsvRgb(h,s,satAt(y)));
    context.fillRect(1,valueInset+y,valueFrameWidth-2,1);
  }
  const y=valueInset+Math.trunc((255-v)*(height-1)/255);
  const points=[{x:valueFrameWidth,y},{x:valueWidth,y:y+5},{x:valueWidth,y:y-5}];
  const segments=points.map((point,i)=>[point,points[(i+1)%points.length]]);
  context.fillStyle='#000';
  for(const [row,spans] of pathSpans([segments],valueWidth,valueHeight)){
    for(const [left,right] of spans)context.fillRect(left,row,right-left,1);
  }
  const pen=new QCosmeticStroker(valueWidth,valueHeight,(x,y)=>context.fillRect(x,y,1,1));
  pen.stroke(points[2].x,points[2].y,points[0].x,points[0].y,0,true);
  for(const [a,b] of segments)pen.stroke(a.x,a.y,b.x,b.y,0);
}
function loadCustom(){
  try {
    const saved=JSON.parse(localStorage.getItem(customKey)||'[]');
    return Array.from({length:16},(_,i)=>{
      const s=saved?.[i];
      return /^#[0-9a-f]{6}$/i.test(s)?[1,3,5].map(offset=>parseInt(s.slice(offset,offset+2),16)):[255,255,255];
    });
  } catch {
    return Array.from({length:16},()=>[255,255,255]);
  }
}
function dragColor(element,getColor){
  element.draggable=true;
  element.ondragstart=e=>{
    e.dataTransfer.effectAllowed='copy';
    e.dataTransfer.setData(colorMime,hex(getColor()));
  };
}
function acceptColorDrop(element,accept){
  element.ondragover=e=>{
    if(!e.dataTransfer.types.includes(colorMime))return;
    e.preventDefault();
    e.dataTransfer.dropEffect='copy';
  };
  element.ondrop=e=>{
    const color=e.dataTransfer.getData(colorMime);
    if(!/^#[0-9a-f]{6}$/i.test(color))return;
    e.preventDefault();
    accept([1,3,5].map(offset=>parseInt(color.slice(offset,offset+2),16)));
  };
}
function wells(rows,title,colors,select,drop){
  const element=el('div',{class:'color-wells',role:'group','aria-label':title});
  const buttons=[];
  const setCursor=i=>{for(const [j,b] of buttons.entries())b.tabIndex=j===i?0:-1;};
  const paint=i=>{
    const color=hex(colors[i]),b=buttons[i];
    b.style.setProperty('--swatch',color);
    b.title=color;
    b.setAttribute('aria-label',color);
  };
  for(let row=0;row<rows;row++)for(let col=0;col<8;col++){
    const i=row+rows*col;
    const b=button('',()=>select(i));
    buttons[i]=b;
    element.append(b);
    paint(i);
    dragColor(b,()=>colors[i]);
    if(drop)acceptColorDrop(b,rgb=>{
      drop(i,rgb);
      paint(i);
    });
    b.onfocus=()=>setCursor(i);
    b.onkeydown=e=>{
      const delta={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
      if(!delta)return;
      e.preventDefault();
      buttons[clamp(row+delta[0],0,rows-1)+rows*clamp(col+delta[1],0,7)].focus();
    };
  }
  setCursor(0);
  return {element,buttons,paint};
}

function colorField(label,max,change,tr){
  let value=0,draft='0',selection;
  const input=el('input',{type:'text',role:'spinbutton',value:draft,inputMode:'numeric',
    'aria-label':label,'aria-valuemin':'0','aria-valuemax':String(max)});
  const up=el('button',{type:'button',title:tr('Increase')+' '+label});
  const down=el('button',{type:'button',title:tr('Decrease')+' '+label});
  const arrows=el('span',{class:'gradient-position-arrows'},up,down);
  const element=el('span',{class:'color-spin'},input,arrows);
  const set=(next,keepDraft=false)=>{
    value=next;
    if(!keepDraft)input.value=draft=String(value);
    input.setAttribute('aria-valuenow',String(value));
    up.disabled=value===max;
    down.disabled=value===0;
  };
  function step(amount){
    input.focus();
    const next=clamp(value+amount,0,max);
    const moved=next!==value;
    set(next);
    input.select();
    if(moved)change(next);
  }
  bindSpinButtons(arrows,step);
  element.addEventListener('wheel',e=>{
    if(!e.deltaY)return;
    e.preventDefault();
    step(-Math.sign(e.deltaY)*(e.ctrlKey?10:1));
  },{passive:false});
  input.onfocus=()=>input.select();
  input.onblur=()=>set(value);
  input.onbeforeinput=()=>{selection=[input.selectionStart,input.selectionEnd];};
  input.oninput=()=>{
    const text=input.value.trim(),next=Number(text);
    if(!/^\+?\d*$/.test(text)||next>max){
      input.value=draft;
      if(selection)input.setSelectionRange(...selection);
      return;
    }
    draft=input.value;
    // An empty field or a lone plus is an intermediate edit. Qt continues
    // to show the last valid preview and restores the number on blur.
    if(!/\d/.test(text)||next===value)return;
    set(next,true);
    change(next);
  };
  input.onkeydown=e=>{
    const steps={ArrowUp:1,ArrowDown:-1,PageUp:10,PageDown:-10}[e.key];
    if(steps===undefined)return;
    e.preventDefault();
    step(steps);
  };
  set(value);
  return {element,set};
}

export async function colorDialog(initial,tr=s=>s,state={}){
  const rgb=initial?rgba(initial).slice(0,3):(state.rgb??[255,255,255]);
  let color=rgb.slice(),alpha=initial?rgba(initial)[3]:(state.alpha??255),hsv=integerHsv(color);
  const fields=[],preview=el('div',{class:'color-preview',role:'img','aria-label':tr('Current color preview')});
  const plane=pickerCanvas(width+2*planeInset,height+2*planeInset,tr('Hue and saturation'));
  const value=pickerCanvas(valueWidth,valueHeight,tr('Value'));
  const planeCtx=plane.getContext('2d'),valueCtx=value.getContext('2d');
  if(!spectrum){
    spectrum=planeCtx.createImageData(width,height);
    const data=spectrum.data;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=(y*width+x)*4;
      data.set(hsvRgb(hueAt(x),satAt(y),200),i);
      data[i+3]=255;
    }
  }
  const refresh=(editing=-1)=>{
    [...hsv,...color,alpha].forEach((v,i)=>{if(i!==editing)fields[i].set(v);});
    preview.style.background=hex(color);
    shadeFrame(planeCtx,0,0,plane.width,plane.height);
    planeCtx.putImageData(spectrum,planeInset,planeInset);
    const [h,s,v]=hsv,x=planeInset+Math.trunc((360-h)*(width-1)/360);
    const y=planeInset+Math.trunc((255-s)*(height-1)/255);
    planeCtx.fillStyle='black';
    planeCtx.fillRect(x-9,y,20,2);
    planeCtx.fillRect(x,y-9,2,20);
    paintValue(valueCtx,h,s,v);
  };
  const setRgb=rgb=>{color=rgb.slice();hsv=integerHsv(color);refresh();};
  // The Qt preview transports RGB. The destination's alpha field is independent.
  dragColor(preview,()=>color);
  acceptColorDrop(preview,setRgb);
  const syncHsv=(editing=-1)=>{color=hsvRgb(...hsv);refresh(editing);};
  pointerPicker(plane,(x,y)=>{
    hsv[0]=clamp(hueAt(x-planeInset),0,359);
    hsv[1]=clamp(satAt(y-planeInset),0,255);
    syncHsv();
  });
  pointerPicker(value,(_,y)=>{hsv[2]=clamp(satAt(y-valueInset),0,255);syncHsv();});
  const form=el('div',{class:'color-fields'});
  const labels=['Hue:','Sat:','Val:','Red:','Green:','Blue:','Alpha channel:'];
  labels.forEach((label,i)=>{
    const text=tr(label);
    const field=colorField(text,i===0?359:255,v=>{
      if(i<3){hsv[i]=v;syncHsv(i);}
      else{
        if(i<6)color[i-3]=v;
        else alpha=v;
        hsv=integerHsv(color);
        refresh(i);
      }
    },tr);
    fields.push(field);
    form.append(el('label',{},text,field.element));
  });
  const custom=loadCustom();
  const saveCustom=(i,rgb)=>{
    custom[i]=rgb.slice();
    localStorage.setItem(customKey,JSON.stringify(custom.map(hex)));
  };
  const base=wells(6,tr('Basic colors'),standard,i=>setRgb(standard[i]));
  const saved=wells(2,tr('Custom colors'),custom,i=>{state.next=i;setRgb(custom[i]);},saveCustom);
  const add=button(tr('Add to Custom Colors'),()=>{
    const i=state.next??0;
    saveCustom(i,color);
    saved.paint(i);
    state.next=(i+1)%16;
  });
  const left=el('div',{class:'color-palettes'},el('div',{text:tr('Basic colors')}),base.element,
    el('div',{class:'color-custom-label',text:tr('Custom colors')}),saved.element,add);
  const right=el('div',{},el('div',{class:'color-pickers'},plane,value),el('div',{class:'color-adjustments'},preview,form));
  const ok=tr('OK'),d=dialog(tr('Select Color'),el('div',{class:'color-dialog'},left,right),[ok,tr('Cancel')]);
  const basicIndex=standard.findIndex(c=>hex(c)===hex(color));
  // Qt checks row-first visually and prefers a basic match over custom colors.
  const customIndex=[0,2,4,6,8,10,12,14,1,3,5,7,9,11,13,15].find(i=>hex(custom[i])===hex(color));
  if(basicIndex!==-1)base.buttons[basicIndex].focus();
  else if(customIndex!==undefined){state.next=customIndex;saved.buttons[customIndex].focus();}
  else d.footer.firstElementChild.focus();
  d.element.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&(e.target.matches('input')||e.target.closest('.color-wells'))){
      e.preventDefault();
      if(e.target.matches('input'))e.target.blur();
      d.finish(ok);
    }
  });
  refresh();
  const result=await d.promise;
  state.rgb=color;
  state.alpha=alpha;
  return result===ok?[...color,alpha].map(v=>v*257):null;
}
