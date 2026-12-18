import {spinValue} from './Delphi.js';
import {bindWin32Memo} from '../../../../_runtime/win32-memo.mjs';

// Reopening the pattern editor keeps the same fields and starts fresh drafts.
const dimensionEdits=new WeakMap();

function spinArrows(input) {
  if(input.parentElement.classList.contains('mainSpin')){
    return input.parentElement.querySelector('.mainSpinArrows').children;
  }
  const holder=document.createElement('span');
  holder.className='mainSpin';
  holder.style.top=input.style.top;
  input.style.removeProperty('top');
  input.before(holder);
  holder.append(input);
  const arrows=document.createElement('span');
  arrows.className='mainSpinArrows';
  for(const delta of [1,-1]){
    const arrow=document.createElement('button');
    arrow.type='button';
    arrow.tabIndex=-1;
    arrow.dataset.step=delta;
    arrow.setAttribute('aria-label',delta>0?'Zvýšit':'Snížit');
    arrows.append(arrow);
  }
  holder.append(arrows);
  return arrows.children;
}

// TSpinEdit getters accept a transient integer without clamping. The
// setter clamps it, and leaving the edit invokes the setter only if the
// current parsed value is out of bounds.
export function bindSpinEdit(input,change,beforeReplace) {
  const min=+input.min,max=+input.max;
  const clamp=value=>Math.max(min,Math.min(max,value));
  const publish=()=>{
    const value=spinValue(input);
    input.setAttribute('aria-valuenow',String(clamp(value)));
    input.setAttribute('aria-valuetext',input.value);
    change(value);
  };
  const set=value=>{
    const text=String(clamp(value));
    if(input.value!==text){
      if(edit)edit.memo.reset(text);
      else input.value=text;
      publish();
    }
  };
  const step=delta=>set(spinValue(input)+delta);

  input.setAttribute('aria-valuemin',String(min));
  input.setAttribute('aria-valuemax',String(max));
  input.setAttribute('aria-valuenow',String(clamp(spinValue(input))));
  input.setAttribute('aria-valuetext',input.value);
  const publishDeletion=()=>{
    const {value,min,selectionStart:start,selectionEnd:end}=input;
    if(start!==end)beforeReplace(spinValue({min,value:value.slice(0,start)+value.slice(end)}));
  };
  input.onbeforeinput=event=>{
    const typing=event.inputType==='insertText'&&event.data;
    if(typing&&/[^0-9+.-]/.test(event.data))event.preventDefault();
    else if(typing&&beforeReplace)publishDeletion();
  };
  let edit;
  if(beforeReplace){
    input.onpaste=event=>{
      if(event.clipboardData?.getData('text/plain'))publishDeletion();
    };
    edit=dimensionEdits.get(input);
    if(edit)edit.memo.reset(input.value);
    else {
      edit={memo:bindWin32Memo(input,{onChange:()=>edit.publish()})};
      dimensionEdits.set(input,edit);
    }
    edit.publish=publish;
  }else input.oninput=publish;
  input.onblur=()=>{
    const value=spinValue(input);
    if(value!==clamp(value))set(value);
  };
  input.onkeydown=event=>{
    const delta=event.key==='ArrowUp'?1:event.key==='ArrowDown'?-1:0;
    if(delta){event.preventDefault();step(delta);}
  };

  for(const arrow of spinArrows(input)){
    arrow.onpointercancel?.();
    const delta=+arrow.dataset.step;
    let timer,repeat;
    const release=()=>{clearTimeout(timer);clearInterval(repeat);};
    arrow.onpointerdown=event=>{
      if(event.button!==0)return;
      event.preventDefault();
      input.focus();
      arrow.setPointerCapture(event.pointerId);
      timer=setTimeout(()=>{
        step(delta);
        repeat=setInterval(()=>step(delta),100);
      },400);
    };
    arrow.onpointerup=release;
    arrow.onpointercancel=release;
    arrow.onlostpointercapture=release;
    arrow.onclick=()=>step(delta);
  }
}
