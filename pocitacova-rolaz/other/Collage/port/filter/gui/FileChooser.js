import {element,button,dialog,message} from './Dialogs.js';
import {swingFileList} from '../../../../../../_runtime/swing-file-list.mjs';
import {compareFileDetails,renderFileDetails} from '../../../../../../_runtime/swing-file-details.mjs';
import {compileFileGlob,isFileGlob} from '../../../../../../_runtime/swing-file-glob.mjs';
import {encodeImageIoJpeg,encodePng} from './RasterExport.js';
export {decodeImage} from './ImageIOImport.js';
export function encodeBmp(pic){const stride=(pic.width*3+3)&~3,buffer=new ArrayBuffer(54+stride*pic.height),v=new DataView(buffer);v.setUint16(0,0x4d42,true);v.setUint32(2,buffer.byteLength,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,pic.width,true);v.setInt32(22,pic.height,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,stride*pic.height,true);for(let y=0;y<pic.height;y++)for(let x=0;x<pic.width;x++){const i=(y*pic.width+x)*3,o=54+(pic.height-1-y)*stride+x*3;v.setUint8(o,pic.data[i+2]);v.setUint8(o+1,pic.data[i+1]);v.setUint8(o+2,pic.data[i]);}return new Blob([buffer],{type:'image/bmp'});}
export function download(blob,name){const url=URL.createObjectURL(blob),a=element('a',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}

const windowsFileNames=/^Win/i.test(globalThis.navigator?.platform??'');
const trimDraft=value=>value.replace(/[\x00-\x20]+$/,'');
const chooserStates=new WeakMap();
const childPath=(directory,name)=>directory?`${directory}/${name}`:name;
const parentPath=path=>path.slice(0,Math.max(0,path.lastIndexOf('/')));
const basename=path=>path.split('/').pop();

function chooserState(main){
 let state=chooserStates.get(main);
 if(!state){
  const files=new Map(main.manifest.images.map(name=>{
   const {size,modified}=main.manifest.imageMetadata[name];
   const path='img/'+name;
   return [path,{name,text:name,path,directory:false,size,modified:Date.parse(modified)}];
  }));
  const folders=new Map([['',{directory:true,path:''}],['img',{name:'img',text:'img',directory:true,path:'img'}]]);
  state={directory:'img',folders,files,view:'list',sort:[]};
  chooserStates.set(main,state);
 }
 return state;
}

function lookup(entries,path){
 if(entries.has(path))return entries.get(path);
 if(windowsFileNames){
  const lower=path.toLowerCase();
  return [...entries.values()].find(entry=>entry.path.toLowerCase()===lower);
 }
}

function rememberFile(state,path,blob,handle){
 for(let folder=parentPath(path);!lookup(state.folders,folder);folder=parentPath(folder)){
  const name=basename(folder);
  state.folders.set(folder,{name,text:name,path:folder,directory:true});
 }
 const name=basename(path);
 state.files.set(path,{name,text:name,path,directory:false,size:blob.size,
  modified:blob.lastModified??Date.now(),blob,handle});
}

function resolvePath(directory,draft){
 const value=windowsFileNames?draft.replaceAll('\\','/'):draft;
 const absolute=value.startsWith('/')||value.startsWith('img/')&&directory==='img';
 const segments=absolute||!directory?[]:directory.split('/');
 for(const segment of value.split('/')){
  if(segment==='..')segments.pop();
  else if(segment&&segment!=='.')segments.push(segment);
 }
 return segments.join('/');
}

async function localFolder(destination,path){
 let {directory,base}=destination;
 if(path===base)return directory;
 const prefix=base?base+'/':'';
 if(!path.startsWith(prefix))throw Error('Path outside the selected folder');
 for(const part of path.slice(prefix.length).split('/'))directory=await directory.getDirectoryHandle(part);
 return directory;
}

async function existingLocal(find){
 try{return await find();}
 catch(error){
  if(!['NotFoundError','TypeMismatchError','TypeError'].includes(error.name))throw error;
 }
}

async function localContents(folder,path){
 const contents=[];
 for await(const entry of folder.values()){
  if(!windowsFileNames&&entry.name.startsWith('.'))continue;
  const item={path:childPath(path,entry.name),name:entry.name,text:entry.name,directory:entry.kind==='directory'};
  if(!item.directory){
   const file=await existingLocal(()=>entry.getFile());
   if(!file)continue;
   item.size=file.size;
   item.modified=file.lastModified;
  }
  contents.push(item);
 }
 return contents;
}

const validFolderName=text=>text&&text!=='.'&&text!=='..'&&!text.includes('/')&&(!windowsFileNames||!text.includes('\\'));

async function writeLocal(destination,path,blob){
 const directory=await localFolder(destination,parentPath(path));
 const handle=await directory.getFileHandle(basename(path),{create:true});
 await blob.stream().pipeTo(await handle.createWritable());
 return handle;
}

function folderLocation(state,name,isOpen,listing,open=false){
 const label=element('output',{ariaLabel:open?'Open folder':'Save destination'});
 const refresh=()=>{
  const workspace=state.workspace;
  const showFolder=workspace&&(open||workspace.writable);
  label.value=showFolder?workspace.directory.name:open?'Session files':'Downloads';
  fallback.textContent=open||!workspace?.writable?'Use session files':'Use downloads';
  fallback.hidden=!workspace;
 };
 const fallback=button(open?'Use session files':'Use downloads',()=>{
  state.workspace=undefined;
  if(!lookup(state.folders,state.directory))state.directory='img';
  listing.show();
  refresh();
  name.focus();
 });
 const pick=button(open?'Open local folder...':'Choose save folder...',async()=>{
  pick.disabled=true;
  try{
   const directory=await window.showDirectoryPicker(open
    ?{id:'collage-input',mode:'read'}:{id:'collage-output',mode:'readwrite'});
   if(!isOpen())return;
   const previous=state.workspace,selected={directory,base:state.directory,writable:!open};
   state.workspace=selected;
   if(!await listing.show()&&state.workspace===selected){
    state.workspace=previous;
    if(isOpen())await listing.show();
   }
   refresh();
  }catch(error){
   if(error.name!=='AbortError'&&isOpen())await message("Can't open the selected folder");
  }finally{
   pick.disabled=false;
   if(isOpen())name.focus();
  }
 });
 refresh();
 return element('div',{class:'fileDestination'},[pick,label,fallback]);
}

function chooserFiles(list,format,name,state,approve,accepts,title){
 const views=element('div',{class:'fileViews'});
 const location=element('span',{class:'fileLocation'});
 const root=()=>state.workspace?.base??'';
 const goUp=()=>{if(state.directory!==root())return navigate(parentPath(state.directory));};
 const up=button('↑',goUp,{ariaLabel:'Up One Level',title:'Up One Level',tabIndex:-1});
 const home=button('⌂',()=>navigate(state.workspace?.base??'img'),{ariaLabel:'Home',title:'Home',tabIndex:-1});
 const create=button('+',()=>createFolder(),{ariaLabel:'Create New Folder',title:'Create New Folder',tabIndex:-1});
 const toolbar=element('div',{class:'fileToolbar'},[location,element('div',{class:'fileViews'},[up,home,create]),views]);
 const columns=element('div',{class:'fileColumns'});
 const pane=element('div',{class:'filePane'},[columns,list]);
 const rowsPerColumn=6;
 const fontMeter=document.createElement('canvas').getContext('2d');
 list.style.setProperty('--file-rows',rowsPerColumn);
 let selected,editing,localItems=[],revision=0,localEdit;
 const options=swingFileList(list,{
  renderOption:(option,file)=>{
   if(state.view==='details')renderFileDetails(option,file);
   else option.textContent=file.text;
   if(file.directory)option.classList.add('fileDirectory');
   if(editing===file.path){
    const editor=element('input',{type:'text',value:file.name,ariaLabel:'Folder name'});
    option.setAttribute('aria-label',file.name);
    const finish=rename=>{
     if(editing!==file.path)return;
     editing=undefined;
     const text=rename?trimDraft(editor.value):'';
     if(localEdit){finishLocalEdit(text);return;}
     const path=childPath(state.directory,text);
     if(validFolderName(text)&&!lookup(state.folders,path)&&!lookup(state.files,path)){
      state.folders.delete(file.path);
      state.folders.set(path,{...file,name:text,text,path});
      selected=text;
     }
     refresh(true);
    };
    editor.addEventListener('keydown',event=>{
     event.stopPropagation();
     if(event.key!=='Enter'&&event.key!=='Escape')return;
     event.preventDefault();
     finish(event.key==='Enter');
     list.focus();
    });
    editor.addEventListener('click',event=>event.stopPropagation());
    editor.addEventListener('blur',()=>finish(true));
    if(state.view==='details')option.querySelector('.file-name').replaceChildren(editor);
    else option.replaceChildren(editor);
    queueMicrotask(()=>{if(editor.isConnected){editor.focus();editor.select();}});
   }
  },
  onSelect:file=>{
   selected=file.name;
   if(!file.directory)name.value=file.name;
  },
  onApprove:file=>file?.directory?navigate(file.path):approve(),
  onParent:goUp
 });
 const globOption=element('option',{value:'glob'});
 let glob,previousFilter;
 const refresh=(retainSelection=false)=>{
  const match=format.value==='glob'?glob:file=>accepts(file,format.value);
  const entries=state.workspace?localItems:[...state.folders.values(),...state.files.values()];
  const visible=entries
   .filter(file=>file.path&&parentPath(file.path)===state.directory&&(file.directory||match(file.name)))
   .sort((a,b)=>compareFileDetails(a,b,state.sort));
  location.textContent=title+': Collage'+(state.directory?' / '+state.directory.replaceAll('/',' / '):'');
  up.disabled=state.directory===root();
  create.disabled=Boolean(state.workspace&&!state.workspace.writable);
  const details=state.view==='details';
  pane.dataset.view=state.view;
  columns.hidden=!details;
  options.setTableNavigation(details);
  options.setRowsPerColumn(details?0:rowsPerColumn);
  if(!details){
   const {fontWeight,fontSize,fontFamily}=getComputedStyle(list);
   fontMeter.font=`${fontWeight} ${fontSize} ${fontFamily}`;
   const width=visible.reduce((widest,file)=>Math.max(widest,fontMeter.measureText(file.name).width),0);
   list.style.setProperty('--file-column-width',`${Math.ceil(width)+22}px`);
  }
  for(const control of views.children)control.setAttribute('aria-pressed',String(control.dataset.view===state.view));
  for(const control of columns.children){
   const primary=state.sort[0];
   const direction=primary?.column===control.dataset.sort?primary.direction:0;
   control.dataset.direction=direction;
   if(direction)control.setAttribute('aria-description',direction>0?'Ascending':'Descending');
   else control.removeAttribute('aria-description');
  }
  const index=retainSelection?visible.findIndex(file=>file.name===selected):-1;
  selected=visible[index]?.name;
  options.replace(visible,index);
 };
 const navigate=path=>{
  if(state.workspace)return showLocal(path);
  if(state.directory===path)return;
  state.directory=path;
  refresh();
 };
 const isCurrent=(id,destination)=>list.isConnected&&revision===id&&state.workspace===destination;
 const showLocal=async(path,id=++revision,destination=state.workspace)=>{
  try{
   await state.folderWrite;
   const folder=await localFolder(destination,path);
   const entries=await localContents(folder,path);
   if(!isCurrent(id,destination))return false;
   state.directory=path;
   localItems=entries;
   refresh();
   return true;
  }catch{
   if(isCurrent(id,destination))await message("Can't open the selected folder");
   return false;
  }
 };
 const createFolder=async()=>{
  if(editing)return;
  const destination=state.workspace,containing=state.directory,id=++revision;
  if(destination&&!destination.writable)return;
  let directory;
  if(destination){
   try{
    await state.folderWrite;
    directory=await localFolder(destination,containing);
    const entries=await localContents(directory,containing);
    if(!isCurrent(id,destination))return;
    localItems=entries;
   }catch{
    if(isCurrent(id,destination))await message("Can't create a folder here");
    return;
   }
  }
  const base=windowsFileNames?'New Folder':'NewFolder';
  let filename=base,path=childPath(containing,filename),count=1;
  const exists=candidate=>destination?localItems.some(file=>windowsFileNames
   ? file.path.toLowerCase()===candidate.toLowerCase():file.path===candidate)
   :lookup(state.folders,candidate)||lookup(state.files,candidate);
  while(exists(path)){
   count++;
   filename=windowsFileNames?`${base} (${count})`:`${base}.${count-1}`;
   path=childPath(containing,filename);
  }
  const entry={name:filename,text:filename,path,directory:true,modified:Date.now()};
  if(directory){
   localItems.push(entry);
   localEdit={directory,destination,containing,entry};
  }else state.folders.set(path,entry);
  editing=path;
  selected=filename;
  refresh(true);
 };
 const finishLocalEdit=text=>{
  if(!localEdit)return;
  const {directory,destination,containing,entry}=localEdit;
  localEdit=undefined;
  editing=undefined;
  const write=(async()=>{
   const conflict=validFolderName(text)&&(await existingLocal(()=>directory.getDirectoryHandle(text))||
    await existingLocal(()=>directory.getFileHandle(text)));
   const filename=validFolderName(text)&&!conflict?text:entry.name;
   await directory.getDirectoryHandle(filename,{create:true});
   const entries=await localContents(directory,containing);
   if(list.isConnected&&destination===state.workspace&&containing===state.directory){
    localItems=entries;
    selected=filename;
    refresh(true);
   }
  })().catch(async()=>{
   if(!list.isConnected||destination!==state.workspace||containing!==state.directory)return;
   localItems=localItems.filter(item=>item!==entry);
   refresh();
   await message("Can't create a folder here");
  }).finally(()=>{if(state.folderWrite===write)state.folderWrite=undefined;});
  state.folderWrite=write;
  return write;
 };
 for(const [view,label] of [['list','List'],['details','Details']]){
  const control=element('button',{type:'button',tabIndex:-1,text:label,onclick:()=>{
   if(state.view===view)return;
   state.view=view;
   refresh();
  }});
  control.dataset.view=view;
  views.append(control);
 }
 for(const [column,label] of [['name','Name'],['size','Size'],['modified','Modified']]){
  const control=element('button',{type:'button',tabIndex:-1,text:label,onclick:()=>{
   const direction=state.sort[0]?.column===column?-state.sort[0].direction:1;
   state.sort=[{column,direction},...state.sort.filter(key=>key.column!==column)];
   refresh(true);
  }});
  control.dataset.sort=column;
  columns.append(control);
 }
 format.addEventListener('change',()=>refresh());
 const setGlob=(pattern,match)=>{
  if(format.value!=='glob')previousFilter=format.value;
  glob=match;
  globOption.textContent=pattern;
  format.append(globOption);
  format.value='glob';
  refresh();
 };
 const targetLocal=async(draft,path,resetGlob)=>{
  const id=++revision,destination=state.workspace;
  try{
   await state.folderWrite;
   if(path===destination.base){await showLocal(path,id,destination);return;}
   const folderPath=parentPath(path);
   const parent=await existingLocal(()=>localFolder(destination,folderPath));
   const folder=parent&&await existingLocal(()=>parent.getDirectoryHandle(basename(path)));
   if(folder){await showLocal(path,id,destination);return;}
   const handle=parent&&await existingLocal(()=>parent.getFileHandle(basename(path)));
   if(!handle&&parent&&isFileGlob(draft,windowsFileNames)){
    const pattern=basename(path),match=compileFileGlob(pattern,windowsFileNames);
    if(match){
     if(await showLocal(folderPath,id,destination))setGlob(pattern,match);
     return;
    }
   }
   if(!isCurrent(id,destination))return;
   resetGlob();
   if(parent)state.directory=folderPath;
   return {file:handle?{handle}:undefined,parent,path};
  }catch{
   if(isCurrent(id,destination))return {path};
  }
 };
 return {
  toolbar,pane,
  close:()=>finishLocalEdit(''),
  show(){
   if(state.workspace)return showLocal(state.directory);
   revision++;
   localItems=[];
   refresh();
  },
  target(draft){
   const path=resolvePath(state.directory,draft);
   if(state.workspace)return targetLocal(draft,path,()=>this.resetGlob());
   const folder=lookup(state.folders,path);
   if(folder){
    navigate(folder.path);
    return;
   }
   const file=lookup(state.files,path);
   const parent=lookup(state.folders,parentPath(path));
   if(!file&&this.applyGlob(draft,path,parent))return;
   this.resetGlob();
   if(parent)navigate(parent.path);
   return {file,parent,path:file?.path??(parent?childPath(parent.path,basename(path)):path)};
  },
  applyGlob(draft,path,parent){
   if(!isFileGlob(draft,windowsFileNames))return false;
   const pattern=basename(path);
   const match=compileFileGlob(pattern,windowsFileNames);
   if(!match)return false;
   if(parent)navigate(parent.path);
   setGlob(pattern,match);
   return true;
  },
  resetGlob(){
   if(previousFilter===undefined)return;
   if(format.value==='glob'){
    format.value=previousFilter;
    globOption.remove();
    refresh();
   }
   previousFilter=undefined;
  }
 };
}

export function openChooser(main){
 const state=chooserState(main);
 const name=element('input',{type:'text',ariaLabel:'File Name:',autofocus:true});
 const list=element('div',{id:'collage-open-files',class:'fileList',ariaLabel:'Images'});
 let d;
 const approve=async()=>{
  const draft=trimDraft(name.value);
  if(!draft){listing.resetGlob();return;}
  const target=await listing.target(draft);
  if(!target||!d.dlg.open)return;
  const {path,file}=target;
  d.close();
  return main.loadPicture(path,async()=>{
   if(!file)throw Error();
   if(file.handle){
    const source=await file.handle.getFile();
    rememberFile(state,path,source,file.handle);
    return source;
   }
   if(file.blob)return file.blob;
   const response=await fetch('app/'+path);
   if(!response.ok)throw Error();
   return response.blob();
  });
 };
 const format=element('select',{ariaLabel:'Files of Type:'},[
  element('option',{text:'Images (*.bmp, *.png, *.jpg)',value:'images'}),
  element('option',{text:'All Files',value:'all'})
 ]);
 const listing=chooserFiles(list,format,name,state,approve,
  (file,value)=>value==='all'||/\.(bmp|png|jpg)$/i.test(file),'Look In');
 const body=element('form',{class:'fileBody',onsubmit:event=>{event.preventDefault();approve();}},[
  listing.toolbar,listing.pane,
  element('div',{class:'formRow'},[element('label',{text:'File Name:'}),name]),
  element('div',{class:'formRow'},[
   element('label',{text:'Files of Type:'}),format
  ]),
  ...(typeof window.showDirectoryPicker==='function'?[folderLocation(state,name,()=>d.dlg.open,listing,true)]:[]),
  element('div',{class:'buttons'},[
   element('button',{type:'submit',text:'Open'}),
   button('Cancel',()=>d.close()),
   button('Browse...',()=>{
    main.fileInput.accept=format.value==='images'?'.bmp,.png,.jpg':'';
    d.close();
    main.fileInput.click();
   })
  ])
 ]);
 d=dialog('Open',body,listing.close);
 listing.show();
}
export function saveChooser(main){
 const pic=main.selected.getPicture();
 const state=chooserState(main);
 if(state.saving)return;
 const name=element('input',{type:'text',ariaLabel:'File Name:',autofocus:true});
 const list=element('div',{id:'collage-save-files',class:'fileList',ariaLabel:'Files'});
 const format=element('select',{ariaLabel:'Files of Type:'},[['All Files',''],['Png image (*.png)','png'],['Bitmap (*.bmp)','bmp'],['Jpeg image (*.jpg)','jpg']].map(([text,value])=>element('option',{text,value})));
 let d;
 const save=async()=>{
  if(state.saving)return;
  const filename=trimDraft(name.value);
  if(!filename){listing.resetGlob();name.focus();return;}
  const target=await listing.target(filename);
  if(!target||!d.dlg.open||state.saving)return;
  const destination=state.workspace?.writable?state.workspace:undefined;
  if(!destination)d.close();
  state.saving=true;
  try{
   // The original chooses a writer by looking for its wildcard in the description.
   const description=format.selectedOptions[0].textContent;
   const ext=['png','jpg','bmp'].find(extension=>description.includes('*.'+extension));
   if(ext){
    if(!destination&&!target.parent)throw Error();
    const file=target.path.toLowerCase().endsWith(ext)?target.path:target.path+'.'+ext;
    const blob=ext==='bmp'?encodeBmp(pic):ext==='jpg'?encodeImageIoJpeg(pic):encodePng(pic);
    if(!blob)throw Error();
    // Swing's suffix test does not require a dot. An image MIME type would
    // make Chromium add an extension when the chosen basename has none.
    const name=basename(file);
    const path=lookup(state.files,file)?.path??file;
    let handle;
    if(destination){
     handle=await writeLocal(destination,path,blob);
     state.directory=parentPath(path);
    }else{
     if(lookup(state.folders,path))throw Error();
     download(name.lastIndexOf('.')>0?blob:blob.slice(0,blob.size,'application/octet-stream'),name);
    }
    rememberFile(state,path,blob,handle);
   }
  }catch{
   if(destination&&d.dlg.open)d.close();
   await message('Can\'t save file ("'+target.path+'")');
  }finally{
   if(destination&&d.dlg.open)d.close();
   state.saving=false;
  }
 };
 const listing=chooserFiles(list,format,name,state,save,
  (file,value)=>!value||file.toLowerCase().endsWith('.'+value),'Save In');
 const body=element('form',{class:'fileBody',onsubmit:event=>{event.preventDefault();save();}},[
  listing.toolbar,listing.pane,
  element('div',{class:'formRow'},[element('label',{text:'File Name:'}),name]),
  element('div',{class:'formRow'},[element('label',{text:'Files of Type:'}),format]),
  ...(typeof window.showDirectoryPicker==='function'?[folderLocation(state,name,()=>d.dlg.open,listing)]:[]),
  element('div',{class:'buttons'},[element('button',{type:'submit',text:'Save'}),button('Cancel',()=>d.close())])
 ]);
 d=dialog('Save',body,listing.close);
 listing.show();
}
