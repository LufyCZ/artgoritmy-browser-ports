import {windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';

function folder(name,parent=null){
  return {name,parent,path:parent?parent.path+'/'+name:name,folders:new Map(),files:new Map()};
}

export function chooseBookmarkFolder(){
  return new Promise(resolve=>{
    const picker=document.createElement('input');
    picker.type='file';
    picker.setAttribute('webkitdirectory','');
    picker.hidden=true;
    document.body.append(picker);
    picker.oncancel=()=>{picker.remove();resolve(null);};
    picker.onchange=()=>{
      const entries=[...picker.files];
      picker.remove();
      const rootName=entries[0]?.webkitRelativePath.split('/')[0];
      if(!rootName){resolve(null);return;}
      const root=folder(rootName);
      for(const file of entries){
        const parts=file.webkitRelativePath.split('/').slice(1,-1);
        let current=root;
        for(const name of parts){
          const key=name.toLowerCase();
          if(!current.folders.has(key))current.folders.set(key,folder(name,current));
          current=current.folders.get(key);
        }
        current.files.set(file.name.toLowerCase(),file);
      }
      resolve(root);
    };
    picker.click();
  });
}

export function resolveBookmarkFolderEntry(current,path,quoted){
  if(/^(?:[\\/]|[a-z]:)/i.test(path))return null;
  const parts=path.split(/[\\/]+/);
  const name=parts.pop();
  for(const part of parts){
    if(part==='.')continue;
    current=part==='..'?current.parent:current.folders.get(part.toLowerCase());
    if(!current)return null;
  }
  if(!name||name==='.')return {directory:current};
  if(name==='..')return current.parent?{directory:current.parent}:null;
  const key=name.toLowerCase();
  const directory=current.folders.get(key);
  if(directory)return {directory};
  const file=current.files.get(key)??(!quoted&&!windowsFileExtension(name)?current.files.get(key+'.bmk'):undefined);
  return file?{file}:null;
}
