import {el} from './widgets.mjs';

export function bindDockMenu(root,{createToggle,closeMainMenu,activeTab,focusTarget,label}){
  const popup=el('div',{class:'menu-items dock-menu',role:'menu',tabIndex:-1,hidden:true,'aria-label':label});
  let previousFocus=null;
  const close=(restore=true)=>{
    if(popup.hidden)return;
    popup.hidden=true;
    if(restore){
      const target=previousFocus?.isConnected&&!previousFocus.closest('[hidden]')?previousFocus:focusTarget;
      target.focus({preventScroll:true});
    }
    previousFocus=null;
  };
  const items=['objectInspectorDock','renderWidgetDock','mainToolBar'].map(name=>createToggle(name,close,true));
  const [layers,render,toolbar]=items.map(({row})=>row);
  const separator=el('hr',{role:'separator'});
  let rows=[layers,render,toolbar];
  popup.append(layers,render,separator,toolbar);
  root.append(popup);

  root.addEventListener('contextmenu',event=>{
    const toolbarBackground=event.target.matches('.toolbar-area');
    if(document.querySelector('dialog:modal')||
      !toolbarBackground&&!event.target.closest('.toolbar,.panel.docked > .panel-title,.menu-bar')||
      event.target.closest('.menu-items'))return;
    event.preventDefault();
    closeMainMenu();
    previousFocus=document.activeElement===document.body?null:document.activeElement;
    rows=activeTab()==='layers'?[render,layers,toolbar]:[layers,render,toolbar];
    popup.replaceChildren(rows[0],rows[1],separator,toolbar);
    for(const {refresh} of items)refresh();
    popup.hidden=false;
    const {width,height}=popup.getBoundingClientRect();
    popup.style.left=Math.max(0,Math.min(event.clientX,window.innerWidth-width))+'px';
    popup.style.top=Math.max(0,Math.min(event.clientY,window.innerHeight-height))+'px';
    popup.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',event=>{
    if(!popup.contains(event.target))close(false);
  },true);
  document.addEventListener('focusin',event=>{
    if(!popup.contains(event.target))close(false);
  });
  window.addEventListener('blur',()=>close(false));
  popup.addEventListener('pointermove',event=>{
    if(event.pointerType==='mouse')event.target.closest('button')?.focus({preventScroll:true});
  });
  popup.addEventListener('keydown',event=>{
    const index=rows.indexOf(document.activeElement);
    switch(event.key){
      case 'Escape':close();break;
      case 'ArrowDown':case 'ArrowUp':case 'Tab':{
        const step=event.key==='ArrowUp'||(event.key==='Tab'&&event.shiftKey)?-1:1;
        const next=index<0?(step<0?rows.length-1:0):(index+step+rows.length)%rows.length;
        rows[next].focus({preventScroll:true});
        break;
      }
      case 'Enter':
        if(index<0)rows[0].focus({preventScroll:true});
        else rows[index].click();
        break;
      case ' ':rows[0].focus({preventScroll:true});break;
      default:return;
    }
    event.preventDefault();
    event.stopPropagation();
  });
}
