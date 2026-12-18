const navigation=new Set(['ArrowUp','ArrowDown','Home','End','PageUp','PageDown','Enter','Escape',' ']);

export class ComboNavigation{
  constructor(application,boxes,{openOnFocus=false}={}){
    this.popup=document.createElement('div');
    this.popup.id='combo-listbox';
    this.popup.className='combo-popup';
    this.popup.setAttribute('role','listbox');
    this.popup.hidden=true;
    application.append(this.popup);

    this.typeAhead=new WeakMap();
    for(const box of boxes){
      box.setAttribute('aria-expanded','false');
      box.setAttribute('aria-controls',this.popup.id);
      box.addEventListener('keydown',e=>this.key(box,e));
      box.addEventListener('pointerdown',e=>{
        if(e.button!==0||box.disabled)return;
        // The Metal list separates the hovered row from the committed value.
        const wasOpen=this.box===box;
        e.preventDefault();
        box.focus({preventScroll:true});
        if(wasOpen)this.close();
        else if(this.box!==box)this.open(box);
      });
      if(openOnFocus)box.addEventListener('focus',()=>{if(this.box!==box)this.open(box);});
      box.addEventListener('blur',()=>{if(this.box===box)this.close();});
      box.addEventListener('change',()=>{
        if(this.box===box&&!this.committing)this.highlight(box.selectedIndex);
      });
    }
    this.popup.addEventListener('pointerdown',e=>{if(e.button===0)e.preventDefault();});
    this.popup.addEventListener('pointermove',e=>{
      const row=e.target.closest('[role=option]');
      if(row&&this.box)this.highlight(Number(row.dataset.index));
    });
    this.popup.addEventListener('pointerup',e=>{
      if(e.button===0)this.choose(e);
    });
    this.popup.addEventListener('click',e=>this.choose(e));
    document.addEventListener('pointerdown',e=>{
      if(this.box&&e.target!==this.box&&!this.popup.contains(e.target))this.close();
    },true);
    window.addEventListener('blur',()=>this.close());
    window.addEventListener('resize',()=>this.close());
  }
  open(box){
    this.close();
    if(box.disabled)return;
    this.box=box;
    this.popup.replaceChildren(...Array.from(box.options,(option,index)=>{
      const row=document.createElement('div');
      row.id='combo-choice-'+index;
      row.dataset.index=index;
      row.setAttribute('role','option');
      row.textContent=option.textContent;
      return row;
    }));
    box.setAttribute('aria-expanded','true');
    this.popup.setAttribute('aria-label',box.labels?.[0]?.textContent??'');
    const rect=box.getBoundingClientRect();
    this.popup.style.left=rect.left+'px';
    this.popup.style.minWidth=rect.width+'px';
    this.popup.style.maxHeight='';
    this.popup.hidden=false;
    const height=this.popup.getBoundingClientRect().height, below=innerHeight-rect.bottom;
    const above=height>below&&rect.top>below;
    this.popup.style.maxHeight=Math.max(0,above?rect.top:below)+'px';
    this.popup.style.top=(above?rect.top-this.popup.getBoundingClientRect().height:rect.bottom)+'px';
    this.highlight(box.selectedIndex);
  }
  close(){
    if(!this.box)return;
    this.box.setAttribute('aria-expanded','false');
    this.box.removeAttribute('aria-activedescendant');
    this.popup.hidden=true;
    this.box=null;
  }
  toggle(box){
    if(this.box===box)this.close();
    else this.open(box);
  }
  highlight(index){
    this.active=index;
    Array.from(this.popup.children).forEach((row,i)=>row.setAttribute('aria-selected',String(index===i)));
    const row=this.popup.children[index];
    if(row){
      this.box.setAttribute('aria-activedescendant',row.id);
      // Scroll the list without scrolling its containing page.
      if(row.offsetTop<this.popup.scrollTop)this.popup.scrollTop=row.offsetTop;
      else if(row.offsetTop+row.offsetHeight>this.popup.scrollTop+this.popup.clientHeight)
        this.popup.scrollTop=row.offsetTop+row.offsetHeight-this.popup.clientHeight;
    }else this.box.removeAttribute('aria-activedescendant');
  }
  select(box,index){
    if(index<0||index>=box.options.length)return;
    const changed=index!==box.selectedIndex;
    box.selectedIndex=index;
    if(changed&&this.box===box)this.highlight(index);
    this.committing=true;
    try{
      if(changed)box.dispatchEvent(new Event('input',{bubbles:true}));
      // Swing sends an action event even when choosing the current item.
      box.dispatchEvent(new Event('change',{bubbles:true}));
    }finally{this.committing=false;}
  }
  choose(e){
    const row=e.target.closest('[role=option]');
    if(!row||!this.box)return;
    e.preventDefault();
    this.select(this.box,Number(row.dataset.index));
    this.close();
  }
  search(box,key){
    const now=performance.now(), state=this.typeAhead.get(box);
    let next={time:now,typed:key,prefix:key}, start=box.selectedIndex+1;
    if(state&&now-state.time<1000){
      next.typed=state.typed+key;
      if(state.prefix.length===1&&key===state.prefix)next.prefix=state.prefix;
      else{
        next.prefix=next.typed;
        start=box.selectedIndex;
      }
    }
    this.typeAhead.set(box,next);
    const count=box.options.length;
    const prefix=next.prefix.toUpperCase();
    for(let i=0;i<count;i++){
      const index=(Math.max(0,start)+i)%count;
      if(box.options[index].textContent.toUpperCase().startsWith(prefix)){
        this.select(box,index);
        return;
      }
    }
  }
  key(box,e){
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||box.disabled||document.querySelector('dialog[open]'))return;
    if(e.altKey){
      if(!e.shiftKey&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
        this.typeAhead.delete(box);
        this.toggle(box);
        e.preventDefault();
      }
      return;
    }
    const shown=this.box===box,key=e.key;
    if(navigation.has(key)&&!e.shiftKey){
      e.preventDefault();
      this.typeAhead.delete(box);
      const last=box.options.length-1;
      switch(key){
        case 'Escape':this.close();break;
        case ' ':this.toggle(box);break;
        case 'Enter':
          if(shown){
            this.select(box,this.active);
            this.close();
          }
          break;
        case 'ArrowDown':
        case 'ArrowUp':
          if(shown){
            const index=this.active+(key==='ArrowDown'?1:-1);
            if(index>=0&&index<=last){
              this.highlight(index);
              this.select(box,index);
            }
          }else if(key==='ArrowDown')this.open(box);
          break;
        case 'Home':this.select(box,0);break;
        case 'End':this.select(box,last);break;
        case 'PageUp':this.select(box,Math.max(0,box.selectedIndex-8));break;
        case 'PageDown':this.select(box,Math.min(last,box.selectedIndex+8));break;
      }
    }else if(key==='ArrowLeft'||key==='ArrowRight'||navigation.has(key)){
      e.preventDefault();
    }else if(key.length===1){
      e.preventDefault();
      this.search(box,key);
    }
  }
}
