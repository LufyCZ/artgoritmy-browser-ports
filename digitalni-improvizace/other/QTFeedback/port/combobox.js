// QComboBox emits activated even when the chosen item is already current.
// Keep the HTML select as the focusable field, with an explicit option popup
// so both mouse and keyboard commits can signal that activation.
export function bindQtComboBox(select){
  const list=document.createElement('div');
  list.hidden=true;
  list.id=select.id+'-options';
  list.className='qt-combo-options';
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label',select.getAttribute('aria-label'));
  document.body.append(list);
  select.setAttribute('aria-controls',list.id);
  select.setAttribute('aria-expanded','false');
  let active=-1,search='',searchUntil=0;
  let openingPointer;

  function close(){
    if(list.hidden)return;
    clearOpeningPointer();
    list.hidden=true;
    list.replaceChildren();
    select.setAttribute('aria-expanded','false');
    select.removeAttribute('aria-activedescendant');
    document.removeEventListener('pointerdown',outside,true);
    window.removeEventListener('resize',close);
  }
  function outside(event){
    if(event.target!==select&&!list.contains(event.target))close();
  }
  function clearOpeningPointer(){
    openingPointer=undefined;
    document.removeEventListener('pointerup',finishOpening,true);
    document.removeEventListener('pointercancel',finishOpening,true);
  }
  function finishOpening(event){
    if(event.pointerId!==openingPointer)return;
    clearOpeningPointer();
    const target=event.type==='pointerup'?document.elementFromPoint(event.clientX,event.clientY):null;
    // A regular click on the field leaves the popup open for a second click.
    if(target===select)return;
    const option=target?.closest('.qt-combo-option');
    if(list.contains(option))activate(Number(option.dataset.index));
    else if(!list.contains(target))close();
  }
  function highlight(index,scroll=true){
    if(index<0||!list.children[index])return;
    if(active>=0)list.children[active]?.classList.remove('active');
    active=index;
    const item=list.children[active];
    item.classList.add('active');
    select.setAttribute('aria-activedescendant',item.id);
    if(scroll)item.scrollIntoView({block:'nearest'});
  }
  function activate(index){
    const option=select.options[index];
    if(!option||option.disabled||select.matches(':disabled'))return;
    select.selectedIndex=index;
    close();
    select.dispatchEvent(new Event('input',{bubbles:true}));
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function open(){
    if(!list.hidden||select.matches(':disabled')||!select.options.length)return;
    search='';
    for(const [index,option]of Array.from(select.options).entries()){
      const item=document.createElement('div');
      item.id=list.id+'-'+index;
      item.className='qt-combo-option';
      item.dataset.index=index;
      item.setAttribute('role','option');
      item.setAttribute('aria-selected',String(index===select.selectedIndex));
      if(option.disabled)item.setAttribute('aria-disabled','true');
      item.textContent=option.text;
      item.addEventListener('pointerenter',()=>{if(!option.disabled)highlight(index,false);});
      item.addEventListener('click',()=>activate(index));
      list.append(item);
    }
    const rect=select.getBoundingClientRect();
    const below=window.innerHeight-rect.bottom-4,above=rect.top-4;
    const height=Math.min(270,list.children.length*19+2);
    const openAbove=below<height&&above>below;
    Object.assign(list.style,{
      left:rect.left+'px',width:rect.width+'px',
      top:openAbove?'auto':rect.bottom+'px',
      bottom:openAbove?(window.innerHeight-rect.top)+'px':'auto',
      maxHeight:Math.max(20,openAbove?above:below)+'px',
    });
    list.hidden=false;
    select.setAttribute('aria-expanded','true');
    highlight(select.selectedIndex);
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('resize',close);
  }
  function next(index,direction){
    for(let i=index+direction;i>=0&&i<select.options.length;i+=direction){
      if(!select.options[i].disabled)return i;
    }
    return index;
  }
  // Focus stays on the combobox while clicking an option.
  list.addEventListener('mousedown',event=>event.preventDefault());
  select.addEventListener('blur',close);
  select.addEventListener('pointerdown',event=>{
    if(event.button!==0||select.matches(':disabled'))return;
    event.preventDefault();
    select.focus({preventScroll:true});
    if(!list.hidden){close();return;}
    open();
    if(list.hidden)return;
    openingPointer=event.pointerId;
    document.addEventListener('pointerup',finishOpening,true);
    document.addEventListener('pointercancel',finishOpening,true);
  });
  select.addEventListener('click',event=>{
    event.preventDefault();
    // Assistive technology may send a click without a preceding pointerdown.
    if(event.detail===0)open();
  });
  select.addEventListener('keydown',event=>{
    const {key}=event;
    const expanded=!list.hidden;
    const index=expanded?active:select.selectedIndex;
    let target=index;
    if(expanded&&(key==='Escape'||key==='F4'))close();
    else if(key==='Tab'&&expanded){close();return;}
    else if(key==='ArrowDown'&&event.altKey){if(expanded)close();else open();}
    else if(key===' '){if(!expanded)open();}
    else if(key==='Enter'&&expanded)activate(active);
    else if(['ArrowDown','ArrowUp','Home','End','PageDown','PageUp'].includes(key)){
      if(event.ctrlKey&&key.startsWith('Arrow'))return;
      if(key==='Home')target=next(-1,1);
      else if(key==='End')target=next(select.options.length,-1);
      else {
        const direction=key.endsWith('Down')?1:-1;
        const steps=expanded&&key.startsWith('Page')?Math.max(1,Math.floor(list.clientHeight/19)):1;
        for(let i=0;i<steps;i++)target=next(target,direction);
      }
    }else if(key.length===1&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
      const now=performance.now();
      search=(now>searchUntil?'':search)+key.toLowerCase();
      searchUntil=now+750;
      target=Array.from(select.options).findIndex(option=>!option.disabled&&option.text.toLowerCase().startsWith(search));
      if(target<0)target=index;
    }else return;
    if(target>=0&&target!==index){
      if(expanded)highlight(target);else activate(target);
    }
    event.preventDefault();
    event.stopPropagation();
  });
}
