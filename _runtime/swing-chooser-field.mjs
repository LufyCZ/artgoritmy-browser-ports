import { java8Unsigned } from './java8-digits.mjs';

// The Swing chooser's ValueFormatter filters replacements atomically by
// UTF-16 length and Character.digit, then leaves the document as a draft.
export function spinDocument(input, {length,radix,onInput}) {
  input.onfocus=()=>queueMicrotask(()=>{if(input===input.ownerDocument.activeElement)input.select();});
  const validInsert=text=>input.value.length-(input.selectionEnd-input.selectionStart)+text.length<=length &&
    java8Unsigned(text,radix)!==undefined;
  input.onpaste=e=>{
    const text=e.clipboardData?.getData('text/plain');
    if(text && !validInsert(text))e.preventDefault();
  };
  input.onbeforeinput=e=>{
    if(!e.isComposing && e.data!=null && e.inputType.startsWith('insert') &&
        e.data.length && !validInsert(e.data))e.preventDefault();
  };
  input.oninput=()=>{
    if(radix===16) {
      const { selectionStart,selectionEnd,value }=input, upper=value.toUpperCase();
      if(value!==upper){input.value=upper;input.setSelectionRange(selectionStart,selectionEnd);}
    }
    onInput();
  };
  return ()=>java8Unsigned(input.value,radix);
}

export function swingNumberArrows(input, label, step) {
  const doc=input.ownerDocument;
  const control=doc.createElement('span'), arrows=doc.createElement('span');
  control.className='swing-number'; arrows.className='swing-number-arrows';
  for (const [direction, delta] of [['Increase',1],['Decrease',-1]]) {
    const button=doc.createElement('button');
    button.type='button';button.tabIndex=-1;
    button.setAttribute('aria-label',direction+' '+label);
    let delay,repeat,repeated=false,inside=true;
    const stop=()=>{clearTimeout(delay);clearInterval(repeat);};
    const contains=e=>{
      const {left,right,top,bottom}=button.getBoundingClientRect();
      return e.clientX>=left&&e.clientX<right&&e.clientY>=top&&e.clientY<bottom;
    };
    const start=()=>{
      delay=setTimeout(()=>{
        const tick=()=>{
          if(!button.getClientRects().length){stop();return;}
          repeated=true;step(delta);
        };
        repeat=setInterval(tick,60);
        tick();
      },300);
    };
    button.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();
      input.focus();
      button.setPointerCapture(e.pointerId);
      repeated=false;inside=true;start();
    };
    button.onpointermove=e=>{
      if(!button.hasPointerCapture(e.pointerId))return;
      const next=contains(e);
      if(next!==inside){inside=next;if(inside)start();else stop();}
    };
    button.onpointerup=e=>{inside=contains(e);stop();};
    button.onpointercancel=button.onlostpointercapture=stop;
    button.onclick=e=>{
      if(e.detail===0 || inside&&!repeated)step(delta);
      repeated=false;
    };
    arrows.append(button);
  }
  control.append(input,arrows);
  return control;
}
