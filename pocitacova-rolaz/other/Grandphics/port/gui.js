import { RandomGeneratorList } from './randomNumberGeneratorList.js';
import { RandomGeneratorRadio } from './randomNumberGeneratorRadio.js';
import { RandomGeneratorBool } from './randomNumberGeneratorBool.js';
import { RandomGeneratorInt } from './randomNumberGeneratorInt.js';
import { showRandomDialog } from './randomWindow.js';
import { FXRGB, I } from './functions.js';
export function el(tag,props={},...children){const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k.startsWith('on'))e.addEventListener(k.slice(2).toLowerCase(),v);else if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k==='style')Object.assign(e.style,v);else if(k in e)e[k]=v;else e.setAttribute(k,v);}for(const c of children.flat())if(c!==undefined&&c!==null)e.append(c);return e;}
export function button(text,action,disabled=false){return el('button',{type:'button',text,disabled,onclick:action});}
export function dialog(title,{persistent=false}={}){const d=el('dialog',{class:'dialog','aria-label':title});const head=el('div',{class:'title',text:title}),content=el('div',{class:'dialog-content'});d.append(head,content);document.body.append(d);if(!persistent)d.addEventListener('close',()=>d.remove());return {element:d,content,close:value=>{d.returnValue=value;d.close();},show:()=>d.showModal()};}
export async function message(title,text,choices=['OK'],mnemonics={}){
 return new Promise(resolve=>{
  const d=dialog(title),actions=el('div',{class:'actions'}),keys=new Map();
  d.content.append(el('p',{class:'message',text}));
  for(const choice of choices){
   const control=button(choice,()=>{d.close(choice);resolve(choice);});
   const key=mnemonics[choice];
   if(key){keys.set(key,control);control.setAttribute('aria-keyshortcuts','Alt+'+key.toUpperCase());}
   actions.append(control);
  }
  d.content.append(actions);
  d.element.addEventListener('keydown',event=>{
   const control=keys.get(event.key.toLowerCase());
   if(control&&event.altKey&&!event.ctrlKey&&!event.metaKey){event.preventDefault();control.click();}
  });
  d.element.addEventListener('cancel',()=>resolve('Cancel'));d.show();
 });
}
export async function textDialog(title,label,value){return new Promise(resolve=>{const d=dialog(title),input=el('input',{type:'text',value,'aria-label':label}),form=el('form');form.append(el('label',{text:label},input),el('div',{class:'actions'},button('Cancel',()=>{d.close();resolve(null);}),el('button',{type:'submit',text:'OK'})));form.onsubmit=e=>{e.preventDefault();const v=input.value;d.close();resolve(v);};d.element.addEventListener('cancel',()=>resolve(null));d.content.append(form);d.show();input.focus();});}
export function menu(title,items){const popup=el('details',{class:'menu'},el('summary',{text:title})),list=el('div',{class:'menu-items',role:'menu'});for(const item of items){if(item===null){list.append(el('hr'));continue;}if(item.items){const sub=menu(item.label,item.items);sub.classList.add('submenu');list.append(sub);}else {const b=button(item.label,()=>{for(const d of document.querySelectorAll('details[open]'))d.open=false;item.action();});b.setAttribute('role','menuitem');if(item.enabled)b._enabled=item.enabled;list.append(b);}}popup.append(list);popup.addEventListener('toggle',()=>{if(popup.open){const rect=popup.querySelector('summary').getBoundingClientRect();Object.assign(list.style,{position:'fixed',left:(popup.classList.contains('submenu')?rect.right:rect.left)+'px',top:(popup.classList.contains('submenu')?rect.top:rect.bottom)+'px'});for(const b of list.querySelectorAll('button'))if(b._enabled)b.disabled=!b._enabled();}});return popup;}
let z=5;
export function floatingWindow(title,left,top){const titleLabel=el('span',{text:title}),head=el('div',{class:'title'},titleLabel),content=el('div',{class:'window-content'}),win=el('section',{class:'window',style:{left:left+'px',top:top+'px'}},head,content);const minimize=button('—',()=>{content.hidden=!content.hidden;minimize.setAttribute('aria-label',content.hidden?'Restore':'Minimize');});minimize.setAttribute('aria-label','Minimize');minimize.className='title-button';minimize.onpointerdown=e=>e.stopPropagation();head.append(minimize);win.style.zIndex=++z;win.tabIndex=-1;win.addEventListener('pointerdown',()=>{win.style.zIndex=++z;});head.addEventListener('pointerdown',e=>{if(e.button!==0)return;const x=e.clientX,y=e.clientY,l=win.offsetLeft,t=win.offsetTop;head.setPointerCapture(e.pointerId);const move=v=>{win.style.left=l+v.clientX-x+'px';win.style.top=Math.max(0,t+v.clientY-y)+'px';};head.addEventListener('pointermove',move);head.addEventListener('pointerup',()=>head.removeEventListener('pointermove',move),{once:true});});document.getElementById('desktop').append(win);return {win,head:titleLabel,titlebar:head,content};}
function spinEditor(t,g,name,label,fieldSize){
 const input=el('input',{type:'number',step:'any','aria-label':label});
 const arrows=el('span',{class:'rng-spin-buttons'});
 const control=el('span',{class:'rng-spinner',style:{width:(fieldSize*7+16)+'px'}},input,arrows);
 function commit(direction=0){
  if(input.disabled)return;
  const draft=Math.trunc(Number(input.value));
  const value=Math.max(g.min_value,Math.min(g.max_value,draft+direction*g.step));
  g.setValue(value);
  t.parameterChanged(name);
 }
 input.addEventListener('change',()=>commit());
 input.addEventListener('wheel',event=>{
  if(document.activeElement===input&&!event.ctrlKey&&!event.metaKey)event.preventDefault();
 },{passive:false});
 input.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  const direction={ArrowUp:1,ArrowDown:-1,Enter:0}[event.key];
  if(direction===undefined)return;
  event.preventDefault();
  commit(direction);
 });
 for(const [direction,caption,glyph] of [[1,'Increase','▴'],[-1,'Decrease','▾']]){
  let repeated=false,timer;
  const arrow=button(glyph,event=>{
   input.focus({preventScroll:true});
   if(!repeated||event.detail===0)commit(direction);
   repeated=false;
  });
  arrow.tabIndex=-1;
  arrow.setAttribute('aria-label',caption+' '+label.replace(/:$/,''));
  const stop=()=>clearTimeout(timer);
  const repeat=()=>{
   if(!arrow.isConnected||arrow.disabled)return;
   repeated=true;
   commit(direction);
   timer=setTimeout(repeat,100);
  };
  arrow.addEventListener('pointerdown',event=>{
   if(event.button!==0||event.pointerType!=='mouse')return;
   event.preventDefault();
   input.focus({preventScroll:true});
   arrow.setPointerCapture(event.pointerId);
   repeated=false;
   timer=setTimeout(repeat,400);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])arrow.addEventListener(event,stop);
  arrows.append(arrow);
 }
 const refresh=()=>{
  input.value=g.getIntValue();
  input.disabled=g.is_disabled||!!g.random_type;
  input.min=g.min_value;
  input.max=g.max_value;
  for(const arrow of arrows.children)arrow.disabled=input.disabled;
 };
 return {control,refresh};
}
export function rngControl(t,name,{description='',numbered=false,height=52,fieldSize=5}={}){
 const g=t.controls[name],container=el('div',{class:'rng','data-parameter':name});if(description)container.append(el('label',{text:description}));const updates=[];
 if(g instanceof RandomGeneratorList){const options=el('div',{class:'rng-list',style:{height:(g.items.length===1?25:g.items.length===2?38:height)+'px'}});g.items.forEach((item,i)=>{const input=el('input',{type:'checkbox','aria-label':(numbered?i+': ':'')+item,onchange:()=>{g.select(i,input.checked);t.parameterChanged(name);}});options.append(el('label',{class:'option'},input,(numbered?i+': ':'')+item));updates.push(()=>{input.checked=g.checks[i];input.disabled=g.is_disabled;input.classList.toggle('randomized',!!g.random_type);});});container.append(options);}
 else if(g instanceof RandomGeneratorRadio){const options=el('div',{class:'radio-list'});g.items.forEach((item,i)=>{const input=el('input',{type:'radio',name:'radio-'+t.order+'-'+name,'aria-label':item,onchange:()=>{g.setValue(i);t.parameterChanged(name);}});options.append(el('label',{class:'option'},input,item));updates.push(()=>{input.checked=g.getIntValue()===i;input.disabled=g.is_disabled||!!g.random_type;});});container.append(options);}
 else if(g instanceof RandomGeneratorBool){const input=el('input',{type:'checkbox','aria-label':name,onchange:()=>{g.setValue(input.checked);if(name==='same'||name==='sameValue')t.onCmdSame();else t.parameterChanged(name);}});container.append(input);updates.push(()=>{input.checked=g.getBoolValue();input.disabled=g.is_disabled||!!g.random_type;});}
 else if(g.kind==='Spin'){const {control,refresh}=spinEditor(t,g,name,description||name.replace(/([a-z])([A-Z])/g,'$1 $2'),fieldSize);container.append(control);updates.push(refresh);}
 else {const input=el('input',{type:'number',step:g instanceof RandomGeneratorInt?1:'any','aria-label':description||name,onchange:()=>{let v=parseFloat(input.value)||0;if(g instanceof RandomGeneratorInt)v=I(v);g.setValue(v);t.parameterChanged(name);}});input.style.width=(fieldSize*7+16)+'px';container.append(input);updates.push(()=>{input.value=g instanceof RandomGeneratorInt?g.getIntValue():g.getValue();input.disabled=g.is_disabled||!!g.random_type;});}
 const r=button('R',async()=>{try{await showRandomDialog(g);t.configurationChanged(name);}catch(e){await message('Random number generator',e.message);}});container.append(r);updates.push(()=>{r.disabled=g.is_disabled;});container.refresh=()=>updates.forEach(f=>f());container.refresh();return container;
}
export function controlsLayout(t){
 const root=el('div',{class:'controls'}),map={fxControlFrame:root},refresh=[];let anonymous=0;
 for(const node of t.spec.nodes){
  const {type,args:a,name}=node,parent=map[a[0]];if(!parent)continue;let e;
  if(type==='RNG'){const control=rngControl(t,node.control,{description:unquote(a.at(-1)),numbered:node.numbered,height:+a[2]||52,fieldSize:+a[2]||5});parent.append(control);refresh.push(control.refresh);continue;}
  if(type==='Label')e=el('span',{class:'label',text:unquote(a[1]||'""')});
  else if(type==='CheckButton'){const key=a[3]?.includes('SOURCE_MASK')?'is_source_mask':a[3]?.includes('RESULT_MASK')?'is_result_mask':'same';const input=el('input',{type:'checkbox','aria-label':key,onchange:()=>{t[key]=input.checked;if(key==='same')t.setRandomized();t.updateEnabled();}});e=el('label',{class:'option'},input,unquote(a[1]));refresh.push(()=>input.checked=!!t[key]);}
  else if(type==='GroupBox')e=el('fieldset',{},el('legend',{text:unquote(a[1])}));
  else if(type==='ColorWell'){e=el('input',{type:'color','aria-label':'Background',oninput:()=>{const c=e.value;t.bgColor=FXRGB(parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16));}});refresh.push(()=>e.value='#'+[t.bgColor&255,t.bgColor>>>8&255,t.bgColor>>>16&255].map(v=>v.toString(16).padStart(2,'0')).join(''));}
  else if(type==='TabBook'){e=el('div',{class:'tabs'});e._buttons=el('div',{class:'tab-buttons',role:'tablist'});e.append(e._buttons);e._panels=[];}
  else if(type==='TabItem'){const tab=button(unquote(a[1]),()=>{parent._panels.forEach((p,i)=>p.hidden=i!==tab._index);for(const b of parent._buttons.children)b.setAttribute('aria-selected',String(b===tab));});tab.setAttribute('role','tab');tab._index=parent._buttons.children.length;parent._buttons.append(tab);continue;}
  else e=el('div',{class:type==='HorizontalFrame'?'horizontal':type==='Matrix'?'matrix':'vertical'});
  if(type==='Matrix'){const n=+a[1];e._matrix={n,rows:(a[2]||'').includes('MATRIX_BY_ROWS')};}
  if(parent._panels){e.classList.add('tab-panel');e.hidden=parent._panels.length!==0;parent._panels.push(e);}
  map[name||'anon'+anonymous++]=e;parent.append(e);
 }
 for(const e of Object.values(map))if(e._matrix){const {n,rows}=e._matrix;if(rows){e.style.gridAutoFlow='column';e.style.gridTemplateRows=`repeat(${n},auto)`;}else e.style.gridTemplateColumns=`repeat(${n},auto)`;}
 root.refresh=()=>refresh.forEach(f=>f());root.refresh();return root;
}
function unquote(s){if(!s?.startsWith('"'))return '';try{return JSON.parse(s);}catch{return s.slice(1,-1);}}
