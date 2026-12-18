import {chooseWin32Color} from '../../../../_runtime/win32-color-dialog.mjs';

function present(title,body,buttons) {
  const dialog=document.createElement('dialog');
  dialog.className='window';
  dialog.setAttribute('aria-label',title);
  const heading=document.createElement('div');
  heading.className='titlebar';
  heading.textContent=title;
  const footer=document.createElement('footer');
  footer.className='dialog-buttons';
  dialog.append(heading,body,footer);
  return new Promise(resolve=>{
    dialog.finish=value=>{
      if(!dialog.open)return;
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    for(const {text,value} of buttons){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=text;
      button.onclick=()=>dialog.finish(value);
      footer.append(button);
    }
    dialog.addEventListener('cancel',event=>{
      event.preventDefault();
      dialog.finish(false);
    });
    document.body.append(dialog);
    dialog.showModal();
    footer.firstElementChild.focus();
  });
}

export function paletteColorPicker() {
  let customColors=Array(16).fill('#000000');
  return async initial=>{
    const draft=customColors.slice();
    const color=await chooseWin32Color(present,{initial,customColors:draft,fullOpen:true});
    if(color!==null)customColors=draft;
    return color;
  };
}
