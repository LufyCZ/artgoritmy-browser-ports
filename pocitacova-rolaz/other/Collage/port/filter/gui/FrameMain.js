import {Picture} from '../graphics/Picture.js';
import {parseFilter} from '../graphics/factory/FilterXmlParser.js';
import {parsePresets} from '../graphics/factory/PresetXmlParser.js';
import {FilterSolver} from '../graphics/factory/FilterSolver.js';
import {element,button,dialog,message,iconButton} from './Dialogs.js';
import {FramePicture} from './FramePicture.js';
import {DialogColor} from './DialogColor.js';
import {DialogFilter} from './DialogFilter.js';
import {solveWithProgress} from './DialogProgress.js';
import {openChooser,saveChooser} from './FileChooser.js';
import {decodeImage} from './ImageIOImport.js';
import {MenuNavigation} from '../../../../../../_runtime/swing-menu.mjs';
export class FrameMain{
 constructor(){this.filters=[];this.frames=[];this.selected=null;this.desktop=document.querySelector('#desktop');this.list=document.querySelector('#listFilters');this.panel=document.querySelector('#filtersPanel');this.fileInput=document.querySelector('#fileInput');this.z=1;this.windows=element('div',{class:'desktopWindows'});this.icons=element('div',{class:'desktopIcons'});this.desktop.append(this.windows,this.icons);this.initComponents();}
 async fileContent(path){const saved=localStorage.getItem('Collage/file/'+path);if(saved!==null)return saved;const res=await fetch('app/'+path);if(!res.ok)throw Error("Can't load file.");return res.text();}
 async start(){try{const res=await fetch('port/manifest.json');if(!res.ok)throw Error("Can't load file list.");this.manifest=await res.json();const palette=await fetch('port/swatches.json');if(!palette.ok)throw Error("Can't load color swatches.");DialogColor.swatches=await palette.json();await this.loadFilters();await this.loadPresets();this.internalFrameChanged();document.body.dataset.ready='true';}catch(e){await message(e.message);}}
 async showLog(log){if(!log)return;await new Promise(resolve=>{const pre=element('pre',{class:'log',text:log});dialog('Log',pre,resolve);});}
 async loadFilters(){let log='';const testPic=new Picture(1,1);for(const file of this.manifest.filters){try{const filter=parseFilter(await this.fileContent('filters/'+file));const prior=this.filters.find(f=>f.id.toLowerCase()===filter.id.toLowerCase());if(prior){log+='File '+file+'\n  Error: Two filters with id '+prior.id+' \n';continue;}const values=Object.fromEntries(Object.entries(filter.parameters).map(([k,p])=>[k,p.defaultValue]));const solver=new FilterSolver(filter,testPic,values);while(!solver.isEnd())solver.nextStep();if(!solver.getResult()){log+='File '+file+'\n  Error: No "outputImage" variable.\n';continue;}this.filters.push(filter);}catch(e){log+='File '+file+'\n  Error: '+e.message+'\n';}}await this.showLog(log);this.list.replaceChildren(...this.filters.map((f,i)=>element('option',{text:f.name,value:i})));this.list.selectedIndex=0;for(const filter of this.filters)this.filtersMenu.append(button(filter.name+'...',()=>this.applyFilter(filter)));}
 async loadPresets(){let log='';for(const file of this.manifest.presets){try{const presets=parsePresets('presets/'+file,await this.fileContent('presets/'+file));for(const preset of presets){const filter=this.filters.find(f=>f.id===preset.filterId);if(!filter)continue;for(const [key,p] of Object.entries(filter.parameters)){const v=preset.values[key];if(!v){log+='File '+file+'\n  Error: Missing parameter "'+p.variable+'" in the preset "'+preset.name+'".\n';continue;}if(v.type!==p.type){log+='File '+file+'\n  Error: Bad type of preset parameter "'+key+'".\n';continue;}if(p.type==='INT'||p.type==='FLOAT'){if(!p.limits.min||!p.limits.max)throw Error('java.lang.NullPointerException');if(v.value<p.limits.min.value||v.value>p.limits.max.value)log+='File '+file+'\n  Error: Value '+v.value+' for parameter "'+key+'" out of range.\n';}}filter.addPreset(preset);}}catch(e){log+='File '+file+'\n  Error: '+e.message+'\n';}}await this.showLog(log);}
 select(frame,{preserveCycle=false,raise=false}={}){
   if(frame&&(frame!==this.selected||raise)){
     frame.order=++this.z;
     frame.el.style.zIndex=frame.order;
     if(!preserveCycle)this.windowCycle=null;
   }
   this.selected=frame;
   for(const f of this.frames)f.el.classList.toggle('active',f===frame);
   if(frame&&!frame.el.contains(document.activeElement))frame.el.focus({preventScroll:true});
   this.internalFrameChanged();
 }
 documentStack(){return [...this.frames].sort((a,b)=>b.order-a.order);}
 sendToBack(frame){
   const stack=this.documentStack().filter(f=>f!==frame);
   stack.push(frame);
   this.z=stack.length;
   stack.forEach((f,i)=>{f.order=stack.length-i;f.el.style.zIndex=f.order;});
 }
 cycleWindow(forward){
   // Swing keeps its original cycling order while keyboard selection restacks windows.
   const stack=this.windowCycle??=this.documentStack();
   if(!this.selected){if(stack.length)this.select(stack[0],{preserveCycle:true});return;}
   const i=stack.indexOf(this.selected);
   if(i<0||stack.length<2)return;
   if(forward)this.sendToBack(this.selected);
   this.select(stack[(i+(forward?1:stack.length-1))%stack.length],{preserveCycle:true});
 }
 documentKey(e){
   if(e.metaKey||document.querySelector('dialog[open]'))return;
   const frame=this.selected;
   if(!e.ctrlKey&&!e.altKey&&this.geometryKeys){
     const {source,resize,focus}=this.geometryKeys;
     if(e.key==='Escape'&&!e.shiftKey){
       if(source===frame&&focus?.isConnected)focus.focus({preventScroll:true});
       this.geometryKeys=null;
       e.preventDefault();
       return;
     }
     if(source===frame&&document.activeElement===frame.el&&!frame.minimized&&
       ['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){
       frame.keyboardBounds(e.key,resize,e.shiftKey);
       e.preventDefault();
       return;
     }
   }
   if(!e.ctrlKey)return;
   if(e.key==='F6'&&(!e.shiftKey||e.altKey)){
     e.preventDefault();
     this.cycleWindow(!e.shiftKey);
     return;
   }
   if(!frame)return;
   if(e.key==='F12'&&!e.altKey){
     if(!this.panel.hidden)(e.shiftKey?this.applyButton:this.list).focus({preventScroll:true});
     e.preventDefault();
     return;
   }
   if(e.altKey||e.shiftKey)return;
   switch(e.key){
     case 'F4':frame.dispose();break;
     case 'F5':
       if(frame.minimized)frame.toggleIcon();
       else if(frame.saved)frame.maximize();
       break;
     case 'F7':
     case 'F8':
       this.geometryKeys={source:frame,resize:e.key==='F8',
         focus:frame.el.contains(document.activeElement)?document.activeElement:null};
       frame.el.focus({preventScroll:true});
       break;
     case 'F9':if(!frame.minimized)frame.toggleIcon(true);break;
     case 'F10':
       if(!frame.saved){
         if(frame.minimized)frame.toggleIcon();
         frame.maximize();
       }
       break;
     default:return;
   }
   e.preventDefault();
 }
 nextDocument(excluded,includeIcons=true){
   let visible=null,icon=null;
   for(const frame of this.frames){
     if(frame===excluded)continue;
     if(frame.minimized){if(includeIcons&&(!icon||icon.order<frame.order))icon=frame;}
     else if(!visible||visible.order<frame.order)visible=frame;
   }
   return visible||icon;
 }
 addPicture(pic,title){return new FramePicture(pic,this,title);}
 async loadPicture(name,readFile){
   const root=document.querySelector('#frameMain');
   if(root.inert)return;
   const previousFocus=document.activeElement;
   root.inert=true;
   try{
     const picture=await decodeImage(await readFile());
     root.inert=false;
     this.addPicture(picture,name);
   }catch(error){
     // Swing catches IOException here and leaves unchecked decoder errors on the event thread.
     if(['IndexOutOfBoundsException','ArrayIndexOutOfBoundsException','NegativeArraySizeException',
       'IllegalArgumentException','NullPointerException'].includes(error.name))console.error('java.lang.'+error.name,error);
     else await message('Can\'t load file ("'+name+'")');
   }finally{
     root.inert=false;
     if(document.activeElement===document.body&&root.contains(previousFocus))previousFocus.focus({preventScroll:true});
   }
 }
 internalFrameChanged(){const noPic=!this.selected;for(const el of [this.saveMenu,this.saveButton,this.list,this.applyButton])el.disabled=noPic;this.filtersDetail.inert=noPic;this.filtersDetail.setAttribute('aria-disabled',String(noPic));const noUndo=noPic||!this.selected.picture;this.undoButton.disabled=this.undoMenu.disabled=noUndo;if(!noPic&&!noUndo)this.undoLabel.textContent=this.selected.undo?'Undo':'Redo';}
 undo(){if(this.selected?.picture)this.selected.showOriginalPicture();}
 togglePanel(){this.panel.hidden=!this.panel.hidden;this.panelMenu.textContent=(this.panel.hidden?'':'✓ ')+ 'Filters panel';this.filtersButton.setAttribute('aria-pressed',String(!this.panel.hidden));}
 async applyFilter(filter){if(!this.selected)return;const frame=this.selected,pic=frame.getPicture();try{const vars=await new DialogFilter(this,filter,pic).show();if(vars){const result=await solveWithProgress(new FilterSolver(filter,pic,vars));if(result)frame.setPicture(result);}}catch(e){await message(e.message);}}
 initComponents(){
 const menuBar=document.querySelector('#menuBar');
 const menu=label=>{
   const detail=element('details',{class:'menu'}),pop=element('div',{class:'items'});
   detail.append(element('summary',{text:label,tabIndex:-1}),pop);
   menuBar.append(detail);
   return [detail,pop];
 };
 const [,file]=menu('File');const open=button('Open...',()=>openChooser(this));open.append(element('kbd',{text:'Ctrl+O'}));this.saveMenu=button('Save...',()=>saveChooser(this));this.saveMenu.append(element('kbd',{text:'Ctrl+S'}));file.append(open,this.saveMenu,element('hr'),button('Exit',()=>{document.querySelector('#frameMain').hidden=true;document.querySelector('#frameMain').style.display='none';}));
 const [,edit]=menu('Edit');this.undoMenu=button('',()=>this.undo());this.undoLabel=element('span',{text:'Undo'});this.undoMenu.append(this.undoLabel,element('kbd',{text:'Ctrl+Z'}));edit.append(this.undoMenu);
 [this.filtersDetail,this.filtersMenu]=menu('Filters');const [,view]=menu('View');this.panelMenu=button('Filters panel',()=>this.togglePanel());view.append(this.panelMenu);
 new MenuNavigation(menuBar,{isActive:()=>!document.querySelector('#frameMain').inert,pressToOpen:true});
 this.saveButton=iconButton('45.png','Save image to file.',()=>saveChooser(this),{tabIndex:-1});
 this.undoButton=iconButton('16.png','Undo last action.',()=>this.undo(),{tabIndex:-1});
 this.filtersButton=iconButton('20.png','View/hide filters list panel.',()=>this.togglePanel(),{tabIndex:-1});
 this.filtersButton.setAttribute('aria-pressed','false');
 const toolbar=document.querySelector('#toolbar');
 toolbar.append(iconButton('46.png','Open image from file.',()=>openChooser(this),{tabIndex:-1}),
   this.saveButton,element('span',{class:'separator'}),this.filtersButton,element('span',{class:'separator'}),this.undoButton);
 toolbar.addEventListener('mousedown',event=>{
   if(event.button===0&&event.target.closest('button'))event.preventDefault();
 });
 this.applyButton=document.querySelector('#btnApply');this.applyButton.onclick=()=>{const filter=this.filters[this.list.selectedIndex];if(filter)this.applyFilter(filter);};this.list.ondblclick=()=>{if(!this.list.disabled)this.applyButton.click();};
 this.applyButton.addEventListener('keydown',event=>{
   if(event.key==='Enter')event.preventDefault();
 });
 this.panel.addEventListener('keydown',event=>{
   if(event.key!=='Tab'||event.ctrlKey||event.altKey||event.metaKey)return;
   event.preventDefault();
   (event.target===this.list?this.applyButton:this.list).focus();
 });
 this.fileInput.addEventListener('change',()=>{
   const file=this.fileInput.files[0];if(!file)return;
   this.fileInput.value='';
   return this.loadPicture(file.name,()=>file);
 });
 this.desktop.addEventListener('keydown',e=>this.documentKey(e));
 document.addEventListener('keydown',e=>{
   if(!e.ctrlKey||document.querySelector('dialog[open]'))return;
   const key=e.key.toLowerCase();
   if(document.querySelector('#frameMain').inert){
     if(['o','s','z'].includes(key))e.preventDefault();
     return;
   }
   if(key==='o'){e.preventDefault();openChooser(this);}
   if(key==='s'&&this.selected){e.preventDefault();saveChooser(this);}
   if(key==='z'){e.preventDefault();this.undo();}
 });
 this.internalFrameChanged();
 }
}
