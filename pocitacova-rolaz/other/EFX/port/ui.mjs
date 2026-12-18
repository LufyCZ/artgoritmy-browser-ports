export const caption = text => String(text ?? '').replaceAll('&&','\0').replaceAll('&','').replaceAll('\0','&');
export const el = (tag,attrs={},text='') => {
  const n=document.createElement(tag);
  for(const [k,v]of Object.entries(attrs))if(k==='class')n.className=v;else if(k==='style')Object.assign(n.style,v);else n.setAttribute(k,v);
  if(text)n.textContent=text;return n;
};
export function draggable(window,bar){
  bar.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||window.hasAttribute('data-minimized'))return;
    const x=e.clientX,y=e.clientY,left=window.offsetLeft,top=window.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move=v=>{
      window.style.left=Math.max(0,left+v.clientX-x)+'px';window.style.top=Math.max(0,top+v.clientY-y)+'px';};
    const up=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',up);};
    bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',up);
  });
}
export function dialog(title,width,height,modal=true,onClose=()=>{}){
  const shade=el('div',{class:modal?'modal-shade':'floating active'}),box=modal?el('section',{class:'dialog',role:'dialog','aria-label':title}):shade;
  const bar=el('div',{class:'titlebar'}),label=el('span',{},title),close=el('button',{'aria-label':'Close'},'×');
  bar.append(label,close);box.append(bar);
  const body=el('div',{class:'form-body',style:{width:width+'px',height:height+'px'}});box.append(body);
  if(modal){shade.append(box);document.body.append(shade);}else{shade.style.left='30px';shade.style.top='30px';document.querySelector('#desktop').append(shade);draggable(shade,bar);}
  const result={shade,box,body,label,close(){shade.remove();onClose();}};close.onclick=result.close;return result;
}
export function message(text,title='Error',choices=['OK'],options={}){
  return new Promise(resolve=>{
    const d=dialog(title,0,0),body=el('div',{class:'message'},text),buttons=el('div',{class:'message-buttons'});
    const finish=choice=>{d.close();resolve(choice);};
    d.box.setAttribute('aria-modal','true');
    d.body.style.width='auto';d.body.style.height='auto';d.body.append(body,buttons);
    for(const choice of choices){const b=el('button',{},choice);b.onclick=()=>finish(choice);buttons.append(b);}
    const first=buttons.firstElementChild,last=buttons.lastElementChild;
    const escapeChoice=options.escapeChoice??(choices.includes('Cancel')?'Cancel':choices.length===1?choices[0]:null);
    d.box.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&escapeChoice!==null){
        e.preventDefault();e.stopPropagation();
        finish(escapeChoice);
      }
      if(e.key==='Tab'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
        const end=e.shiftKey?first:last;
        if(e.target===end||!buttons.contains(e.target)){
          e.preventDefault();
          (e.shiftKey?last:first).focus();
        }
      }
    });
    (Array.from(buttons.children).find(button=>button.textContent===options.defaultChoice)??first).focus();
    d.box.querySelector('.titlebar button').onclick=()=>finish('Cancel');
  });
}
function shortcut(value){
  if(!value)return '';let key=value&255;return (value&16384?'Ctrl+':'')+(value&8192?'Shift+':'')+(value&32768?'Alt+':'')+(key>=112&&key<=123?'F'+(key-111):String.fromCharCode(key));
}
export function menu(nodes,action,state=()=>({}),top=true){
  const holder=el('div',{class:top?'menu-bar':'menu-list'});
  for(const n of nodes){
    const p=n.props,s=state(n),text=caption(s.caption??p.Caption);
    if(p.Visible===false)continue;
    if(text==='-'){holder.append(el('hr'));continue;}
    if(n.children.length){
      const item=el('details',{class:'menu'}),summary=el('summary',{},text);
      item.append(summary);
      if(s.disabled){
        summary.setAttribute('aria-disabled','true');summary.onclick=e=>e.preventDefault();
      }else{
        item.append(menu(n.children,action,state,false));
        item.addEventListener('mouseenter',()=>{if(!top)item.open=true;});item.addEventListener('mouseleave',()=>{if(!top)item.open=false;});
        summary.onclick=()=>{for(const sibling of holder.children)if(sibling!==item&&sibling.tagName==='DETAILS')sibling.open=false;};
      }
      holder.append(item);
    }else{
      const b=el('button',{'data-name':n.name,'data-effect':p.OnClick==='EffectClick'?p.Tag??0:'',role:'menuitem'},text);
      b.classList.toggle('checked',s.checked??p.Checked??false);b.disabled=s.disabled??p.Enabled===false;
      const sc=shortcut(p.ShortCut);if(sc)b.append(el('span',{class:'shortcut'},sc));
      b.title=p.Hint??'';b.onclick=()=>{for(const d of document.querySelectorAll('details.menu'))d.open=false;document.querySelector('.context-menu')?.remove();action(n);};holder.append(b);
    }
  }
  if(top)holder.style.display='contents';return holder;
}
export function renderForm(def,parent,action){
  const controls=new Map();
  function render(n,host){
    const p=n.props,t=n.type;
    if(['TMainMenu','TPopupMenu','TOpenDialog','TSaveDialog'].includes(t))return;
    const box=el('div',{class:'control','data-name':n.name,style:{left:(p.Left??0)+'px',top:(p.Top??0)+'px',width:(p.Width??100)+'px',height:(p.Height??20)+'px'}});
    controls.set(n.name,box);box._node=n;
    if(p.Visible===false)box.hidden=true;
    if(p.Enabled===false)box.dataset.disabled='true';
    if(p.Hint)box.title=p.Hint.split('|')[0];
    if(t==='TLabel'){
      box.textContent=p['Font.Name']==='Symbol'&&p.Caption==='D'?'Δ':caption(p.Caption);if(p.Alignment==='taCenter')box.style.textAlign='center';if(p.Alignment==='taRightJustify')box.style.textAlign='right';
      if(p['Font.Style']?.includes('fsBold'))box.style.fontWeight='bold';if(p['Font.Height'])box.style.fontSize=Math.abs(p['Font.Height'])+'px';if(p['Font.Color']==='clBlue')box.style.color='blue';
    }else if(['TButton','TBitBtn','TSpeedButton'].includes(t)){
      const b=el('button',{'aria-label':caption(p.Caption??p.Hint?.split('|')[0]??n.name)},caption(p.Caption??(p.Kind==='bkOK'?'OK':p.Kind==='bkCancel'?'Cancel':'')));
      if(p['Glyph.Data']){const glyph=el('span',{class:'glyph',style:{backgroundImage:`url("./port/${p['Glyph.Data']}")`,width:(p['Glyph.Width']/(p.NumGlyphs??1))+'px',height:p['Glyph.Height']+'px'}});if(!b.textContent)b.append(glyph);}
      if(!b.textContent&&!b.children.length)b.textContent=n.name.includes('Remove')?'×':n.name.includes('Add')?'→':'…';
      b.disabled=p.Enabled===false;b.onclick=()=>action(n,'click',box);box.append(b);
    }else if(t==='TEdit'||t==='TSpinEdit'){
      const input=el('input',{type:t==='TSpinEdit'?'number':'text','aria-label':n.name});input.value=p.Text??p.Value??'';
      if(t==='TSpinEdit'){input.min=p.MinValue??0;input.max=p.MaxValue??0;input.step=p.Increment??1;}
      if(p.MaxLength)input.maxLength=p.MaxLength;input.disabled=p.Enabled===false;
      input.oninput=()=>action(n,'change',box);input.onkeydown=e=>action(n,e.key,box);box.append(input);
    }else if(t==='TTrackBar'||t==='TScrollBar'){
      const input=el('input',{type:'range',min:p.Min??0,max:p.Max??10,value:p.Position??0,'aria-label':n.name,style:{width:'100%',height:'100%',margin:'0'}});
      input.oninput=()=>action(n,'change',box);box.append(input);
    }else if(t==='TCheckBox'||t==='TRadioButton'){
      const l=el('label'),input=el('input',{type:t==='TCheckBox'?'checkbox':'radio','aria-label':caption(p.Caption),name:t==='TRadioButton'?def.name:'',value:n.name});
      input.checked=p.Checked??false;input.disabled=p.Enabled===false;l.append(input,document.createTextNode(caption(p.Caption)));box.append(l);input.onchange=()=>action(n,'click',box);
    }else if(t==='TComboBox'||t==='TListBox'){
      const select=el('select',{'aria-label':n.name});
      if(t==='TListBox'){select.size=5;if(p.MultiSelect)select.multiple=true;}
      for(const value of p['Items.Strings']??[])select.append(el('option',{},value));
      select.selectedIndex=p.ItemIndex??-1;select.disabled=p.Enabled===false;select.onchange=()=>action(n,'change',box);box.append(select);
    }else if(t==='TPageControl'){
      box.classList.add('tab-control');const tabs=el('div',{class:'tab-strip'});box.append(tabs);
      for(const child of n.children){const page=el('div',{class:'tab-page','data-name':child.name}),b=el('button',{},caption(child.props.Caption));controls.set(child.name,page);box.append(page);tabs.append(b);
        for(const c of child.children)render(c,page);
        b.onclick=()=>{for(const sibling of box.querySelectorAll(':scope>.tab-page'))sibling.hidden=sibling!==page;for(const sibling of tabs.children)sibling.classList.toggle('selected',sibling===b);};
        if(child.name===p.ActivePage)queueMicrotask(()=>b.click());else page.hidden=true;
      }
    }else if(t==='TTabSet'||t==='TTabControl'){
      const tabs=el('div',{class:'tab-strip'});box.append(tabs);
      for(const [i,text]of(p['Tabs.Strings']??[]).entries()){const b=el('button',{},text);b.classList.toggle('selected',i===(p.TabIndex??0));b.onclick=()=>{box.dataset.index=i;for(const sibling of tabs.children)sibling.classList.toggle('selected',sibling===b);action(n,'change',box);};tabs.append(b);}box.dataset.index=p.TabIndex??0;
      for(const child of n.children)render(child,box);
    }else if(t==='TStringGrid'){box.classList.add('filter-grid');}
    else if(t==='TBevel'){box.classList.add('bevel');}
    else if(t==='TGauge'){const progress=el('progress',{max:100,value:0,style:{width:'100%',height:'100%'}});box.append(progress);}
    else if(t==='TImage'&&p['Picture.Data']){box.style.overflow='hidden';box.append(el('img',{src:'port/'+p['Picture.Data'],alt:'',style:p.Stretch?{width:'100%',height:'100%'}:{}}));}
    else{if(t==='TPanel'||t==='TGroupBox')box.classList.add('panel');if(p.Caption)box.append(document.createTextNode(caption(p.Caption)));for(const child of n.children)render(child,box);}
    host.append(box);
  }
  for(const n of def.children)render(n,parent);
  return controls;
}
export function setValue(controls,name,value){const n=controls.get(name),input=n?.querySelector('input,select');if(input)input.value=value;else if(n)n.textContent=value;}
export function value(controls,name){return controls.get(name)?.querySelector('input,select')?.value;}
export function checked(controls,name){return controls.get(name)?.querySelector('input')?.checked??false;}
export function enabled(controls,name,yes){const n=controls.get(name);if(n){n.style.color=yes?'':'#808080';for(const c of n.querySelectorAll('input,select,button'))c.disabled=!yes;}}
