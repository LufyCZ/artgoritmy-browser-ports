import { models, colorToModel, shownValue, modelRGBA, planeAxes } from './swing-color.mjs';
import { swingTrack } from './swing-track.mjs';
import { spinDocument, swingNumberArrows } from './swing-chooser-field.mjs';
const f=Math.fround;
const sameColor=(a,b)=>a?.every((v,i)=>v===b[i]);

export function bindSwingSwatches(grid,columns,select) {
  const cells=[...grid.children];
  let cursor=0;
  const move=index=>{
    cells[cursor].tabIndex=-1;
    cursor=index;
    cells[cursor].tabIndex=0;
  };
  cells.forEach((cell,index)=>{
    cell.tabIndex=index===0?0:-1;
    cell.onfocus=()=>move(index);
    cell.onclick=()=>{move(index);select(index);};
  });
  grid.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    const column=cursor%columns;
    let next=cursor;
    switch(e.key){
      case 'ArrowLeft':if(column>0)next--;break;
      case 'ArrowRight':if(column+1<columns)next++;break;
      case 'ArrowUp':next-=columns;break;
      case 'ArrowDown':next+=columns;break;
      case 'Home':next=0;break;
      case 'End':next=cells.length-1;break;
      case ' ':e.preventDefault();select(cursor);return;
      default:return;
    }
    e.preventDefault();
    if(next>=0&&next<cells.length)cells[next].focus();
  };
}

export function chooserFields(panel) {
  const inputs=['radio','range','text'].flatMap(type=>[...panel.querySelectorAll('input[type='+type+']')]);
  return inputs.length?inputs:[...panel.querySelectorAll('button[tabindex="0"]')];
}

export function swingChooserFocus(event,{tabs,index,panel,buttons,selectTab}) {
  const {key,target,ctrlKey,shiftKey}=event;
  const onTab=target===tabs[index],inPanel=panel.contains(target);
  const pageKey=ctrlKey&&(key==='PageUp'||key==='PageDown');
  const tabArrow=onTab&&!ctrlKey&&(key==='ArrowLeft'||key==='ArrowRight');
  if(!shiftKey&&(tabArrow||(pageKey&&(onTab||inPanel)))){
    event.preventDefault();
    const step=key==='PageUp'||key==='ArrowLeft'?-1:1;
    selectTab((index+step+tabs.length)%tabs.length,inPanel);
  }else if(key==='Tab'){
    event.preventDefault();
    const fields=chooserFields(panel),order=[tabs[index],...fields,...buttons];
    const current=order.indexOf(target),step=shiftKey?-1:1;
    // Swing orders the axes, sliders and text editors in columns.
    // A grouped axis transfers focus relative to the first axis.
    const next=target.type==='radio'?(shiftKey?order[0]:fields[1])
      :order[(current+step+order.length)%order.length];
    next.focus();
  }
}

// Each caller keeps a Map for its dialog session so a tab round trip
// does not quantize the spinner floats or reset the selected plane axis.
export function mountModelEditor(channels,{
  tab,color,panels,onColor,onAccept,numberId,sliderId,hexId,thumbWidth,
  planeClass='color-plane',stripClass='color-strip',
}) {
  const {max,labels}=models[tab];
  let panel=panels.get(tab);
  if(!panel){panel={primary:0};panels.set(tab,panel);}
  if(!sameColor(panel.color,color)){
    panel.color=color;
    panel.values=colorToModel(tab,color);
    panel.integers=panel.values.map((value,i)=>shownValue(tab,i,value));
  }
  // Swing keeps exact typed/slider integers alongside their normalized floats.
  // Converting both ways after every edit can turn a committed 53 into 52.
  const {values,integers}=panel;
  const fromDiagram=(i,value)=>{
    values[i]=value;integers[i]=shownValue(tab,i,value);
  };
  const plane=document.createElement('canvas'),strip=document.createElement('canvas');
  plane.width=plane.height=strip.height=182;strip.width=18;
  plane.className=planeClass;strip.className=stripClass;
  plane.setAttribute('aria-label','Color plane');strip.setAttribute('aria-label','Color channel');
  const edits=document.createElement('div'),fields=[];
  edits.className='color-edits';
  channels.append(plane,strip,edits);
  const paint=(canvas,side)=>{
    const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(canvas.width,canvas.height);
    const z=panel.primary,[x,y]=planeAxes(z),args=values.slice();
    const last=canvas.height-1;
    const mx=Math.trunc(f(values[x]*last)),my=Math.trunc(f(f(1-values[y])*last));
    const mz=Math.trunc(f(f(1-values[z])*last));
    if(side){
      const {defaults}=models[tab];
      for(const i of [x,y])args[i]=defaults[i]??values[i];
    }
    // Swing accumulates a float step for each painted column and row.
    // Pointer input still divides the integer coordinate by the span.
    const dx=f(1/(canvas.width-1)),dy=f(1/last);
    for(let j=0,k=0,v=0;j<canvas.height;j++,v=f(v+dy)){
      args[side?z:y]=f(1-v);
      let rgb=side?modelRGBA(tab,args):null;
      for(let i=0,u=0;i<canvas.width;i++,u=f(u+dx)){
        if(!side){args[x]=u;rgb=modelRGBA(tab,args);}
        const horizontal=j===my&&Math.abs(i-mx)<=8;
        const vertical=i===mx&&Math.abs(j-my)<=8;
        // The two independently XOR-painted lines cancel at their crossing.
        const cursor=side?j===mz:horizontal!==vertical;
        for(let c=0;c<3;c++)pixels.data[k++]=cursor?255-rgb[c]:rgb[c];
        pixels.data[k++]=255;
      }
    }
    ctx.putImageData(pixels,0,0);
  };
  const draw = () => { paint(plane, false); paint(strip, true); };
  let hex;
  const hexColor = () => color.slice(0, 3).map(c => c.toString(16).padStart(2, '0')).join('').toUpperCase();
  const refresh = () => {
    fields.forEach(([slider, number], i) => {
      slider.value = number.value = integers[i];
      number.setAttribute('aria-valuenow',integers[i]);
    });
    if (hex) hex.value = hexColor();
    draw();
  };
  const changeColor = () => { color=modelRGBA(tab,values);panel.color=color;onColor(color);refresh(); };
  labels.forEach((label, i) => {
    const row = document.createElement('div'), caption = document.createElement('label');
    row.className = 'channel';
    if (i < 3) {
      const radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'picker-axis'; radio.checked = i === panel.primary;
      radio.setAttribute('aria-label',label+' axis');
      radio.onchange = () => { panel.primary=i; draw(); }; caption.append(radio);
    }
    caption.append(label);
    const slider = document.createElement('input'), number = document.createElement('input');
    slider.type = 'range'; number.type = 'text';
    number.inputMode='numeric';
    number.setAttribute('role','spinbutton');
    number.setAttribute('aria-valuemin','0');
    number.setAttribute('aria-valuemax',max[i]);
    if(numberId)number.id=numberId(label,i);
    if(sliderId)slider.id=sliderId(label,i);
    slider.min='0';slider.max=max[i];slider.step='1';
    slider.setAttribute('aria-label',label);
    number.setAttribute('aria-label',label);
    const displayValue=()=>integers[i];
    const clamp=n=>Math.max(0,Math.min(max[i],n));
    const setValue=n=>{
      if(n!==displayValue()){integers[i]=n;values[i]=f(n/max[i]);changeColor();}
      else number.value=displayValue();
    };
    slider.oninput=()=>setValue(slider.valueAsNumber);
    slider.onkeydown=e=>{
      if(e.altKey||e.metaKey||e.shiftKey||!['PageUp','PageDown'].includes(e.key))return;
      // Swing gives the focused slider precedence over the model shortcut.
      const block=Math.max(1,Math.trunc(max[i]/10));
      e.preventDefault();
      setValue(clamp(displayValue()+(e.key==='PageUp'?block:-block)));
    };
    swingTrack(slider,{thumbWidth});
    let draft=false;
    const parse=spinDocument(number,{length:3,radix:10,onInput:()=>{draft=true;}});
    const commit=()=>{
      const n=parse();
      if(n===undefined)return false;
      draft=false;setValue(clamp(n));
      return true;
    };
    const step=delta=>{
      const n=draft?parse():displayValue();
      if(n===undefined)return;
      draft=false;setValue(clamp(clamp(n)+delta));
    };
    number.onchange=()=>{if(draft)commit();};
    number.onblur=()=>{
      if(draft&&!commit()){draft=false;number.value=displayValue();}
    };
    number.onkeydown=e=>{
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      if(e.key==='Enter'){
        e.preventDefault();
        // Swing's formatted editor consumes a draft Enter, even if invalid.
        // On a clean field the same key activates the chooser's default OK.
        if(draft)commit();else onAccept();
      }else if(e.key==='Escape'&&draft){
        e.preventDefault();
        draft=false;number.value=displayValue();
      }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();
        step(e.key==='ArrowUp'?1:-1);
      }
    };
    fields.push([slider, number]); row.append(caption,slider,swingNumberArrows(number,label,step)); edits.append(row);
  });
  if (tab === 'RGB') {
    const code = document.createElement('label'); code.className = 'color-code';
    hex = document.createElement('input'); hex.type = 'text';
    if(hexId)hex.id=hexId;
    let draft=false;
    const parse=spinDocument(hex,{length:6,radix:16,onInput:()=>{draft=true;}});
    const commit=()=>{
      const rgb=parse();
      if(rgb===undefined)return false;
      for(let i=0;i<3;i++)fromDiagram(i,f(((rgb>>>(16-8*i))&255)/255));
      draft=false;changeColor();
      return true;
    };
    hex.onblur=()=>{if(draft&&!commit()){draft=false;hex.value=hexColor();}};
    hex.onkeydown=e=>{
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      if(e.key==='Enter'){
        e.preventDefault();
        if(draft)commit();else onAccept();
      }else if(e.key==='Escape'&&draft){
        e.preventDefault();
        draft=false;hex.value=hexColor();
      }
    };
    code.append('Color Code', hex); edits.append(code);
  }
  const pointer = (canvas, side) => {
    const updateFromPointer = event => {
      const box = canvas.getBoundingClientRect();
      const xscale=canvas.width/canvas.clientWidth,yscale=canvas.height/canvas.clientHeight;
      const norm=(n,span)=>f(Math.max(0,Math.min(1,Math.floor(n)/(span-1))));
      const y=f(1-norm((event.clientY-box.top-canvas.clientTop)*yscale,canvas.height));
      if(side)fromDiagram(panel.primary,y);
      else{
        const [i,j]=planeAxes(panel.primary);
        fromDiagram(i,norm((event.clientX-box.left-canvas.clientLeft)*xscale,canvas.width));
        fromDiagram(j,y);
      }
      changeColor();
    };
    canvas.onpointerdown = event => {
      if(event.button!==0)return;
      // Native diagram presses transfer focus first. Commit the formatted
      // editor before refreshing the channel controls with the pointer color.
      const editor=canvas.ownerDocument.activeElement;
      if(editor?.matches('input')&&channels.contains(editor))editor.blur();
      canvas.setPointerCapture(event.pointerId);
      updateFromPointer(event);
    };
    canvas.onpointermove = event => { if (canvas.hasPointerCapture(event.pointerId)) updateFromPointer(event); };
  };
  pointer(plane, false); pointer(strip, true); refresh();
}
