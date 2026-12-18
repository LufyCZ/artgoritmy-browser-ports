import { calculateInWorker } from './transformFunctions.js';
import { Transformation, transformationIDs } from './transformations/transformation.js';
import { loadimage } from './transformations/openImage.js';
import { encodeImage,decodeImage,download } from './images.js';
import { extension,extensions,addExtension,FXRGB } from './functions.js';
import { loadConfig } from './configVariables.js';
import { showConfiguration } from './configWindow.js';
import { showSaveDialog } from './saveWindow.js';
import { parseSettings,writeSettings,projectInteger,validateProject,storeFile,readFile } from './projects.js';
import { el,button,menu,message,dialog,floatingWindow,controlsLayout,rngControl } from './gui.js';
const env={transforms:[],defaults:JSON.parse(localStorage.getItem('Grandphics.defaults')||'{}'),config:loadConfig(),project_name:'unnamed',project_saved:true,project_save_name:'',save_directory:'',SAVE_FILE_TYPE:1,persistDefaults(){localStorage.setItem('Grandphics.defaults',JSON.stringify(this.defaults));}};
let active=null,closed=false;
const main=floatingWindow('Grandphics <unnamed>',0,0);main.win.classList.add('main-window');
const closeButton=button('×',()=>quit());closeButton.className='title-button';closeButton.setAttribute('aria-label','Close');closeButton.onpointerdown=e=>e.stopPropagation();main.titlebar.append(closeButton);
const title=()=>{main.head.textContent='Grandphics <'+env.project_name+'>';document.title=main.head.textContent;};
async function guard(title,work){document.body.classList.add('busy');try{return await work();}catch(e){await message(title,e.message||String(e));}finally{document.body.classList.remove('busy');}}
const enabled=()=>env.transforms.length>0;
const run=kind=>guard('Error during recounting transformation.',()=>{const t=new Transformation(kind,env);t.createTransform();env.transforms.push(t);showTransformation(t);});
const item=(label,action,condition)=>({label,action,enabled:condition});
const transformItems=entries=>entries.map(([label,kind])=>item(label,()=>run(kind),enabled));
const bar=el('nav',{class:'menubar','aria-label':'Main menu'},
 menu('File',[item('Open image\tCtrl-O',()=>document.getElementById('open-image').click()),null,item('New project\tCtrl-N',()=>newProject()),item('Open project\tCtrl-P',()=>document.getElementById('open-project').click()),item('Save project\tCtrl-S',()=>guard('Error saving project',()=>saveProject(false)),enabled),item('Save project as',()=>guard('Error saving project',()=>saveProject(true)),enabled),null,item('Quit\tCtrl-Q',()=>quit())]),
 menu('Edit',[item('Move',()=>moveTransformation(),enabled),item('Delete',()=>deleteTransformation(),enabled)]),
 menu('Options',[item('Configuration...',()=>showConfiguration(env))]),
 menu('Transformations',[{label:'Colors',items:transformItems([['Greyscale','grayscale'],['Desaturate','desaturate'],['Value Component of Decompose HSV','valueComponentDecomposeHSV'],['Brightness','brightness'],['Saturation','saturation'],['Contrast','contrast'],['Switch colors','colorSwitch'],['Inversion','inversion']])},{label:'Geometric',items:transformItems([['Swap sides','swapSides'],['Mirror','mirror'],['Resize','resize'],['Crop','crop']])},{label:'Effects',items:transformItems([['Threshold','threshold'],['Binary treshold','binaryThreshold']])},null,item('Random',()=>run('random'),enabled)]),
 menu('Help',[item('About Grandphics...',()=>about())]));main.content.append(bar);
async function repaintAll(order){for(let i=order;i<env.transforms.length;i++){if(env.transforms[i].kind==='random')await calculateInWorker(env,i);else env.transforms[i].repaint();}}
env.recalcTo=to=>{let repaint=false;for(let i=0;i<=to;i++){const t=env.transforms[i];if(!t)throw new Error('Access violation: invalid transformation source '+i+'.');if(repaint||(t.randomized&&!t.is_frozen)){repaint=true;t.calculate();}}};
env.rebuildWindow=t=>{const old=t.window,position=old?{left:old.win.style.left,top:old.win.style.top}:null;old?.win.remove();showTransformation(t);if(position)Object.assign(t.window.win.style,position);};
function showTransformation(t){
 const w=floatingWindow('['+t.order+'] '+t.name,360+(t.order%5)*27,10+(t.order%5)*30);t.window=w;active=t;w.win.dataset.kind=t.kind;w.win.addEventListener('pointerdown',()=>active=t);
 const repaint=()=>guard('Error during recounting transformation.',()=>repaintAll(t.order));
 const save=()=>guard('Error Saving Image',()=>saveImage(t,true));
 const freeze=()=>{t.is_frozen=!t.is_frozen;freezeButton.classList.toggle('pressed',t.is_frozen);freezeButton.setAttribute('aria-pressed',String(t.is_frozen));};
 const canDefaults=!['openImage','desaturate','valueComponentDecomposeHSV'].includes(t.kind);
 const menus=el('div',{class:'menubar'},menu('Image',[item('Repaint\tCtrl-R',repaint,()=>t.kind!=='openImage'),null,item('Save',save)]),menu('Variables',[item('Freeze',freeze,()=>t.kind!=='openImage'),null,item('Set as default',()=>t.setAsDefault(),()=>canDefaults),item('Get defaults',()=>{t.getDefaults();t.refreshControls?.();},()=>canDefaults)]));
 const repaintButton=button('Repaint',repaint,t.kind==='openImage'),freezeButton=button('Freeze',freeze,t.kind==='openImage'),saveButton=button('Save',save),buttons=el('div',{},repaintButton,freezeButton,saveButton),left=el('div',{class:'toolbar-buttons'},menus,buttons),toolbar=el('div',{class:'toolbar'},left);
 let sourceControl;
 if(t.sourceData){sourceControl=rngControl(t,'sourceData',{numbered:true});toolbar.append(el('div',{class:'source'},el('span',{text:'Source: '}),sourceControl));}
 w.content.append(toolbar);
 let layout;
 if(t.kind==='openImage'){w.content.append(el('div',{class:'matrix',style:{gridTemplateColumns:'auto auto'}},el('span',{text:'Image:'}),el('span',{text:t.fileName.split(/[\\/]/).pop()}),el('span',{text:'Size:'}),el('span',{text:t.image_width+' x '+t.image_height+' px.'})));}
 else{layout=controlsLayout(t);w.content.append(layout);}
 const progress=el('progress',{max:100,value:t.progress||0});if(t.kind==='random'){w.content.append(progress);t.onprogress=(n,total)=>{progress.max=total;progress.value=n;};}
 const canvas=el('canvas',{'aria-label':'['+t.order+'] '+t.name+' image'}),viewport=el('div',{class:'image-view'},canvas);w.content.append(viewport);
 t.refreshControls=()=>{layout?.refresh();sourceControl?.refresh();if(t.kind==='random'){progress.max=t.total||t.iterations.getIntValue();progress.value=t.progress;}};
 t.renderImage=()=>{
  canvas.width=t.image_width;canvas.height=t.image_height;const ctx=canvas.getContext('2d'),im=ctx.createImageData(t.image_width,t.image_height);
  for(let i=0;i<t.image_size;i++){const c=t.image_data[i];im.data[i*4]=c&255;im.data[i*4+1]=(c>>>8)&255;im.data[i*4+2]=(c>>>16)&255;im.data[i*4+3]=c>>>24;}
  ctx.putImageData(im,0,0);t.refreshControls();
 };
 t.refreshConfigControls=()=>{
  repaintButton.hidden=freezeButton.hidden=env.config.hide_unusable_controls&&t.kind==='openImage';
 };
 t.refreshWindow=()=>{
  w.head.textContent='['+t.order+'] '+t.name;
  t.refreshConfigControls();
  if(env.config.resize_type===1){w.win.style.maxWidth=env.config.resize_max_width+'px';w.win.style.maxHeight=env.config.resize_max_height+'px';}else{w.win.style.maxWidth='calc(100vw - 12px)';w.win.style.maxHeight='';}
 };
 t.renderImage();t.refreshWindow();
}
function clearProject(){env.transforms.forEach(t=>t.window?.win.remove());env.transforms.length=0;env.project_save_name='';env.project_saved=false;active=null;}
async function askUnsaved(){
 if(env.project_saved)return true;
 const answer=await message('New project',"Project '"+env.project_name+"' is not saved. Save now?",['Yes','No','Cancel'],{Yes:'y',No:'n',Cancel:'c'});
 if(answer==='Cancel')return false;
 if(answer==='Yes')await guard('Error saving project',()=>saveProject(true,{allowEmpty:true}));
 return true;
}
function askProjectName(){
 return new Promise(resolve=>{
  const d=dialog('New project'),label="Enter new project's name:";
  // The FOX data target is bound live, even when the name dialog is canceled.
  // Enter within the text field commits its edit, not the dialog.
  const name=el('input',{type:'text',value:env.project_name,'aria-label':label,oninput:e=>env.project_name=e.target.value});
  const finish=accepted=>{d.close();resolve(accepted);};
  d.content.append(el('div',{class:'project-name-prompt'},el('label',{},label,name),
   button('OK',()=>finish(true)),button('Cancel',()=>finish(false))));
  d.element.addEventListener('cancel',()=>resolve(false));
  d.show();name.focus();
 });
}
async function newProject(){
 if(!await askUnsaved()||!await askProjectName())return;
 clearProject();
 const name=env.project_name.trim();
 env.project_save_name=name+'.gfx';env.project_name=name||'unnamed';title();
}
async function quit(){
 if(!await askUnsaved())return;
 clearProject();closed=true;
 document.getElementById('open-image').disabled=true;
 document.getElementById('open-project').disabled=true;
 main.win.remove();
}
function about(){message('About Grandphics','Grandphics\n\nGrandphics is a graphical program for\nimage transformations using random number generators.\n\nGrandphics uses the FOX Toolkit version 1.0.51\nCopyright (C) 2000, 2002: Jeroen van der Zijp (jeroen@fox-toolkit.org)\nand Newran library version 3\nCopyright (C) 2004: R. B. Davies (robert@statsresearch.co.nz)');}
env.getSaveFileName=t=>{
 if(t.fileName)return t.fileName.split(/[\\/]/).pop();
 const c=env.config,order=env.transforms.length>9&&t.order<10?'0'+t.order:String(t.order);
 return [c.save_name&&env.project_name?env.project_name:'',c.save_order?order:'',c.save_transf?t.name:''].filter(Boolean).join('_');
};
async function saveImage(t,ask=false){
 const {save_ask,save_name,save_order,save_transf}=env.config;
 // FOX opens the same image chooser for a direct Save, for Ask, and
 // when none of the automatic name flags is selected.
 const interactive=ask||save_ask||!(save_name||save_order||save_transf);
 let type=t.fileType<0?env.SAVE_FILE_TYPE:t.fileType,filename=addExtension(env.getSaveFileName(t),type);
 if(interactive){
  const result=await showSaveDialog(env,t);if(!result)return null;
  // The chosen filter sets the next dialog default. The literal filename
  // still selects the encoder, even if its missing extension causes an error.
  type=result.type;filename=result.filename;
  if(await readFile(filename)){
   const decision=await message('Overwrite Image','Overwrite existing image?',['Yes','No']);
   if(decision!=='Yes')return null;
  }
  t.fileName=filename;t.fileType=type;env.SAVE_FILE_TYPE=type;title();
 }
 if(extension(filename)==='ico')throw new Error('Unsupported type: ico');
 const blob=await encodeImage({width:t.image_width,height:t.image_height,data:t.image_data},extension(filename));await storeFile(filename,blob);download(blob,filename);return filename;
}
async function saveProject(as,{allowEmpty=false}={}){
 if(!env.transforms.length&&!allowEmpty)return;
 // Save only images marks the operation saved without writing a GFX.
 // Ctrl+S then runs Save As again, just as when the native file is absent.
 const choose=as||!env.project_saved||!env.project_save_name||!(await readFile(env.project_save_name));
 if(choose){
  const result=await showSaveDialog(env);if(!result)return;
  env.project_save_name=result.filename;title();
  if(await readFile(env.project_save_name)){
   const decision=await message('Project allready exists',"Project file '"+env.project_save_name+"' allready exists, overwrite?",['Yes','No']);
   if(decision!=='Yes')return;
  }
 }
 const s={Project:{count:String(env.transforms.length),name:env.project_name}};
 for(const t of env.transforms){let filename=t.kind==='openImage'?t.fileName:'';if((t.kind==='openImage'&&env.config.save_opened_images)||(t.kind!=='openImage'&&env.config.save_what!==1)){try{filename=await saveImage(t);}catch(e){await message('Error Saving Image',e.message);filename=addExtension(env.getSaveFileName(t),t.fileType<0?env.SAVE_FILE_TYPE:t.fileType);}}
  if(env.config.save_what!==2){s.Project[t.order]=String(t.ID);s[t.order]=t.saveTransformation();if(filename)s[t.order].image_file=filename;}
 }
 env.project_saved=true;if(env.config.save_what!==2){const blob=new Blob([writeSettings(s)],{type:'text/plain;charset=utf-8'});await storeFile(env.project_save_name,blob);download(blob,env.project_save_name);}
}
async function openProject(file){
 const s=parseSettings(await file.arrayBuffer()),count=validateProject(s,file.name);
 clearProject();
 try {
  for(let i=0;i<count;i++){
   const ID=projectInteger(s.Project[i]),kind=Object.keys(transformationIDs).find(k=>transformationIDs[k]===ID);
   if(!kind)throw new Error("Unknown transformation with ID '"+ID+"'. Unable to open project!");
   const t=new Transformation(kind,env),settings=s[i];let opened=false;
   // OPEN_IMAGE_GENERATE is never assigned after its zero initializer in the supplied source.
   if(settings.image_file){const blob=await readFile(settings.image_file);if(blob){try{await loadimage(t,new File([blob],settings.image_file));opened=true;}catch(e){await message('Error Loading Image',e.message);}}}
   t.readTransformation(settings,true);
   if(!opened&&kind!=='openImage'){t.createTransform();opened=true;}
   if(!opened)throw new Error("Error while creating '"+t.name+"' transformation. Unable to open project!");
   env.transforms.push(t);showTransformation(t);
   // The native loader commits the title after each accepted entry. A later
   // error clears the windows and save path, but leaves that title in place.
   env.project_name=s.Project.name||'';env.project_save_name=file.name;env.project_saved=true;title();
  }
 } catch(error) {
  clearProject();
  throw error;
 }
 if(count>0)await storeFile(file.name,file);
}
function deleteTransformation(){
 const d=dialog('Delete transformation'),list=el('div',{class:'scroll-options'});let index=env.transforms.length-1;d.content.append(el('p',{text:'Choose transformation:'}),el('hr'),list);
 env.transforms.forEach((t,i)=>{if(i===0&&env.transforms.length>1&&env.transforms[1].kind!=='openImage')return;const radio=el('input',{type:'radio',name:'delete-index',checked:i===index,onchange:()=>index=i});list.append(el('label',{class:'option'},radio,i+': '+t.name));});
 d.content.append(el('hr'),el('div',{class:'actions'},button('Cancel',()=>d.close()),button('OK',()=>{const [removed]=env.transforms.splice(index,1);removed.window.win.remove();env.transforms.forEach((t,i)=>{if(i>=index)t.removeSource(index,i);});active=env.transforms[Math.max(0,index-1)]||null;d.close();})));d.show();
}
function moveTransformation(){
 const d=dialog('Move transformation'),grid=el('div',{class:'matrix scroll-options',style:{gridTemplateColumns:'auto auto'}});let moved=env.transforms.length-1,target=env.transforms.length;d.content.append(el('div',{class:'horizontal'},el('span',{text:'Old position'}),el('span',{text:'New position'})),el('hr'),grid);
 for(let i=0;i<=env.transforms.length;i++){grid.append(el('span'),el('input',{type:'radio',name:'target',checked:i===target,'aria-label':'New position '+i,onchange:()=>target=i}));if(i<env.transforms.length)grid.append(el('label',{class:'option'},el('input',{type:'radio',name:'moved',checked:i===moved,onchange:()=>moved=i}),i+': '+env.transforms[i].name),el('span'));}
 d.content.append(el('hr'),el('div',{class:'actions'},button('Cancel',()=>d.close()),button('OK',async()=>{
  const t=env.transforms[moved];
  if(target===0&&t.kind!=='openImage'){d.close();await message('Move transformation',"Cannot move '"+t.name+"' transformation to the beginnig.\nProject must begin with some opened image.");return;}
  if(moved===0&&env.transforms[1]?.kind!=='openImage'){d.close();await message('Move transformation',"Cannot move 'Open image' transformation to the new position.\nProject must begin with some opened image.");return;}
  if(moved!==target&&moved+1!==target){env.transforms.splice(moved,1);if(moved<target)target--;env.transforms.splice(target,0,t);env.transforms.forEach((t,i)=>t.rebuildSources(i));}
  d.close();
 })));d.show();
}
document.getElementById('open-image').addEventListener('change',e=>{const file=e.target.files[0];if(!file)return;guard('Error Loading Image',async()=>{const t=new Transformation('openImage',env);await loadimage(t,file);await storeFile(file.name,file);env.transforms.push(t);showTransformation(t);});e.target.value='';});
document.getElementById('open-project').addEventListener('change',e=>{const file=e.target.files[0];if(file)guard('Open project',()=>openProject(file));e.target.value='';});
document.addEventListener('keydown',e=>{if(closed||!e.ctrlKey||document.querySelector('dialog[open]'))return;const actions={o:()=>document.getElementById('open-image').click(),n:newProject,p:()=>document.getElementById('open-project').click(),s:()=>guard('Error saving project',()=>saveProject(false)),q:quit,r:()=>active&&guard('Error during recounting transformation.',()=>repaintAll(active.order))};if(actions[e.key.toLowerCase()]){e.preventDefault();actions[e.key.toLowerCase()]();}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('details'))for(const d of document.querySelectorAll('details[open]'))d.open=false;});
