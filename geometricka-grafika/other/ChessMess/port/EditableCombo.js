export function bindEditableCombo(control,selectIndex) {
  const {el,input}=control;
  const arrow=document.createElement('button');
  arrow.type='button';arrow.className='combo-arrow';arrow.tabIndex=-1;
  arrow.setAttribute('aria-label','Zobrazit znaky');
  const list=document.createElement('div');
  list.id=el.id+'_items';list.className='combo-choices';list.tabIndex=-1;list.hidden=true;
  list.setAttribute('role','listbox');
  input.setAttribute('role','combobox');
  input.setAttribute('aria-controls',list.id);
  input.setAttribute('aria-expanded','false');
  input.setAttribute('aria-autocomplete','none');
  el.append(input,arrow,list);

  let selectOnClick=false,wheelIndex=null,wheelDelta=0;
  const clampIndex=index=>Math.max(0,Math.min(list.children.length-1,index));
  function pageRows() {
    return Math.max(1,Math.floor(list.clientHeight/list.firstElementChild.offsetHeight));
  }
  function highlight() {
    const option=list.children[control.ItemIndex];
    for(const child of list.children)child.setAttribute('aria-selected',String(child===option));
    if(list.hidden||!option){input.removeAttribute('aria-activedescendant');return;}
    input.setAttribute('aria-activedescendant',option.id);
    if(option.offsetTop<list.scrollTop)list.scrollTop=option.offsetTop;
    else if(option.offsetTop+option.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=option.offsetTop+option.offsetHeight-list.clientHeight;
  }
  function setOpen(open) {
    wheelIndex=null;wheelDelta=0;
    list.hidden=!open;
    input.setAttribute('aria-expanded',String(open));
    if(open)input.select();
    highlight();
  }
  function choose(index) {
    wheelIndex=null;
    if(index!==control.ItemIndex){
      selectIndex(index);
    }
    highlight();
    input.focus({preventScroll:true});
    input.select();
  }

  input.addEventListener('pointerdown',()=>{selectOnClick=document.activeElement!==input;});
  input.addEventListener('focus',()=>input.select());
  input.addEventListener('click',()=>{if(selectOnClick)input.select();selectOnClick=false;});
  input.addEventListener('blur',()=>input.setSelectionRange(0,0));
  el.addEventListener('focusout',event=>{if(!el.contains(event.relatedTarget))setOpen(false);});
  arrow.addEventListener('pointerdown',event=>event.preventDefault());
  arrow.addEventListener('click',()=>{
    input.focus({preventScroll:true});
    if(list.children.length)setOpen(list.hidden);
  });
  list.addEventListener('pointerdown',event=>{if(event.target.closest('[role=option]'))event.preventDefault();});
  list.addEventListener('click',event=>{
    const option=event.target.closest('[role=option]');
    if(!option)return;
    choose(Number(option.dataset.index));
    setOpen(false);
  });
  list.addEventListener('wheel',event=>{
    if(event.ctrlKey||!event.deltaY||!list.children.length)return;
    event.preventDefault();
    const units=event.deltaMode===1?40:event.deltaMode===2?120:1;
    wheelDelta+=event.deltaY*units;
    const notches=Math.trunc(wheelDelta/120);
    if(!notches)return;
    wheelDelta-=notches*120;
    // The Windows list scrolls and highlights without notifying the edit or form.
    const rows=notches*3,rowHeight=list.firstElementChild.offsetHeight;
    const top=Math.max(0,Math.min(list.children.length-pageRows(),Math.round(list.scrollTop/rowHeight)+rows));
    wheelIndex=clampIndex(control.ItemIndex+rows);
    list.scrollTop=top*rowHeight;
    highlight();
  },{passive:false});
  input.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||!list.children.length)return;
    const {key}=event;
    const vertical=key==='ArrowDown'||key==='ArrowUp';
    const paging=key==='PageDown'||key==='PageUp';
    if(key==='F4'||(event.altKey&&vertical))setOpen(list.hidden);
    else if(event.altKey)return;
    else if(vertical||(!list.hidden&&paging)){
      const direction=key==='ArrowDown'||key==='PageDown'?1:-1;
      const step=vertical?1:Math.max(1,pageRows()-1);
      choose(clampIndex(control.ItemIndex+direction*step));
    }else if(!list.hidden&&(key==='Escape'||key==='Enter'))setOpen(false);
    else return;
    event.preventDefault();
  });
  return {
    get wheelIndex(){return wheelIndex;},
    setEnabled(enabled){
      input.disabled=arrow.disabled=!enabled;
      if(!enabled)setOpen(false);
    },
    render(values){
      wheelIndex=null;
      list.replaceChildren(...values.map((text,index)=>{
        const option=document.createElement('div');
        option.id=list.id+'_'+index;option.dataset.index=index;
        option.setAttribute('role','option');option.textContent=text;
        return option;
      }));
      if(document.activeElement!==input)input.setSelectionRange(0,0);
      if(!values.length)setOpen(false);
      else highlight();
    },
    typed(){wheelIndex=null;highlight();},
  };
}
