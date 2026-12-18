import {findWindowsEntry} from '../../../../_runtime/windows-local-entry.mjs';
import {circuitPath} from './OpenName.js';

export async function enterFolder(folder,relativeParts) {
  const path=folder.path.slice();
  for(const part of relativeParts) {
    if(!part||part==='.')continue;
    if(part==='..') {
      if(!path.length)throw Error('Složka neexistuje.');
      path.pop();
    } else {
      path.push(part);
    }
  }
  let directory=folder.root;
  const resolved=[];
  for(const part of path) {
    directory=await findWindowsEntry(directory,part,'directory');
    if(!directory)throw Error('Složka neexistuje.');
    resolved.push(directory.name);
  }
  return {root:folder.root,path:resolved,directory};
}

export async function localFile(folder,draft,name) {
  const path=circuitPath(draft);
  if(/^(?:[\\/]|[a-z]:)/i.test(path))throw Error('Zadejte název souboru ve vybrané složce.');
  const parent=await enterFolder(folder,path.split(/[\\/]/).slice(0,-1));
  const handle=await findWindowsEntry(parent.directory,name,'file');
  return {parent,handle};
}
