export class MenuNavigation {
  constructor(bar,fallbackFocus){
    this.bar=bar;
    this.top=Array.from(bar.children);
    this.fallbackFocus=fallbackFocus;
    this.previousFocus=null;
    this.altPending=false;
    this.mousePress=null;
    this.submenuTimer=0;

    document.addEventListener('pointerdown',e=>{
      this.altPending=false;
      if(bar.contains(e.target))this.rememberFocus();
      else this.close(false);
    },true);
    bar.addEventListener('pointerdown',e=>this.pointerDown(e));
    document.addEventListener('pointermove',e=>this.pointerMove(e));
    document.addEventListener('pointerup',e=>this.pointerUp(e));
    document.addEventListener('pointercancel',e=>{
      if(e.pointerType==='mouse')this.mousePress=null;
    });
    bar.addEventListener('click',e=>{
      // Mouse commands and summary toggles are handled on press/release.
      if(e.pointerType==='mouse'&&e.target.closest('summary, .menu-items button')){
        e.preventDefault();
        e.stopPropagation();
      }
    },true);
    document.addEventListener('focusin',e=>{
      if(!bar.contains(e.target))this.close(false);
    });
    bar.addEventListener('toggle',e=>{
      if(!e.target.open||!this.top.includes(e.target))return;
      for(const menu of this.top)if(menu!==e.target)this.collapse(menu);
    },true);

    document.addEventListener('keydown',e=>this.keyDown(e),true);
    document.addEventListener('keyup',e=>{
      if(e.key!=='Alt'||!this.altPending)return;
      this.altPending=false;
      if(!this.available(e))return;
      e.preventDefault();
      if(this.openTop()||bar.contains(document.activeElement))this.close();
      else {
        this.rememberFocus();
        this.summary(this.top[0]).focus({preventScroll:true});
      }
    },true);
    window.addEventListener('blur',()=>{this.altPending=false;this.close(false);});
  }
  available(e){
    return !this.bar.closest('[hidden]')&&!document.querySelector('dialog:modal')&&!e.target.closest?.('dialog[open]');
  }
  summary(menu){return menu.firstElementChild;}
  rows(menu){
    return Array.from(menu.lastElementChild.children).flatMap(row=>
      row.tagName==='BUTTON'?[row]:row.tagName==='DETAILS'?[this.summary(row)]:[]);
  }
  rememberFocus(){
    const focused=document.activeElement;
    if(focused&&!this.bar.contains(focused))this.previousFocus=focused;
  }
  openTop(){return this.top.find(menu=>menu.open);}
  itemAt(e){return this.bar.contains(e.target)?e.target.closest('summary, .menu-items button'):null;}
  headingAt(item){return this.top.find(menu=>this.summary(menu)===item);}
  showHeading(menu){
    clearTimeout(this.submenuTimer);
    this.submenuTimer=0;
    for(const other of this.top)if(other!==menu)this.collapse(other);
    menu.open=true;
    this.summary(menu).focus({preventScroll:true});
  }
  pointerDown(e){
    if(e.pointerType!=='mouse'||e.button!==0)return;
    const item=this.itemAt(e);
    const heading=this.headingAt(item);
    if(!item&&!this.openTop())return;
    e.preventDefault();
    if(heading&&heading===this.openTop()){
      this.close();
      return;
    }
    this.mousePress=heading?'heading':'popup';
    if(heading)this.showHeading(heading);
    else if(item?.getAttribute('aria-disabled')==='true')item.focus({preventScroll:true});
    else this.pointerMove(e);
  }
  pointerMove(e){
    const top=this.openTop();
    if(e.pointerType!=='mouse'||!top)return;
    const item=this.itemAt(e);
    const heading=this.headingAt(item);
    if(heading&&heading!==top){this.showHeading(heading);return;}
    const submenu=top.querySelector('details');
    const submenuRow=submenu&&this.summary(submenu);
    if(item===submenuRow&&submenuRow){
      submenuRow.focus({preventScroll:true});
      if(!submenu.open&&!this.submenuTimer){
        this.submenuTimer=setTimeout(()=>{
          this.submenuTimer=0;
          if(top.open&&document.activeElement===submenuRow)submenu.open=true;
        },225);
      }
      return;
    }
    clearTimeout(this.submenuTimer);
    this.submenuTimer=0;
    if(submenu?.open&&item&&!submenu.contains(item))this.collapse(submenu);
    const active=item?.tagName==='BUTTON'&&item.getAttribute('aria-disabled')!=='true'?item:this.summary(top);
    active.focus({preventScroll:true});
  }
  pointerUp(e){
    if(e.pointerType!=='mouse'||e.button!==0||!this.mousePress)return;
    const press=this.mousePress;
    this.mousePress=null;
    const item=this.itemAt(e);
    if(item?.tagName==='BUTTON'&&item.getAttribute('aria-disabled')!=='true')item.click();
    else if(press==='popup'&&!this.bar.contains(e.target))this.close();
  }
  collapse(menu){
    for(const child of menu.querySelectorAll('details'))child.open=false;
    menu.open=false;
  }
  close(restoreFocus=true){
    const wasFocused=this.bar.contains(document.activeElement);
    const previous=this.previousFocus;
    this.previousFocus=null;
    this.mousePress=null;
    clearTimeout(this.submenuTimer);
    this.submenuTimer=0;
    for(const menu of this.top)this.collapse(menu);
    if(restoreFocus&&wasFocused){
      const target=previous?.isConnected&&previous!==document.body?previous:this.fallbackFocus;
      target.focus({preventScroll:true});
    }
  }
  open(menu,last=false){
    menu.open=true;
    const rows=this.rows(menu);
    (rows.at(last?-1:0)??this.summary(menu)).focus({preventScroll:true});
  }
  keyDown(e){
    clearTimeout(this.submenuTimer);
    this.submenuTimer=0;
    if(e.key==='Alt'){
      if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&this.available(e)){
        this.altPending=true;
        e.preventDefault();
      }
      return;
    }
    this.altPending=false;
    if(e.altKey||e.ctrlKey||e.metaKey||!this.available(e))return;
    const active=document.activeElement;
    if(!this.bar.contains(active))return;
    const top=this.openTop()??this.top.find(menu=>menu.contains(active));
    if(!top)return;
    const consume=()=>{e.preventDefault();e.stopPropagation();};
    const switchTop=step=>{
      const next=this.top[(this.top.indexOf(top)+step+this.top.length)%this.top.length];
      if(top.open){this.collapse(top);this.open(next);}
      else this.summary(next).focus({preventScroll:true});
    };
    if(!top.open){
      switch(e.key){
        case 'Escape':consume();this.close();break;
        case 'ArrowLeft':case 'ArrowRight':consume();switchTop(e.key==='ArrowLeft'?-1:1);break;
        case 'ArrowUp':case 'ArrowDown':case 'Enter':case ' ':
          consume();this.rememberFocus();this.open(top,e.key==='ArrowUp');break;
      }
      return;
    }
    const submenu=Array.from(top.querySelectorAll('details')).find(menu=>menu.open);
    const level=submenu??top;
    const rows=this.rows(level),index=rows.indexOf(active);
    const nextLevel=active?.tagName==='SUMMARY'&&active.parentElement.parentElement===level.lastElementChild?active.parentElement:null;
    switch(e.key){
      case 'Escape':case 'ArrowLeft':
        consume();
        if(submenu){this.collapse(submenu);this.summary(submenu).focus({preventScroll:true});}
        else if(e.key==='Escape'){
          // Qt closes the popup first and leaves the menu bar active.
          this.collapse(top);this.summary(top).focus({preventScroll:true});
        }
        else switchTop(-1);
        break;
      case 'ArrowRight':
        consume();
        if(nextLevel)this.open(nextLevel);
        else if(!submenu)switchTop(1);
        break;
      case 'ArrowUp':case 'ArrowDown':case 'Tab':{
        consume();
        const step=e.key==='ArrowUp'||(e.key==='Tab'&&e.shiftKey)?-1:1;
        const next=index<0?(step<0?rows.length-1:0):(index+step+rows.length)%rows.length;
        rows[next]?.focus({preventScroll:true});
        break;
      }
      case 'Enter':
        consume();
        if(nextLevel)this.open(nextLevel);
        else if(index<0)rows[0]?.focus({preventScroll:true});
        else if(active.getAttribute('aria-disabled')!=='true')active.click();
        break;
      case ' ':
        consume();
        rows[0]?.focus({preventScroll:true});
        break;
    }
  }
}
