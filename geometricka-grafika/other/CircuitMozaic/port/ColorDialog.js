import {chooseWin32Color} from '../../../../_runtime/win32-color-dialog.mjs';

function present(title, body, buttons) {
  const dialog=document.querySelector('#ColorDialogTemplate').content.firstElementChild.cloneNode(true);
  dialog.querySelector('#colorTitle').textContent=title;
  dialog.querySelector('.titlebar').after(body);
  return new Promise(resolve=>{
    dialog.finish=value=>{dialog.close();dialog.remove();resolve(value);};
    for (const {text,value} of buttons) {
      const button=document.createElement('button');
      button.type='button';
      button.textContent=text;
      button.onclick=()=>dialog.finish(value);
      dialog.querySelector('footer').append(button);
    }
    dialog.querySelector('.close').onclick=()=>dialog.finish(false);
    dialog.oncancel=event=>{event.preventDefault();dialog.finish(false);};
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('footer button').focus();
  });
}

// Both original swatches open the same Delphi TColorDialog component.
export function circuitColorPicker() {
  let initial='#000000';
  let customColors=Array(16).fill(null);
  return async ()=>{
    const draft=customColors.slice();
    const color=await chooseWin32Color(present,{initial,customColors:draft});
    if(color!==null){
      initial=color;
      customColors=draft;
    }
    return color;
  };
}
