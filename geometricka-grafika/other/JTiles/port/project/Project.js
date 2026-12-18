import {TilesModel} from '../model/TilesModel.js';
import {History} from './History.js';
import {HistoryItem} from './HistoryItem.js';
import {serialize,deserialize} from './Serialization.js';
import {ExportRasterSizeError} from '../gui/PaintPanel.js';
import {writeJTilesPNG} from '../PngWriter.js';
import {element,modal,message,showSaveErrorDialog,showOpenErrorDialog} from '../gui/Dialogs.js';
import {compileFileGlob,isFileGlob} from '../../../../../_runtime/swing-file-glob.mjs';
import {swingFileList} from '../../../../../_runtime/swing-file-list.mjs';
import {compareFileDetails,renderFileDetails} from '../../../../../_runtime/swing-file-details.mjs';
const sessionFiles=new Map(),sessionFolders=new Set(['']);
const localSources=new WeakMap();
const windowsFileNames=/^Win/i.test(globalThis.navigator?.platform??'');
const leaf=path=>path.slice(path.lastIndexOf('/')+1);
const parent=path=>path.slice(0,Math.max(0,path.lastIndexOf('/')));
const join=(folder,name)=>folder?folder+'/'+name:name;

function existingPath(entries,path){
  if(entries.has(path))return path;
  if(windowsFileNames){
    const lower=path.toLowerCase();
    return [...entries.keys()].find(candidate=>candidate.toLowerCase()===lower);
  }
}
function resolvePath(folder,draft,scoped=false){
  const path=windowsFileNames?draft.replaceAll('\\','/'):draft;
  if(scoped&&(path.startsWith('/')||windowsFileNames&&/^[a-z]:/i.test(path)))return null;
  const parts=path.startsWith('/')?[]:folder.split('/').filter(Boolean);
  for(const component of path.split('/')){
    if(component==='..'){
      if(scoped&&!parts.length)return null;
      parts.pop();
    }
    else if(component&&component!=='.')parts.push(component);
  }
  return parts.join('/');
}
function alternateFolderName(typed,original){
  const name=typed?.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
  if(name&&name!=='.'&&name!=='..'&&name!==original&&!name.includes('/')&&
      !(windowsFileNames&&/[\\<>:"|?*]/.test(name)))return name;
}
function nextFolderName(exists){
  const base=windowsFileNames?'New Folder':'NewFolder';
  let name=base;
  for(let i=windowsFileNames?2:1;exists(name)&&i<100;i++)name=windowsFileNames?`${base} (${i})`:`${base}.${i}`;
  return name;
}
function stage(path,file,source){
  for(let folder=parent(path);folder&&!sessionFolders.has(folder);folder=parent(folder))
    sessionFolders.add(folder);
  sessionFiles.set(existingPath(sessionFiles,path)??path,file);
  if(source)localSources.set(file,source);
}
function directoryEntries(folder,accepts){
  const visible=name=>windowsFileNames||!name.startsWith('.');
  const local=path=>path&&parent(path)===folder&&visible(leaf(path));
  const directories=[...sessionFolders].filter(local)
    .map(path=>({path,name:leaf(path),text:leaf(path),directory:true}));
  const files=[...sessionFiles].filter(([path])=>local(path)&&accepts(leaf(path)))
    .map(([path,file])=>({path,name:leaf(path),text:leaf(path),size:file.size,modified:file.lastModified,directory:false}));
  return [...directories,...files];
}

async function localFolder(root,path){
  if(path)for(const part of path.split('/'))root=await root.getDirectoryHandle(part);
  return root;
}
async function lookupLocal(lookup){
  try{return await lookup();}
  catch(error){
    if(!['NotFoundError','TypeMismatchError','TypeError'].includes(error.name))throw error;
  }
}
async function localEntries(folder,path){
  const entries=[];
  for await(const entry of folder.values()){
    if(!windowsFileNames&&entry.name.startsWith('.'))continue;
    const item={path:join(path,entry.name),name:entry.name,text:entry.name,directory:entry.kind==='directory'};
    if(!item.directory){
      const file=await lookupLocal(()=>entry.getFile());
      if(!file)continue;
      item.size=file.size;
      item.modified=file.lastModified;
    }
    entries.push(item);
  }
  return entries;
}

export class Project {
  static model=null;static changed=false;static name='';static history=new History();static onChange=()=>{};static backEnabled=false;static forwardEnabled=false;static exportEnabled=false;
  static getName(){return this.name;}static setName(name){this.name=name;}
  static isChanged(){return this.changed;}static setChanged(changed){this.changed=changed;this.onChange();}
  static setModel(m){this.setChanged(true);this.exportEnabled=true;this.model=m;this.history.clear(new HistoryItem('Nový model',m));this.onChange();}
  static getModel(){return this.model;}
  static setBFEnabled(){this.backEnabled=this.history.canGoBack();this.forwardEnabled=this.history.canGoForward();this.onChange();}
  static getNewModel(desc){this.setChanged(true);this.model=new TilesModel(this.model);this.history.change(new HistoryItem(desc,this.model));this.setBFEnabled();return this.model;}
  static back(){this.setChanged(true);const item=this.history.back();if(item!==null)this.model=item.model;this.setBFEnabled();return item;}
  static forward(){this.setChanged(true);const item=this.history.forward();if(item!==null)this.model=item.model;this.setBFEnabled();return item;}
  static canGoBack(){return this.history.canGoBack();}static canGoForward(){return this.history.canGoForward();}
  static async save(){
    const destination=await chooseDestination(this.getName()+'.jtp','.jtp');
    if(destination===null)return false;
    const model=this.model;
    try{
      await writeOutput(new Blob([serialize(model)],{type:'application/octet-stream'}),destination);
      if(this.model===model)this.setChanged(false);
      return true;
    }catch{await showSaveErrorDialog();return false;}
  }
  static async open(file){
    if(file===null){await showOpenErrorDialog();return false;}
    try{
      const source=file.kind==='file'?await file.getFile():file;
      const m=deserialize(await source.arrayBuffer());this.setModel(m);return true;
    }
    catch(error){if(error.message.startsWith('java.lang.ClassCastException'))throw error;await showOpenErrorDialog();return false;}
  }
  static openChooser(upload,open){return chooseFile('','.jtp',{upload,open});}
  static async export(panel){
    const destination=await chooseDestination('','.png');
    if(destination===null)return false;
    let scanlines;
    try{scanlines=panel.export(this.model);}
    catch(error){
      // The desktop reports the oversized raster to stderr before writing
      // any file. The project is still editable and can be saved as JTP.
      if(error instanceof ExportRasterSizeError){console.warn(error);return false;}
      throw error;
    }
    try {
      await writeOutput(writeJTilesPNG(scanlines),destination);
      return true;
    } catch {await showSaveErrorDialog();return false;}
  }
}
function destinationFileLists(dialog,input){
  const rowsPerColumn=6;
  const list=element('div',{id:'destination-files',class:'destination-files destination-list',ariaLabel:'Soubory'});
  const details=element('div',{id:'destination-details',class:'destination-files destination-details',ariaLabel:'Soubory'});
  const views=element('div',{class:'destination-views',role:'group',ariaLabel:'Zobrazení souborů'});
  const listButton=element('button',{type:'button',tabIndex:-1},'Seznam');
  const detailsButton=element('button',{type:'button',tabIndex:-1},'Podrobnosti');
  views.append(listButton,detailsButton);
  const header=element('div',{class:'destination-columns'});
  const columns=[['name','Název'],['size','Velikost'],['modified','Změněno']];
  const fontMeter=document.createElement('canvas').getContext('2d');
  list.style.setProperty('--file-rows',rowsPerColumn);
  let view='list',selection,entries=[],sort=[];
  const activeList=()=>view==='details'?details:list;
  const actions={
    onSelect:entry=>{selection=entry;if(!entry.directory)input.value=entry.name;},
    onApprove:()=>dialog.ok.click()
  };
  const listItems=swingFileList(list,{...actions,rowsPerColumn});
  const detailsItems=swingFileList(details,{...actions,renderOption:renderFileDetails,tableNavigation:true});
  const refresh=()=>{
    const showDetails=view==='details';
    list.hidden=showDetails;
    header.hidden=details.hidden=!showDetails;
    listButton.setAttribute('aria-pressed',String(!showDetails));
    detailsButton.setAttribute('aria-pressed',String(showDetails));
    const ordered=entries.slice().sort((a,b)=>compareFileDetails(a,b,sort));
    const index=ordered.findIndex(entry=>entry.path===selection?.path);
    if(showDetails){
      detailsItems.replace(ordered,index);
    }else{
      const {fontWeight,fontSize,fontFamily}=getComputedStyle(list);
      fontMeter.font=`${fontWeight} ${fontSize} ${fontFamily}`;
      const longest=ordered.reduce((width,{name})=>Math.max(width,fontMeter.measureText(name).width),0);
      list.style.setProperty('--file-column-width',`${Math.ceil(longest)+22}px`);
      listItems.replace(ordered,index);
    }
    for(const button of header.children){
      const direction=sort[0]?.column===button.dataset.column?sort[0].direction:0;
      button.dataset.direction=String(direction);
      if(direction)button.setAttribute('aria-description',direction>0?'Vzestupně':'Sestupně');
      else button.removeAttribute('aria-description');
    }
  };
  const changeView=next=>{
    if(view===next)return;
    view=next;
    selection=undefined;
    refresh();
  };
  listButton.onclick=()=>changeView('list');
  detailsButton.onclick=()=>changeView('details');
  for(const [column,label] of columns){
    const button=element('button',{type:'button',tabIndex:-1,ariaLabel:label},label);
    button.dataset.column=column;
    button.onclick=()=>{
      const direction=sort[0]?.column===column?-sort[0].direction:1;
      sort=[{column,direction},...sort.filter(key=>key.column!==column)];
      refresh();
    };
    header.append(button);
  }
  dialog.body.append(views,header,list,details);
  input.addEventListener('input',()=>{
    selection=undefined;
    listItems.clearSelection();
    detailsItems.clearSelection();
  });
  return {
    selection:()=>selection,
    show(next,selectedPath){
      entries=next;
      selection=entries.find(entry=>entry.path===selectedPath);
      refresh();
    },
    focus:()=>activeList().focus(),
    editFolderName(complete){
      const row=activeList().querySelector('[aria-selected=true]');
      const editor=element('input',{type:'text',value:selection.name,class:'destination-name-editor',
        'aria-label':'Název složky'});
      (row.querySelector('.file-name')??row).replaceChildren(editor);
      let editing=true;
      const finish=(commit,restoreFocus=false)=>{
        if(!editing||!dialog.dialog.open)return;
        editing=false;
        complete(commit?editor.value:null,restoreFocus);
      };
      editor.addEventListener('blur',()=>queueMicrotask(()=>finish(true)));
      editor.onclick=editor.ondblclick=event=>event.stopPropagation();
      editor.onkeydown=event=>{
        event.stopPropagation();
        if(event.isComposing||!['Enter','Escape'].includes(event.key))return;
        event.preventDefault();
        finish(event.key==='Enter',true);
      };
      editor.focus();editor.select();
    }
  };
}
async function chooseFile(initial,extension,{upload,open}={}){
  const title=upload?'Otevřít':'Uložit';
  const d=modal(title),input=element('input',{type:'text',id:upload?'open-filename':'save-filename',value:initial});
  d.dialog.setAttribute('aria-label',title);
  d.dialog.classList.add('destination-dialog');
  let current='';
  const location=element('output',{'aria-label':'Složka'},'Domů');
  const up=element('button',{type:'button',tabIndex:-1,disabled:true,onclick:()=>navigate(parent(current))},'O úroveň výš');
  const homeButton=element('button',{type:'button',tabIndex:-1,onclick:()=>navigate('')},'Domů');
  const newFolder=element('button',{type:'button',tabIndex:-1},'Nová složka');
  const navigation=element('div',{class:'destination-navigation'});
  navigation.append(location,up,homeButton,newFolder);
  d.body.append(navigation);
  const files=destinationFileLists(d,input);
  const type=element('select',{id:'destination-type'});
  type.add(new Option('jTiles projekt (*'+extension+')','default'));
  const globOption=new Option('','glob');
  d.body.append(element('label',{htmlFor:input.id},'Název souboru:'),input,
    element('label',{htmlFor:type.id},'Typ souboru:'),type);
  d.ok.textContent=upload?'Otevřít':'Uložit';
  let localRoot,localItems=[],reading=0,pendingFolder,folderWrite;
  const chooserError=upload?showOpenErrorDialog:showSaveErrorDialog;
  const sessionLocation=upload?'Soubory relace':'Stažení';
  const status=element('output',{id:upload?'destination-input':'destination-output',
    'aria-label':upload?'Zdroj projektů':'Cíl uložení'},sessionLocation);
  const useSession=element('button',{type:'button',id:'destination-use-session',hidden:true,onclick:()=>detachLocal()},
    upload?'Použít soubory relace':'Použít stažení');
  if(typeof window.showDirectoryPicker==='function'){
    const pick=element('button',{type:'button',onclick:async()=>{
      const id=++reading;
      pick.disabled=true;
      try{
        const selected=await window.showDirectoryPicker(upload
          ? {id:'jtiles-input',mode:'read'} : {id:'jtiles-output',mode:'readwrite'});
        const entries=await localEntries(selected,'');
        if(!isCurrentRequest(id))return;
        localRoot=selected;
        localItems=entries;
        status.value=localRoot.name;
        useSession.hidden=false;
        newFolder.disabled=Boolean(upload);
        resetGlob();
        showFolder('');
      }catch(error){
        if(error.name!=='AbortError'&&isCurrentRequest(id))await chooserError();
      }finally{
        pick.disabled=false;
        if(isCurrentRequest(id))input.focus();
      }
    }},upload?'Otevřít místní složku...':'Vybrat místní složku...');
    const inputLocation=element('div',{class:'destination-navigation'});
    inputLocation.append(pick,status,useSession);
    d.body.append(inputLocation);
  }
  const home=upload?.parentElement;
  const receive=()=>{
    const file=upload.files[0];
    upload.value='';
    if(!file)return;
    stage(join(current,file.name),file);
    open(file);
    d.finish(true);
  };
  if(upload){
    upload.addEventListener('change',receive);
    d.body.append(element('button',{type:'button',onclick:()=>upload.click()},'Procházet...'),upload);
    const folderPicker=element('input',{type:'file',hidden:true,webkitdirectory:true,'aria-label':'Přidat složku'});
    if('webkitdirectory' in folderPicker){
      folderPicker.onchange=()=>{
        if(localRoot)detachLocal();
        for(const file of folderPicker.files)stage(resolvePath(current,file.webkitRelativePath),file);
        folderPicker.value='';
        refresh();
        input.focus();
      };
      d.body.append(element('button',{type:'button',onclick:()=>folderPicker.click()},'Přidat složku...'),folderPicker);
    }
  }
  let glob;
  const refresh=selection=>{
    const accepts=type.value==='glob'?glob:name=>name.endsWith(extension);
    const entries=localRoot?localItems.filter(entry=>entry.directory||accepts(entry.name)):directoryEntries(current,accepts);
    files.show(entries,selection);
  };
  const existingEntry=path=>existingPath(sessionFolders,path)??existingPath(sessionFiles,path);
  newFolder.onclick=async()=>{
    if(localRoot){await createLocalFolder();return;}
    const containingFolder=current;
    let path=join(containingFolder,nextFolderName(name=>existingEntry(join(containingFolder,name))!==undefined));
    if(existingEntry(path)!==undefined){
      await message(`Directory already exists: ${path}`,'Error creating new folder');
      return;
    }
    sessionFolders.add(path);
    refresh(path);
    files.editFolderName(async(typed,restoreFocus)=>{
      const name=alternateFolderName(typed,leaf(path));
      if(name){
        const destination=join(containingFolder,name),existing=existingEntry(destination);
        if(existing!==undefined&&existing!==path){
          await message(`Cannot rename ${leaf(path)}: A file with the name you specified already exists. Specify a different file name.`,
            'Error Renaming File or Folder');
        }else{
          sessionFolders.delete(path);
          sessionFolders.add(destination);
          path=destination;
        }
      }
      refresh(current===containingFolder?path:undefined);
      if(restoreFocus&&d.dialog.open)files.focus();
    });
  };
  const showFolder=folder=>{
    current=folder;
    location.value=folder||'Domů';
    up.disabled=!folder;
    refresh();
  };
  const isCurrentRequest=id=>d.dialog.open&&reading===id;
  const createLocalFolder=async()=>{
    const root=localRoot,containingFolder=current;
    const id=++reading;
    newFolder.disabled=true;
    try{
      const folder=await localFolder(root,containingFolder);
      const entries=await localEntries(folder,containingFolder);
      if(!isCurrentRequest(id))return;
      const paths=new Set(entries.map(entry=>entry.path));
      const exists=name=>existingPath(paths,join(containingFolder,name))!==undefined;
      const name=nextFolderName(exists),path=join(containingFolder,name);
      if(exists(name)){
        await message(`Directory already exists: ${path}`,'Error creating new folder');
        return;
      }
      // The browser can create a directory but cannot atomically rename a
      // host directory. Keep the default name in the list while it is edited.
      localItems=[...entries,{path,name,text:name,directory:true}];
      refresh(path);
      const complete=(typed,restoreFocus)=>{
        if(pendingFolder!==complete)return;
        pendingFolder=undefined;
        folderWrite=(async()=>{
          const alternate=alternateFolderName(typed,name);
          const conflict=alternate&&(await lookupLocal(()=>folder.getDirectoryHandle(alternate))||
            await lookupLocal(()=>folder.getFileHandle(alternate)));
          const finalName=alternate&&!conflict?alternate:name;
          await folder.getDirectoryHandle(finalName,{create:true});
          if(conflict&&d.dialog.open)
            await message(`Cannot rename ${name}: A file with the name you specified already exists. Specify a different file name.`,
              'Error Renaming File or Folder');
          const updated=await localEntries(folder,containingFolder);
          if(d.dialog.open&&localRoot===root&&current===containingFolder){
            localItems=updated;
            refresh(join(containingFolder,finalName));
            if(restoreFocus)files.focus();
          }
        })().catch(async()=>{
          if(!d.dialog.open)return;
          if(localRoot===root&&current===containingFolder){localItems=entries;refresh();}
          await chooserError();
        }).finally(()=>{
          newFolder.disabled=Boolean(upload&&localRoot);
          folderWrite=undefined;
        });
        return folderWrite;
      };
      pendingFolder=complete;
      files.editFolderName(complete);
    }catch{if(isCurrentRequest(id))await chooserError();}
    finally{if(!pendingFolder)newFolder.disabled=Boolean(upload&&localRoot);}
  };
  const navigate=async folder=>{
    if(!localRoot){showFolder(folder);return;}
    const id=++reading;
    try{
      await folderWrite;
      const entries=await localEntries(await localFolder(localRoot,folder),folder);
      if(!isCurrentRequest(id))return;
      localItems=entries;
      showFolder(folder);
    }catch{if(isCurrentRequest(id))await chooserError();}
  };
  const detachLocal=()=>{
    reading++;
    localRoot=undefined;
    status.value=sessionLocation;
    useSession.hidden=true;
    newFolder.disabled=false;
    resetGlob();
    showFolder('');
    input.focus();
  };
  const resetGlob=()=>{
    if(type.value!=='glob')return;
    type.value='default';
    globOption.remove();
    refresh();
  };
  type.addEventListener('change',()=>refresh());
  refresh();
  let filename;
  const approveLocal=async path=>{
    const id=++reading;
    const root=localRoot;
    let file;
    try{
      await folderWrite;
      const parentPath=parent(path);
      const folder=await lookupLocal(()=>localFolder(root,parentPath));
      const directory=!path?root:folder&&await lookupLocal(()=>folder.getDirectoryHandle(leaf(path)));
      if(directory){
        const entries=await localEntries(directory,path);
        if(isCurrentRequest(id)){localItems=entries;showFolder(path);}
        return;
      }
      const handle=folder&&await lookupLocal(()=>folder.getFileHandle(leaf(path)));
      if(!handle&&folder&&isFileGlob(leaf(path),windowsFileNames)){
        const match=compileFileGlob(leaf(path),windowsFileNames);
        if(match){
          const entries=await localEntries(folder,parentPath);
          if(!isCurrentRequest(id))return;
          localItems=entries;
          applyGlob(leaf(path),match);
          showFolder(parentPath);
          return;
        }
      }
      if(upload&&handle){
        file=await handle.getFile();
        if(isCurrentRequest(id))stage(path,file,handle);
      }
    }catch{file=undefined;}
    if(!isCurrentRequest(id))return;
    filename=path;
    d.finish(true);
    if(open)open(file??null);
  };
  const applyGlob=(pattern,match)=>{
    glob=match;
    globOption.textContent=pattern;
    type.add(globOption);
    type.value='glob';
  };
  d.validate=()=>{
    // Swing approves the right-trimmed name, keeping both leading spaces
    // and the on-screen draft. The application adds its suffix afterward.
    const draft=input.value.replace(/[\x00-\x20]+$/,'');
    const selected=files.selection();
    if(selected?.directory){navigate(selected.path);return false;}
    if(!draft){resetGlob();input.focus();return false;}
    const path=resolvePath(current,draft,Boolean(localRoot));
    if(path===null){chooserError().then(()=>input.focus());return false;}
    if(localRoot){approveLocal(path);return false;}
    const folder=existingPath(sessionFolders,path);
    if(folder!==undefined){navigate(folder);return false;}
    const containingFolder=existingPath(sessionFolders,parent(path));
    filename=join(containingFolder??parent(path),leaf(path));
    const existing=existingPath(sessionFiles,filename);
    const pattern=leaf(filename);
    if(existing===undefined&&containingFolder!==undefined&&isFileGlob(pattern,windowsFileNames)){
      const match=compileFileGlob(pattern,windowsFileNames);
      if(match){
        applyGlob(pattern,match);
        navigate(containingFolder);
        return false;
      }
    }
    resetGlob();
    if(open){
      const file=sessionFiles.get(existing);
      open(localSources.get(file)??file??null);
    }
    return true;
  };
  const approved=await d.show(input);
  await pendingFolder?.(null,false);
  await folderWrite;
  if(upload){
    upload.removeEventListener('change',receive);
    home.append(upload);
  }
  if(!approved)return null;
  return upload?filename:{filename,directory:localRoot};
}
async function chooseDestination(initial,extension){
  const choice=await chooseFile(initial,extension);
  if(choice===null)return null;
  let {filename,directory}=choice;
  if(!filename.endsWith(extension))filename+=extension;
  let exists;
  try{
    if(directory){
      directory=await localFolder(directory,parent(filename));
      try{await directory.getFileHandle(leaf(filename));exists=true;}
      catch(error){
        // A directory with the final name also reaches Swing's overwrite dialog.
        if(error.name!=='NotFoundError'&&error.name!=='TypeMismatchError')throw error;
        exists=error.name==='TypeMismatchError';
      }
    }else{
      if(!sessionFolders.has(parent(filename)))throw Error('Missing output folder');
      const existing=existingPath(sessionFiles,filename);
      exists=existing!==undefined;
      filename=existing??filename;
    }
  }catch{await showSaveErrorDialog();return null;}
  const destination={filename,directory};
  if(!exists)return destination;

  const prompt=modal('Uložit',{columns:1,cancel:false,escape:false,optionPane:true});
  prompt.body.append(element('div',{class:'message'},"Soubor '"+filename+"' existuje, přepsat?"));
  prompt.buttons.append(element('button',{type:'button',onclick:()=>prompt.finish(false)},'Zrušit'));
  // The original checks only CANCEL_OPTION. Closing the option pane
  // returns CLOSED_OPTION and the save proceeds.
  prompt.dialog.querySelector('.close').onclick=()=>prompt.finish(true);
  prompt.dialog.addEventListener('cancel',()=>prompt.finish(true));
  return await prompt.show()?destination:null;
}
async function writeOutput(blob,{filename,directory}){
  const name=leaf(filename);
  let handle;
  if(directory){
    handle=await directory.getFileHandle(name,{create:true});
    await blob.stream().pipeTo(await handle.createWritable());
  }else{
    const url=URL.createObjectURL(blob),a=element('a',{href:url,download:name});
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  stage(filename,new File([blob],name,{type:blob.type}),handle);
}
