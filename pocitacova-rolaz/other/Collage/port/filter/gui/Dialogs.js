import {f} from '../../Java.js';
import {SpinnerNumberFormat} from '../../../../../../_runtime/java8-spinner-format.mjs';
const spinnerFormat=new SpinnerNumberFormat(navigator.language);
export function element(tag,props={},children=[]){const el=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='text')el.textContent=v;else if(k==='class')el.className=v;else if(k.startsWith('on'))el.addEventListener(k.slice(2).toLowerCase(),v);else if(k==='style')Object.assign(el.style,v);else if(k==='ariaLabel')el.setAttribute('aria-label',v);else el[k]=v;}for(const c of children)el.append(c);return el;}
export const icon=file=>element('img',{src:'app/src/src/filter/gui/pics/'+file,alt:''});
export const button=(text,action,{iconFile,...props}={})=>{
 const el=element('button',{type:'button',text,onclick:action,...props});
 if(iconFile)el.prepend(icon(iconFile));
 return el;
};
export function dialog(title,body,onClose=()=>{},{closeOnEscape=true}={}){
 const dlg=element('dialog',{ariaLabel:title});
 const close=()=>{if(dlg.open)dlg.close();dlg.remove();onClose();};
 dlg.append(element('div',{class:'dialogTitle'},[element('span',{text:title}),button('×',close,{ariaLabel:'Close'})]),element('div',{class:'dialogBody'},[body]));
 dlg.addEventListener('cancel',e=>{e.preventDefault();if(closeOnEscape)close();});document.body.append(dlg);dlg.showModal();return {dlg,close};
}
export function message(text,title='Error'){return new Promise(resolve=>{const body=element('div',{},[element('div',{text,style:{whiteSpace:'pre-wrap',maxWidth:'600px'}})]);let d;body.append(element('div',{class:'buttons'},[button('OK',()=>d.close())]));d=dialog(title,body,resolve);});}
export function inputDialog(text){return new Promise(resolve=>{const input=element('input',{type:'text',ariaLabel:text});let value=null,d;const body=element('div',{},[element('p',{text}),input,element('div',{class:'buttons'},[button('OK',()=>{value=input.value;d.close();}),button('Cancel',()=>d.close())])]);d=dialog('Input',body,()=>resolve(value));input.focus();input.onkeydown=e=>{if(e.key==='Enter'){value=input.value;d.close();}};});}
export function iconButton(file,label,action,props={}){return button('',action,{title:label,ariaLabel:label,iconFile:file,...props});}
export function numberSpinner(value,type,min,max,label,onChange=()=>{}){
 const input=element('input',{type:'text',ariaLabel:label,inputMode:'decimal'});input.setAttribute('role','spinbutton');
 let model=value,edited=false;
 const set=value=>{model=value;input.value=spinnerFormat.format(value,type);input.setAttribute('aria-valuenow',String(value));edited=false;};
 Object.defineProperty(input,'modelValue',{get:()=>model,set});
 const commit=(revert=false)=>{
   const next=spinnerFormat.parse(input.value,type);
   if(!Number.isFinite(next)||(min!==undefined&&(next<min||Object.is(next,-0)&&min===0))||(max!==undefined&&next>max)){
     if(revert)set(model);
     return false;
   }
   const changed=!Object.is(next,model);
   if(changed||revert)set(next);
   if(changed)onChange();
   return true;
 };
 const step=direction=>{
   if(!commit())return;
   const next=type==='FLOAT'?f(model+direction*.05):(model+direction)|0;
   if((min!==undefined&&next<min)||(max!==undefined&&next>max))return;
   set(next);onChange();
 };
 input.addEventListener('input',()=>{edited=true;});
 input.addEventListener('blur',()=>{if(edited)commit(true);});
 input.addEventListener('keydown',e=>{
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1);}
   if(e.key==='Enter'){e.preventDefault();commit();}
   if(e.key==='Escape'){e.preventDefault();set(model);}
 });
 const up=button('▴',()=>step(1),{ariaLabel:'Increase '+label,tabIndex:-1}),down=button('▾',()=>step(-1),{ariaLabel:'Decrease '+label,tabIndex:-1});
 for(const b of [up,down])b.addEventListener('mousedown',e=>{if(document.activeElement===input)e.preventDefault();});
 const el=element('span',{class:'numberSpinner'},[input,element('span',{},[up,down])]);set(value);return {input,el};
}
