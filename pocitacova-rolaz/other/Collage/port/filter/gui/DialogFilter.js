import {element,button,dialog,inputDialog,message,numberSpinner} from './Dialogs.js';
import {DialogColor} from './DialogColor.js';
import {DialogKernel} from './DialogKernel.js';
import {PanelPicture} from './PanelPicture.js';
import {thumbnail} from '../../Java2D.js';
import {f,hashKeys,hashKeys8,parseIntJava,parseFloatJava} from '../../Java.js';
import {FilterSolver} from '../graphics/factory/FilterSolver.js';
import {Preset} from '../graphics/factory/Preset.js';
import {createStringFromValue} from '../graphics/factory/types/Type.js';
import {XmlTransformer} from './XmlTransformer.js';
import {solveWithProgress} from './DialogProgress.js';
export class DialogFilter{
 constructor(parent,filter,pic){this.parent=parent;this.filter=filter;this.thumbail=thumbnail(pic);this.parComponents={};}
 createResVariables(){const values={};for(const key of hashKeys(Object.keys(this.parComponents))){const par=this.filter.parameters[key],comp=this.parComponents[key];let value;if(par.type==='INT'||par.type==='FLOAT')value=comp.modelValue;else value=par.type==='COLOR'?comp.getColor():comp.getKernel();values[key]={type:par.type,value};}return values;}
 setUpdateEnable(enable){this.update.disabled=!(this.selected()?.file&&enable);}
 selected(){return this.presets[Number(this.cb.value)];}
 async removePreset(preset){
  try{
   const trans=new XmlTransformer(preset.file,await this.parent.fileContent(preset.file));
   const entry=[...trans.doc.querySelectorAll('preset')].find(el=>
    el.getAttribute('filterId')===preset.filterId&&el.getAttribute('name')===preset.name);
   entry?.remove();
   trans.saveChanges();
  }catch(error){
   console.log(String(error));
   return;
  }
  this.filter.removePreset(preset);
  const index=this.presets.indexOf(preset);
  this.presets.splice(index,1);
  this.refreshPresets();
  this.selectPreset(Math.max(0,index-1));
 }
 async addPreset(preset){
  try{
   const trans=new XmlTransformer(preset.file,await this.parent.fileContent(preset.file));
   const root=trans.doc.querySelector('presets');
   if(root){
    const entry=trans.doc.createElement('preset');
    entry.setAttribute('filterId',preset.filterId);
    entry.setAttribute('name',preset.name);
    for(const key of hashKeys8(Object.keys(this.filter.parameters))){
     const value=preset.values[key], parameter=trans.doc.createElement('parameter');
     parameter.setAttribute('parId',key);
     parameter.setAttribute('value',createStringFromValue(value));
     parameter.setAttribute('type',value.type);
     entry.append(parameter);
    }
    root.append(entry);
   }
   trans.saveChanges();
  }catch{
   // Swing leaves the editor and draft intact when Add fails.
   return;
  }
  this.filter.addPreset(preset);
  this.presets.push(preset);
  this.refreshPresets();
  this.selectPreset(this.presets.length-1);
 }
 refreshPresets(){this.cb.replaceChildren(...this.presets.map((p,i)=>element('option',{text:p.name,value:i})));}
 selectPreset(i){this.cb.value=i;const preset=this.selected();for(const [key,val] of Object.entries(preset.values)){const comp=this.parComponents[key];if(!comp)continue;if(val.type==='INT'||val.type==='FLOAT')comp.modelValue=val.value;else if(val.type==='COLOR')comp.setColor(val.value);else if(val.type==='CONV_KERNEL')comp.setKernel(val.value);}this.remove.disabled=!preset.file;this.setUpdateEnable(false);}
 show(){return new Promise(resolve=>{
 let result=null,d;
 const settings=element('fieldset',{class:'settings'},[element('legend',{text:'Filter settings'})]);
 for(const key of hashKeys8(Object.keys(this.filter.parameters),true)){const par=this.filter.parameters[key],val=par.defaultValue.value,label=element('label',{text:par.caption,title:par.description}),row=element('div',{class:'parameter'},[label]);
 if(par.type==='INT'||par.type==='FLOAT'){const spinner=numberSpinner(val,par.type,par.limits.min?.value,par.limits.max?.value,par.caption,()=>this.setUpdateEnable(true));row.append(spinner.el);this.parComponents[key]=spinner.input;}
 else if(par.type==='COLOR'){const swatch=element('span',{class:'swatch'}),color=new DialogColor(val,swatch);row.append(element('div',{class:'paramColor'},[swatch,button('...',async()=>{await color.show();this.setUpdateEnable(true);},{ariaLabel:par.caption})]));this.parComponents[key]=color;}
 else if(par.type==='CONV_KERNEL'){const kernel=new DialogKernel(val);row.append(button('...',async()=>{await kernel.show();this.setUpdateEnable(true);},{ariaLabel:par.caption}));this.parComponents[key]=kernel;}
 else throw Error("User control wasn't implemented for type "+par.type+'.');settings.append(row);
 }
 if(!Object.keys(this.filter.parameters).length)settings.append(element('p',{text:'No parameters to set.'}));
 this.cb=element('select',{ariaLabel:'Presets',onchange:()=>this.selectPreset(Number(this.cb.value))});
 const writePreset=async action=>{
  const editor=d.dlg, focus=document.activeElement;
  editor.inert=true;
  try{await action();}
  catch(error){await message(error.message);}
  finally{
   editor.inert=false;
   if(editor.contains(focus)&&!focus.disabled)focus.focus({preventScroll:true});
  }
 };
 this.update=button('Update',()=>writePreset(async()=>{
  const preset=this.selected(),values=this.createResVariables();
  await this.removePreset(preset);
  await this.addPreset(new Preset(preset.filterId,preset.name,preset.file,values));
 }));
 this.remove=button('Remove',()=>writePreset(()=>this.removePreset(this.selected())));
 const add=button('Add',async()=>{
  const name=await inputDialog('Preset name:');
  if(name!==null)await writePreset(()=>this.addPreset(
   new Preset(this.filter.id,name,'presets/user-defined.preset',this.createResVariables())));
 });
 this.presets=[new Preset(this.filter.id,'Default','',this.createResVariables()),...this.filter.presets];this.refreshPresets();this.selectPreset(0);
 const previewPanel=element('div',{class:'previewPanel'}),imagePanel=new PanelPicture(previewPanel);imagePanel.updateView(this.thumbail);
 const previewButton=button('Preview',async()=>{
  try{
   const res=await solveWithProgress(new FilterSolver(this.filter,this.thumbail,this.createResVariables()));
   if(res)imagePanel.updateView(res);
  }catch(e){await message(e.message);}
 },{iconFile:'22.png'});
 const preview=element('fieldset',{class:'preview'},[
  element('legend',{text:'Preview'}),previewPanel,element('div',{class:'buttons'},[previewButton])
 ]);
 const cancel=button('Cancel',()=>d.close(),{iconFile:'50.png'});
 const ok=button('OK',async()=>{
  try{result=this.createResVariables();d.close();}
  catch(e){await message(e.message);}
 },{iconFile:'02.png'});
 const body=element('div',{class:'filterBody'},[element('div',{class:'filterLeft'},[element('fieldset',{class:'presets'},[element('legend',{text:'Presets'}),this.cb,element('div',{class:'presetButtons'},[this.update,this.remove,add])]),settings]),element('div',{class:'filterRight'},[preview,element('div',{class:'buttons'},[cancel,ok])])]);
 d=dialog(this.filter.name,body,()=>resolve(result),{closeOnEscape:false});
 d.dlg.querySelector('.dialogTitle button').tabIndex=-1;
 // Swing's focus policy visits Preview before the parameter editors.
 const controls=[this.cb,this.update,this.remove,add,previewButton,
  ...settings.querySelectorAll('input, button:not([tabindex="-1"])'),cancel,ok];
 d.dlg.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing)return;
  if(event.key==='Enter'&&event.target.matches('button')){
   event.preventDefault();
  }else if(event.key==='Tab'&&!(event.ctrlKey||event.altKey||event.metaKey)){
   const order=controls.filter(control=>!control.disabled);
   const current=order.indexOf(event.target);
   const direction=event.shiftKey?-1:1;
   const next=current<0?(event.shiftKey?order.length-1:0):(current+direction+order.length)%order.length;
   event.preventDefault();
   order[next].focus();
  }
 });
 this.cb.focus();
 });}
}
