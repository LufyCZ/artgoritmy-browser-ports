const isMenu=node=>node?.tagName==='DETAILS';
const isPopup=node=>node?.classList.contains('items');
const popup=menu=>menu.querySelector(':scope > .items');
const header=menu=>menu.querySelector(':scope > summary');
const enabled=node=>!node.disabled&&node.getAttribute('aria-disabled')!=='true';
const rows=region=>[...region.children].filter(node=>node.matches('button, details'));

export class MenuNavigation{
  constructor(nav,{isActive=()=>true,pressToOpen=false,modalSelector='dialog[open]'}={}){
    this.nav=nav;
    this.isActive=isActive;
    this.modalSelector=modalSelector;
    this.headings=[...nav.querySelectorAll(':scope > .menu')];
    this.menus=[...nav.querySelectorAll('details')];
    this.path=[];
    document.addEventListener('keydown',e=>this.key(e));
    document.addEventListener('pointerdown',e=>{
      if(nav.contains(e.target)){
        if(!this.path.length)this.rememberFocus();
        if(pressToOpen)this.press(e);
      }else if(this.path.length)this.dismiss(false);
    });
    if(pressToOpen){
      document.addEventListener('pointerup',e=>this.release(e));
      document.addEventListener('pointercancel',e=>{
        if(e.pointerId!==this.pressedPointer)return;
        this.pressedPointer=null;
        this.dismiss();
      });
      nav.addEventListener('click',e=>{
        // A mouse release inside a button may also generate a browser click.
        // Keyboard and programmatic clicks still use their normal actions.
        if(e.pointerType!=='mouse'||!this.row(e.target))return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },true);
    }
    nav.addEventListener('click',e=>this.click(e));
    nav.addEventListener('pointermove',e=>this.hover(e));
    nav.addEventListener('pointerleave',()=>{this.stopHover();this.hovered=null;});
  }
  rememberFocus(){
    const focus=document.activeElement;
    this.returnFocus=this.nav.contains(focus)?null:focus;
  }
  stopHover(){
    clearTimeout(this.hoverTimer);
    this.hoverTimer=null;
  }
  show(path,focus=true){
    this.stopHover();
    this.path.at(-1)?.removeAttribute('data-menu-current');
    this.path=path;
    for(const menu of this.menus)menu.open=path.includes(popup(menu));
    const selected=path.at(-1);
    if(selected){
      selected.setAttribute('data-menu-current','');
      if(focus){
        const row=isPopup(selected)?selected.parentElement:selected;
        (isMenu(row)?header(row):enabled(row)?row:header(row.parentElement.parentElement)).focus({preventScroll:true});
      }
    }else{
      this.hovered=null;
      const owner=this.returnFocus;
      if(focus&&owner?.isConnected){
        const restore=()=>{if(owner.isConnected&&!this.modal())owner.focus({preventScroll:true});};
        const dialog=document.querySelector(this.modalSelector);
        if(dialog)dialog.addEventListener('close',restore,{once:true});
        else restore();
      }
      this.returnFocus=null;
    }
  }
  dismiss(focus=true){if(this.path.length)this.show([],focus);}
  modal(){return Boolean(document.querySelector(this.modalSelector));}
  relative(nodes,current,direction){
    const at=nodes.indexOf(current), length=nodes.length;
    const start=at<0&&direction<0?length:at;
    for(let i=1;i<=length;i++){
      const next=nodes[(start+i*direction+length)%length];
      if(enabled(next))return next;
    }
    return null;
  }
  vertical(direction){
    const path=this.path,last=path.at(-1);
    if(path.length===1){
      const region=popup(last);
      const leaf=this.relative(rows(region),null,1);
      this.show(leaf?[last,region,leaf]:[last,region]);
      return;
    }
    const region=isPopup(last)?last:path.at(-2);
    const leaf=this.relative(rows(region),isPopup(last)?null:last,direction);
    if(leaf)this.show([...(isPopup(last)?path:path.slice(0,-1)),leaf]);
  }
  horizontal(direction){
    const path=this.path,last=path.at(-1);
    if(direction<0){
      const inner=path.findLastIndex(isPopup);
      if(inner>1){
        this.show(path.slice(0,inner));
        return;
      }
    }else if(isMenu(last)&&last!==path[0]){
      const region=popup(last),leaf=this.relative(rows(region),null,1);
      this.show(leaf?[...path,region,leaf]:[...path,region]);
      return;
    }
    const next=this.relative(this.headings,path[0],direction);
    if(next&&next!==path[0])this.show(path.length===1?[next]:[next,popup(next)]);
  }
  activate(){
    const last=this.path.at(-1);
    if(isMenu(last))this.show([...this.path,popup(last)]);
    else if(!isPopup(last)){
      this.dismiss();
      // Some applications register only MouseListener on particular items.
      if(enabled(last)&&!last.hasAttribute('data-pointer-action'))last.click();
    }
  }
  mnemonic(key){
    const region=this.path.findLast(isPopup);
    if(!region)return false;
    const current=this.path.at(-1);
    const matches=rows(region).filter(row=>enabled(row)&&row.dataset.menuMnemonic===key);
    if(!matches.length)return false;
    if(matches.length===1){
      this.show(this.pathTo(matches[0]));
      this.activate();
    }else{
      this.show(this.pathTo(matches[(matches.indexOf(current)+1)%matches.length]));
    }
    return true;
  }
  key(e){
    if(e.defaultPrevented||e.isComposing||e.metaKey||!this.isActive()||!this.nav.isConnected||this.nav.closest('[hidden]')||this.modal())return;
    if(e.altKey){
      if(e.ctrlKey||e.shiftKey)return;
      const heading=this.headings.find(menu=>menu.dataset.menuMnemonic===e.key.toLowerCase());
      if(!heading)return;
      if(!this.path.length)this.rememberFocus();
      const region=popup(heading), first=rows(region)[0];
      // Swing selects the first physical row on a heading mnemonic, even when disabled.
      this.show(first?[heading,region,first]:[heading,region]);
      e.preventDefault();
      return;
    }
    if(this.path.length&&e.key==='Tab'&&!e.ctrlKey){
      e.preventDefault();
      return;
    }
    if(e.shiftKey)return;
    if(e.key==='F10'&&!e.ctrlKey){
      if(!this.path.length)this.rememberFocus();
      this.hovered=null;
      this.show([this.headings[0],popup(this.headings[0])]);
    }else{
      if(!this.path.length||e.ctrlKey&&e.key!=='Enter')return;
      this.hovered=null;
      switch(e.key){
        case 'Escape':{
          const parent=this.path.slice(0,isPopup(this.path.at(-1))?-1:-2);
          this.show(parent.length>1?parent:[]);
          break;
        }
        case 'ArrowDown':this.vertical(1);break;
        case 'ArrowUp':this.vertical(-1);break;
        case 'ArrowRight':this.horizontal(1);break;
        case 'ArrowLeft':this.horizontal(-1);break;
        case 'Enter':
        case ' ':this.activate();break;
        default:if(!this.mnemonic(e.key.toLowerCase()))return;
      }
    }
    e.preventDefault();
  }
  row(target){
    const summary=target.closest('summary');
    return summary?summary.parentElement:target.closest('.items > button');
  }
  pathTo(row){
    if(this.headings.includes(row))return [row];
    const region=row.parentElement, menu=region.parentElement;
    return [...this.pathTo(menu),region,row];
  }
  press(e){
    if(e.pointerType!=='mouse'||!e.isPrimary||e.button!==0||!this.isActive()||this.modal())return;
    const row=this.row(e.target);
    if(!row)return;
    this.pressedPointer=e.pointerId;
    if(isMenu(row))this.click(e);
  }
  release(e){
    if(e.pointerId!==this.pressedPointer||e.button!==0)return;
    this.pressedPointer=null;
    if(!this.path.length||this.modal())return;
    const row=this.nav.contains(e.target)?this.row(e.target):null;
    if(!row)this.dismiss();
    else if(!isMenu(row)&&enabled(row))row.click();
  }
  click(e){
    const row=this.row(e.target);
    if(!row)return;
    if(isMenu(row)){
      e.preventDefault();
      if(!enabled(row))return;
      const path=this.pathTo(row),region=popup(row);
      this.show(this.headings.includes(row)&&row.open?[]:[...path,region]);
    }else if(enabled(row)){
      this.dismiss();
    }
  }
  hover(e){
    if(!this.path.length||e.pointerType!=='mouse'||this.modal())return;
    const row=this.row(e.target);
    if(row===this.hovered)return;
    this.hovered=row;
    this.stopHover();
    if(!row||isMenu(row)&&!enabled(row))return;
    const path=this.pathTo(row);
    if(this.headings.includes(row)){
      if(row!==this.path[0])this.show([row,popup(row)],false);
    }else if(isMenu(row)){
      if(row.open)this.show([...path,popup(row)],false);
      else{
        this.show(path,false);
        // Swing's menu delay also gives the pointer time to cross a heading.
        this.hoverTimer=setTimeout(()=>this.show([...path,popup(row)],false),200);
      }
    }else this.show(path,false);
  }
}
