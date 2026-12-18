import {showFilterEditMenu} from './filter-edit-menu.mjs';

// The VCL TStringGrid alternates between a selected cell and its in-place editor.
export function createFilterGrid(element,{leave,cancel},selection=[0,0]){
  let size,inputs=[],col=selection[0],row=selection[1],editing=false,edited=false;
  const current=()=>inputs[row*size+col];
  function showSelection(){
    const input=current();
    if(!input)return;
    input.dataset.editing=String(editing);
    if(!editing){
      edited=false;
      if(document.activeElement===input)input.select();
    }
  }
  function select(x,y){
    if(current()){
      current().tabIndex=-1;
      delete current().dataset.editing;
    }
    col=Math.max(0,Math.min(size-1,x));
    row=Math.max(0,Math.min(size-1,y));
    editing=false;
    current().tabIndex=0;
    showSelection();
  }
  function focus(){
    current().focus();
    showSelection();
  }
  function key(event,input){
    if(event.isComposing||event.altKey||event.metaKey)return;
    const {key,shiftKey,ctrlKey}=event;
    const consume=()=>{event.preventDefault();event.stopPropagation();};
    if(key==='ContextMenu'||key==='F10'&&shiftKey){
      consume();
      if(editing){
        const bounds=input.getBoundingClientRect();
        showFilterEditMenu(input,bounds.left,bounds.top+16,edited);
      }
      return;
    }
    if(key==='Tab'){
      consume();editing=false;showSelection();leave(shiftKey);return;
    }
    if(!ctrlKey&&key==='Escape'){
      consume();if(!editing)cancel();return;
    }
    if(!ctrlKey&&key==='Enter'){
      consume();editing=false;showSelection();return;
    }
    if(!ctrlKey&&key==='F2'){
      consume();editing=true;input.setSelectionRange(input.value.length,input.value.length);showSelection();return;
    }
    if(ctrlKey&&key.toLowerCase()==='a'){
      // The Win32 edit control does not select all on Ctrl+A.
      consume();return;
    }
    if(!editing&&(key==='Delete'||key==='Backspace')){
      consume();return;
    }
    if(ctrlKey&&(key==='ArrowUp'||key==='ArrowDown')){
      consume();return;
    }
    let x=col,y=row;
    if(key==='PageUp')y=0;
    else if(key==='PageDown')y=size-1;
    else if(key==='ArrowUp')y--;
    else if(key==='ArrowDown')y++;
    else if(!editing&&key==='ArrowLeft')x=ctrlKey?0:x-1;
    else if(!editing&&key==='ArrowRight')x=ctrlKey?size-1:x+1;
    else if(!editing&&key==='Home'){x=0;if(ctrlKey)y=0;}
    else if(!editing&&key==='End'){x=size-1;if(ctrlKey)y=size-1;}
    else return;
    consume();select(x,y);focus();
  }
  return {
    reset(dimension,cells,keepFocus=false){
      const x=col,y=row;
      const hadFocus=keepFocus&&document.activeElement===current();
      const wasEditing=editing;
      size=dimension;inputs=[];element.replaceChildren();
      element.style.gridTemplateColumns=`repeat(${size},1fr)`;
      element.style.gridTemplateRows=`repeat(${size},1fr)`;
      for(let i=0;i<size*size;i++){
        const c=i%size,r=Math.floor(i/size),input=document.createElement('textarea');
        input.rows=1;input.wrap='off';input.tabIndex=-1;
        input.setAttribute('aria-label',`H${c}-${r}`);
        input.value=cells?.[i]??'0';
        input.addEventListener('focus',()=>{if(current()!==input)select(c,r);else showSelection();});
        input.addEventListener('pointerdown',event=>{
          if(event.button===2){event.preventDefault();return;}
          if(event.button!==0||current()===input&&editing)return;
          // With range selection disabled VCL keeps the pressed cell,
          // even if the pointer is released over another cell.
          event.preventDefault();
          input.focus();
          input.setPointerCapture(event.pointerId);
          showSelection();
        });
        input.addEventListener('contextmenu',event=>{
          event.preventDefault();
          if(current()===input&&editing)showFilterEditMenu(input,event.clientX,event.clientY,edited);
        });
        input.addEventListener('click',showSelection);
        input.addEventListener('dblclick',event=>{
          if(current()!==input||editing)return;
          event.preventDefault();
          editing=true;
          input.select();
          showSelection();
        });
        input.addEventListener('input',()=>{editing=true;edited=true;showSelection();});
        input.addEventListener('beforeinput',event=>{
          // Return commits a cell. Line breaks can still arrive from the clipboard.
          if(event.inputType==='insertLineBreak'||event.inputType==='insertParagraph')event.preventDefault();
        });
        input.addEventListener('blur',()=>{editing=false;showSelection();});
        for(const action of ['copy','cut','paste']){
          input.addEventListener(action,event=>{if(!editing)event.preventDefault();});
        }
        input.addEventListener('keydown',e=>key(e,input));
        inputs.push(input);element.append(input);
      }
      select(x,y);
      if(hadFocus){
        editing=wasEditing;
        focus();
        // A tab switch initializes fresh cells. The VCL in-place editor
        // stays open with the new literal selected rather than the old caret.
        if(editing)current().select();
      }
    },
    values:()=>inputs.map(input=>input.value),
    position:()=>[col,row],
    focus,
  };
}
