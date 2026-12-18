import {bindMenuNavigation} from '../../../../_runtime/win32-menu.mjs';

export const forms=await fetch(new URL('./forms.json',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Unable to load form resources');return r.json();});
export const controls={};
export function makeForm(name,handlers={},modal=false){
  const spec=forms[name],prefix=name==='MainWin'?'':name+'_',refs={};
  function render(s,parent){
    const p=s.props,c=s.cls;
    if(['TColorDialog','TOpenDialog','TSaveDialog','TImageList','TMainMenu'].includes(c))return;
    let el;
    if(c==='TButton'||c==='TBitBtn')el=document.createElement('button');
    else if(c==='TEdit'||c==='TTrackBar'||c==='TRadioButton'||c==='TCheckBox')el=document.createElement('input');
    else if(c==='TComboBox')el=document.createElement(s.name==='BookmarkCombo'?'input':'select');
    else if(c==='TListBox')el=document.createElement('select');
    else if(c==='TPaintBox')el=document.createElement('canvas');
    else if(c==='TImage')el=document.createElement('img');
    else el=document.createElement('div');
    refs[s.name]=el;controls[prefix+s.name]=el;el.id=prefix+s.name;el.classList.add(c);el.style.cssText=`left:${p.Left||0}px;top:${p.Top||0}px;width:${p.Width??p.ClientWidth??0}px;height:${p.Height??p.ClientHeight??0}px;`;
    if(p.HelpContext)el.dataset.helpContext=p.HelpContext;
    if(p.Hint)el.title=p.Hint;
    if(p.Caption)el.setAttribute('aria-label',p.Caption.replaceAll('&',''));
    if(c==='TLabel'||c==='TButton'||c==='TBitBtn')el.textContent=p.Caption||'';
    if(p['Font.Style']?.includes('fsBold'))el.style.fontWeight='bold';
    if(p['Font.Height'])el.style.fontSize=Math.abs(p['Font.Height'])+'px';
    if(c==='TEdit'){el.type='text';el.value=p.Text||'';el.setAttribute('aria-label',s.name);}
    if(c==='TTrackBar'){el.type='range';el.min=p.Min??0;el.max=p.Max??10;el.value=p.Position??0;el.step='1';el.setAttribute('aria-label',s.name);}
    if(c==='TRadioButton'||c==='TCheckBox'){
      const label=document.createElement('label');label.className='choice';label.style.cssText=el.style.cssText;el.style.cssText='';el.type=c==='TRadioButton'?'radio':'checkbox';el.name=prefix+'InputType';el.checked=!!p.Checked;label.append(el,document.createTextNode(p.Caption));parent.append(label);
    }else parent.append(el);
    if(c==='TGroupBox'||c==='TRadioGroup'){const title=document.createElement('span');title.className='group-title';title.textContent=p.Caption||'';el.append(title);}
    if(c==='TComboBox'){
      if(s.name==='BookmarkCombo'){el.type='text';el.classList.add('TEdit');el.setAttribute('aria-label','Bookmark');}
      else for(const text of p['Items.Strings']||[])el.add(new Option(text));
      if(p.HelpContext)el.dataset.helpContext=p.HelpContext;
    }
    if(c==='TListBox'){el.size=10;el.multiple=!!p.MultiSelect;el.setAttribute('aria-label',s.name);}
    if(c==='TPaintBox'){el.width=p.Width||0;el.height=p.Height||0;}
    if(c==='TImage'){el.src='port/resources/ProgramIcon.jpg';el.alt='WinQUANT';}
    if(c==='TBitBtn'&&!p.Caption&&!['LColBitBtn','RColBitBtn','NaNColBitBtn'].includes(s.name)){const image=document.createElement('img');image.src='port/resources/'+s.name+'.bmp';image.alt=p.Hint||s.name;el.append(image);el.setAttribute('aria-label',p.Hint||s.name);}
    if(c==='TPageControl'){
      const bar=document.createElement('div');bar.className='tabbar';el.append(bar);
      bar.setAttribute('role','tablist');
      for(const page of s.children){const button=document.createElement('button');button.textContent=page.props.Caption;button.setAttribute('role','tab');if(page.props.HelpContext)button.dataset.helpContext=page.props.HelpContext;button.onclick=()=>selectTab(page.name);bar.append(button);render(page,el);}
      function selectTab(active){for(const [index,page] of s.children.entries()){const on=page.name===active;refs[page.name].hidden=!on;const tab=bar.children[index];tab.classList.toggle('active',on);tab.setAttribute('aria-selected',on);tab.tabIndex=on?0:-1;}handlers.TabChanged?.(active);}
      el.selectTab=selectTab;queueMicrotask(()=>selectTab(p.ActivePage));
    }else for(const child of s.children)render(child,el);
    for(const [property,event] of [['OnClick','click'],['OnChange',c==='TTrackBar'?'input':'change'],['OnExit','blur'],['OnPaint',null]])if(event&&p[property]&&handlers[p[property]])el.addEventListener(event,e=>{try{Promise.resolve(handlers[p[property]](el,p,e)).catch(showError);}catch(error){showError(error);}});
    if(p.ModalResult)el.addEventListener('click',()=>handlers.ModalResult?.(p.ModalResult));
    return el;
  }
  const shell=document.createElement(modal?'dialog':'section');shell.className='window';shell.setAttribute('aria-label',spec.props.Caption);
  if(spec.props.HelpContext)shell.dataset.helpContext=spec.props.HelpContext;
  const title=document.createElement('div');title.className='titlebar';title.textContent=spec.props.Caption;const close=document.createElement('button');close.className='close';close.textContent='×';close.setAttribute('aria-label','Close '+spec.props.Caption);close.onclick=()=>{if(handlers.Close)handlers.Close();else shell.close?.();};title.append(close);shell.append(title);
  const body=document.createElement('div');body.className='form-body';body.style.width=(spec.props.ClientWidth||419)+'px';body.style.height=(spec.props.ClientHeight||394)+'px';shell.append(body);for(const child of spec.children)render(child,body);
  document.body.append(shell);if(modal)shell.addEventListener('cancel',e=>{e.preventDefault();handlers.Close?handlers.Close():shell.close();});return {shell,body,refs};
}

export function bindMainKeyboard({shell, refs},extraStops=[]) {
  const pageSpec=forms.MainWin.children.find(control=>control.name==='PageControl');
  const page=refs.PageControl;
  const tabs=[...page.querySelectorAll('[role="tab"]')];
  const activeTab=()=>tabs.find(tab=>tab.getAttribute('aria-selected')==='true');
  function stops(node) {
    const el=refs[node.name];
    if(el?.closest('[hidden]'))return [];
    const ordered=node.children.slice().sort((a,b)=>(a.props.TabOrder??Infinity)-(b.props.TabOrder??Infinity));
    const nested=ordered.flatMap(stops);
    if(node===pageSpec)return [activeTab(),...nested].filter(Boolean);
    if(node.props.TabStop!==false&&el?.matches('button, input, select')&&!el.disabled&&
       (!el.matches('input[type="radio"]')||el.checked))return [el,...nested];
    return nested;
  }
  // The DFM orders sibling controls, independently of their stored z-order.
  queueMicrotask(()=>activeTab()?.focus({preventScroll:true}));
  shell.addEventListener('keydown',event=>{
    const {key,shiftKey,ctrlKey,altKey,metaKey,target}=event;
    if(event.defaultPrevented||altKey||metaKey||target.closest('.menubar'))return;
    const onTab=tabs.includes(target);
    const pageStep=onTab&&(key==='ArrowLeft'||key==='ArrowRight')?
      (key==='ArrowLeft'?-1:1):ctrlKey&&key==='Tab'&&page.contains(target)?(shiftKey?-1:1):0;
    if(pageStep){
      event.preventDefault();
      const index=(tabs.indexOf(activeTab())+pageStep+tabs.length)%tabs.length;
      page.selectTab(pageSpec.children[index].name);
      const first=onTab?tabs[index]:stops(pageSpec.children[index])[0]??tabs[index];
      first.focus();
    }else if(key==='Tab'&&!ctrlKey){
      event.preventDefault();
      const order=stops(forms.MainWin).concat(extraStops.filter(el=>!el.hidden&&!el.disabled)), current=order.indexOf(target);
      if(!order.length)return;
      const index=current<0?(shiftKey?order.length-1:0):(current+(shiftKey?-1:1)+order.length)%order.length;
      order[index].focus();
    }
  });
}

export function blit(canvas,bitmap,width=bitmap.width,height=bitmap.height){
  if(width===undefined||height===undefined)return;
  canvas.width=width;
  canvas.height=height;
  canvas.style.width=width+'px';
  canvas.style.height=height+'px';
  if(bitmap.data)canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bitmap.data),bitmap.width,bitmap.height),0,0);
}
export function showError(e){return message(e.message||String(e),'Error');}
export function message(text,title='WinQUANT',buttons=['OK'],{cancel=buttons.includes('Cancel')?'Cancel':buttons[0],defaultButton}={}){return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='message window';d.setAttribute('aria-label',title);const h=document.createElement('div');h.className='titlebar';h.textContent=title;const p=document.createElement('p');p.textContent=text;const row=document.createElement('div');row.className='dialog-buttons';
  const finish=v=>{d.close();d.remove();resolve(v);};for(const caption of buttons){const b=document.createElement('button');b.textContent=caption;b.autofocus=caption===defaultButton;b.onclick=()=>finish(caption);row.append(b);}d.append(h,p,row);document.body.append(d);d.addEventListener('cancel',e=>{e.preventDefault();finish(cancel);});d.showModal();
  if(defaultButton)d.addEventListener('keydown',event=>{
    const step=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
    if(!step)return;
    const index=Array.from(row.children).indexOf(document.activeElement);
    if(index<0)return;
    event.preventDefault();
    row.children[(index+step+buttons.length)%buttons.length].focus();
  });
});}
export function inputQuery(title,label,value){return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='message window';const h=document.createElement('div');h.className='titlebar';h.textContent=title;const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.value=value;i.maxLength=255;l.append(i);const row=document.createElement('div');row.className='dialog-buttons';
  function done(v){d.close();d.remove();resolve(v);}for(const text of ['OK','Cancel']){const b=document.createElement('button');b.textContent=text;b.onclick=()=>done(text==='OK'?i.value:null);row.append(b);}d.append(h,l,row);d.addEventListener('keydown',e=>{if(e.key==='Enter')done(i.value);});d.addEventListener('cancel',e=>{e.preventDefault();done(null);});document.body.append(d);d.showModal();i.select();
});}
export function chooseFile(accept='.bmk'){return new Promise(resolve=>{const i=document.createElement('input');i.type='file';if(accept)i.accept=accept;i.hidden=true;document.body.append(i);i.onchange=()=>{resolve(i.files[0]||null);i.remove();};i.oncancel=()=>{resolve(null);i.remove();};i.click();});}
export function download(bytes,name,type='application/octet-stream'){const url=URL.createObjectURL(new Blob([bytes],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function menu(form,spec,handlers) {
  const bar=document.createElement('nav');
  bar.className='menubar';
  form.shell.insertBefore(bar,form.body);
  form.shell.tabIndex=-1;
  if(spec.children.every(item=>item.children.length===0)){
    form.body.addEventListener('pointerdown', event=>{
      if(event.button===0&&!event.target.closest('button, input, select, label'))
        form.shell.focus({preventScroll:true});
    });
  }
  const mnemonic=item=>{
    const caption=item.props.Caption;
    // VCL assigns A to Save as .. because S already belongs to Save.
    return (caption.match(/&(.)/)?.[1]??(item.name==='FileSaveAsItem'?'a':caption[0])).toLowerCase();
  };
  const button=cmd=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=cmd.props.Caption.replaceAll('&','');
    b.dataset.mnemonic=mnemonic(cmd);
    b.title=cmd.props.Hint||'';
    b.onclick=()=>{
      dismiss();
      Promise.resolve().then(()=>handlers[cmd.props.OnClick]?.()).catch(showError);
    };
    return b;
  };
  for(const item of spec.children){
    if(item.children.length){
      const details=document.createElement('details');
      details.dataset.mnemonic=mnemonic(item);
      const summary=document.createElement('summary');
      summary.textContent=item.props.Caption.replaceAll('&','');
      const list=document.createElement('div');
      list.className='menu-items';
      for(const cmd of item.children){
        list.append(cmd.props.Caption==='-'?document.createElement('hr'):button(cmd));
      }
      details.append(summary,list);
      bar.append(details);
    }else{
      const b=button(item);
      bar.append(b);
      form.refs[item.name]=b;
    }
  }
  const dismiss=bindMenuNavigation(form.shell,bar);
  return bar;
}
