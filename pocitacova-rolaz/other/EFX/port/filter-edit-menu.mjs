import {el} from './ui.mjs';

export function showFilterEditMenu(field,x,y,edited){
  const commands=['Undo','Cut','Copy','Paste','Delete','Select All'];
  const clipboard=navigator.clipboard;
  const popup=el('div',{class:'context-menu filter-edit-menu'});
  const list=el('div',{class:'menu-list',role:'menu','aria-label':'Edit filter cell'});
  const {value,selectionStart:start,selectionEnd:end}=field;
  const hasSelection=start!==end;
  const enabled=[
    edited&&document.queryCommandEnabled('undo'),
    hasSelection&&clipboard?.writeText,
    hasSelection&&clipboard?.writeText,
    clipboard?.readText,
    hasSelection,
    end-start<value.length,
  ];
  const buttons=commands.map((command,index)=>{
    const button=el('button',{role:'menuitem',tabindex:'-1'},command);
    button.disabled=!enabled[index];
    if(index===1||index===5)list.append(el('hr'));
    list.append(button);
    button.onclick=()=>void apply(button);
    return button;
  });
  popup.append(list);
  field.closest('.modal-shade').append(popup);
  const {width,height}=popup.getBoundingClientRect();
  popup.style.left=Math.max(0,Math.min(x,innerWidth-width))+'px';
  popup.style.top=Math.max(0,Math.min(y,innerHeight-height))+'px';

  const listeners=new AbortController();
  const options={signal:listeners.signal};
  const actionable=buttons.filter(button=>!button.disabled);
  let highlighted=-1;

  function close(){
    listeners.abort();
    popup.remove();
  }
  async function apply(button){
    if(button.disabled)return;
    const command=button.textContent;
    const sameSelection=()=>field===document.activeElement&&field.value===value&&
      field.selectionStart===start&&field.selectionEnd===end;
    close();
    if(command==='Select All')field.select();
    else if(command==='Undo'||command==='Delete')document.execCommand(command.toLowerCase());
    else {
      try{
        if(command==='Paste'){
          const text=await clipboard.readText();
          if(text&&sameSelection())document.execCommand('insertText',false,text);
        }else{
          await clipboard.writeText(value.slice(start,end));
          if(command==='Cut'&&sameSelection())document.execCommand('delete');
        }
      }catch{
        // Clipboard permissions can change while the edit menu is open.
      }
    }
  }

  popup.addEventListener('pointerdown',event=>event.preventDefault());
  popup.addEventListener('contextmenu',event=>event.preventDefault());
  document.addEventListener('pointerdown',event=>{
    if(!popup.contains(event.target))close();
  },{...options,capture:true});
  field.addEventListener('blur',close,options);
  field.addEventListener('keydown',event=>{
    event.preventDefault();
    event.stopImmediatePropagation();
    if(event.key==='Escape'||event.key==='Tab'){close();return;}
    if(!actionable.length)return;
    if(event.key==='Enter'||event.key===' '){
      if(highlighted!==-1)void apply(actionable[highlighted]);
      return;
    }
    const step=event.key==='ArrowDown'?1:event.key==='ArrowUp'?-1:0;
    if(!step)return;
    actionable[highlighted]?.classList.remove('current');
    const length=actionable.length;
    const index=highlighted===-1&&step===-1?0:highlighted;
    highlighted=(index+step+length)%length;
    actionable[highlighted].classList.add('current');
  },{...options,capture:true});
}
