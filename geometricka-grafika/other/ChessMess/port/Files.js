import {encodeText} from './Delphi.js';
import {compileFileGlob,isFileGlob} from '../../../../_runtime/swing-file-glob.mjs';
import {hasWindowsSaveSuffix,resolveWindowsSaveFilename,windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';
export function pathName(path) { return path.replaceAll('\\','/').replace(/^app\//,''); }
export function download(name, bytes, type) {
  const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');
  a.href=url;a.download=name.split('/').pop();a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function initFiles(R, manifest) {
  R.files=new Map();R.fileNames=new Map();R.userFiles=new Set();R.images=new Map();R.exportNames=new Set();
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('ChessMess',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files');
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  const persistedNames=new Map();
  R.writeFile=async(path,bytes)=>{
    path=pathName(path);
    const key=path.toLowerCase(),name=R.fileNames.get(key)??path;
    R.files.set(key,bytes);R.fileNames.set(key,name);R.userFiles.add(key);
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('files','readwrite'),store=tx.objectStore('files');
      // IndexedDB string keys are case-sensitive, but a Windows overwrite
      // keeps the existing directory entry. Remove any older alias atomically.
      for(const previous of persistedNames.get(key)??[])if(previous!==name)store.delete(previous);
      store.put(bytes,name);
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });
    persistedNames.set(key,new Set([name]));
  };
  const saved=await new Promise((resolve,reject)=>{
    const tx=db.transaction('files'),req=tx.objectStore('files').openCursor(),a=[];
    req.onsuccess=()=>{const c=req.result;if(c){a.push([c.key,c.value]);c.continue();}else resolve(a);};req.onerror=()=>reject(req.error);
  });
  await Promise.all(manifest.map(async path=>{
    const response=await fetch('app/'+path);
    if(!response.ok)throw Error(`Cannot open file "${path}". The system cannot find the file specified`);
    const bytes=new Uint8Array(await response.arrayBuffer());
    R.files.set(path.toLowerCase(),bytes);R.fileNames.set(path.toLowerCase(),path);
  }));
  for(const [path,bytes] of saved){
    const name=pathName(path),key=name.toLowerCase();
    R.files.set(key,bytes);R.fileNames.set(key,name);R.userFiles.add(key);
    if(!persistedNames.has(key))persistedNames.set(key,new Set());
    persistedNames.get(key).add(path);
  }
  R.readFile=path=>{
    path=pathName(path).toLowerCase();
    if(!R.files.has(path))throw Error(`Cannot open file "${path}". The system cannot find the file specified`);
    return R.files.get(path);
  };
  R.AssignFile=path=>({path,lines:null,pos:0});
  R.Reset=f=>{
    if(!R.FileExists(f.path))throw Error('File not found.');
    f.lines=new TextDecoder('windows-1250').decode(R.readFile(f.path)).replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n');
    if(f.lines.at(-1)==='')f.lines.pop();
    f.pos=0;
  };
  R.Readln=f=>f.lines[f.pos++]??'';
  R.CloseFile=f=>{f.lines=null;};
  R.FileExists=p=>R.files.has(pathName(p).toLowerCase());
  R.saveText=async(path,text)=>{
    const bytes=encodeText(text);await R.writeFile(path,bytes);
    if(R.exportNames.delete(path))download(path,bytes,'application/octet-stream');
  };
}
function typedFilePath(input, folder) {
  const name=pathName(input.replace(/^"([^"]+)"$/,'$1')).replace(/^(?:\.\/)+/,'');
  return name.includes('/')?name:folder+'/'+name;
}
function saveDraft(name,extension) {
  const suffix=windowsFileExtension(name);
  return suffix===extension||hasWindowsSaveSuffix(suffix)?name.slice(0,-suffix.length):name;
}
function savePath(input,folder,control,extension) {
  const draft=input.trim();
  if(!draft||draft==='""')return '';
  const path=typedFilePath(draft,folder),split=path.lastIndexOf('/')+1,name=path.slice(split);
  const quoted=draft.startsWith('"')&&draft.endsWith('"');
  const previous=pathName(control.FileName||'').split('/').pop();
  const filterSuffix=control.Filter?.split('|')[1]?.match(/^\*(\.[a-z0-9]+)$/i)?.[1];
  // The dialog uses the previous matching suffix's casing, otherwise the
  // selected filter supplies the default.
  const suffix=windowsFileExtension(previous)===extension?previous.slice(-extension.length):filterSuffix??extension;
  const resolved=resolveWindowsSaveFilename(quoted?'"'+name+'"':name,suffix,[extension]);
  return resolved?path.slice(0,split)+resolved:'';
}
const compareFileText=new Intl.Collator('en',{numeric:true,sensitivity:'base'}).compare;
function comparePaths(left,right) {
  // Keep the extension from sorting a shorter stem after a longer one,
  // as ICU can do when the longer filename contains an underscore.
  const parts=path=>{
    const name=path.slice(path.lastIndexOf('/')+1),dot=name.lastIndexOf('.');
    return dot<0?[name,'']:[name.slice(0,dot),name.slice(dot+1)];
  };
  const [leftName,leftExt]=parts(left),[rightName,rightExt]=parts(right);
  return compareFileText(leftName,rightName)||compareFileText(leftExt,rightExt);
}
export async function fileDialog(R, control, save) {
  const dialog=document.createElement('dialog');dialog.className='file-dialog';
  const title=document.createElement('h3');title.textContent=save?'Uložit jako':'Otevřít';dialog.append(title);
  const filter=document.createElement('p');filter.textContent=control.Filter||'Všechny soubory (*.*)';dialog.append(filter);
  const ext=(control.DefaultExt||'').toLowerCase();
  const select=document.createElement('select');select.size=9;select.id=save?'save-files':'bundled-files';
  select.setAttribute('aria-label','Soubory');
  let upload,folder=pathName(control.InitialDir||'files');
  const label=document.createElement('label');label.textContent='Název souboru: ';
  const input=document.createElement('input');input.type='text';input.id=save?'save-name':'open-name';
  const previous=control.FileName?.split('/').pop()||'';
  input.value=save?saveDraft(previous,'.'+ext):previous;
  const listFiles=paths=>{
    select.replaceChildren();
    for(const path of paths){
      const option=document.createElement('option');
      option.value=path;option.textContent=save?path.slice(path.lastIndexOf('/')+1):path;select.append(option);
    }
    select.value='';
  };
  const filesInFolder=matches=>{
    const directory=folder.toLowerCase();
    return [...R.fileNames.values()].filter(entry=>{
      const boundary=entry.lastIndexOf('/');
      return entry.slice(0,boundary).toLowerCase()===directory&&matches(entry.slice(boundary+1).toLowerCase());
    }).sort(comparePaths);
  };
  const defaultFilter=name=>!ext||name.toLowerCase().endsWith('.'+ext);
  listFiles(save?filesInFolder(defaultFilter):[...R.fileNames.values()].filter(defaultFilter));
  dialog.append(select);
  if(!save) {
    upload=document.createElement('input');upload.type='file';upload.accept='.'+ext;upload.id='open-file';
    upload.onchange=()=>{
      if(upload.files.length){input.value=upload.files[0].name;select.value='';}
    };
  }
  select.onchange=()=>{
    input.value=save?select.selectedOptions[0]?.textContent??'':select.value;
    if(upload)upload.value='';
  };
  input.oninput=()=>{select.value='';if(upload)upload.value='';};
  const applyMask=path=>{
    const slash=path.lastIndexOf('/'),name=path.slice(slash+1);
    if(!isFileGlob(name,true))return false;
    folder=path.slice(0,slash);
    const masks=name.toLowerCase().split(';').map(mask=>compileFileGlob(mask.trim(),true));
    listFiles(filesInFolder(filename=>masks.some(match=>match(filename))));
    input.value=name;
    input.focus();
    if(save)input.select();
    return true;
  };
  label.append(input);dialog.append(label);
  if(upload)dialog.append(upload);
  return await new Promise(resolve=>{
    const finish=v=>{dialog.close();dialog.remove();resolve(v);};
    const open=document.createElement('button');open.textContent=save?'Uložit':'Otevřít';open.id='file-accept';
    let accepting=false;
    open.onclick=async()=>{
      if(accepting)return;
      accepting=true;
      try {
        if(save) {
          const draft=input.value.trim();
          if(draft&&applyMask(typedFilePath(draft,folder)))return;
          const name=savePath(input.value,folder,control,'.'+ext);
          if(!name)return;
          if(control.Options?.includes(R.ofOverwritePrompt)&&R.FileExists(name)) {
            const answer=await R.MessageDlg('Soubor již existuje. Chcete jej nahradit?',R.mtConfirmation,[R.mbYes,R.mbNo],0);
            if(answer!==R.mrYes)return;
          }
          control.FileName=name;R.exportNames.add(name);
        } else if(upload.files.length) {
          const f=upload.files[0],path='files/'+f.name;
          const bytes=new Uint8Array(await f.arrayBuffer());
          R.files.set(path.toLowerCase(),bytes);R.fileNames.set(path.toLowerCase(),path);control.FileName=path;
        } else {
          const draft=input.value.trim();
          if(!draft)return;
          let path=typedFilePath(draft,folder);
          if(applyMask(path))return;
          const name=path.slice(path.lastIndexOf('/')+1);
          if(!R.FileExists(path)&&ext&&!/\.[^/]+$/.test(name))path+='.'+ext;
          const stored=R.fileNames.get(path.toLowerCase());
          if(!stored&&control.Options?.includes(R.ofFileMustExist)){
            await R.ShowMessage(draft+'\nFile not found.\nCheck the file name and try again.');
            input.focus();
            return;
          }
          control.FileName=stored??path;
        }
        finish(true);
      }catch(e){await R.ShowMessage(e.message);}
      finally{accepting=false;}
    };
    select.ondblclick=()=>{if(select.value)open.click();};
    const cancel=document.createElement('button');cancel.textContent='Storno';cancel.onclick=()=>finish(false);
    // The common dialog's default Open/Save command accepts Enter from
    // its fields. Leave Enter on an empty browser file input to the picker.
    dialog.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||e.isComposing)return;
      if(e.target===select||e.target===input||(e.target===upload&&upload.files.length)){
        e.preventDefault();
        if(!e.repeat)open.click();
      }
    });
    dialog.append(open,cancel);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});document.body.append(dialog);dialog.showModal();input.focus();
  });
}
