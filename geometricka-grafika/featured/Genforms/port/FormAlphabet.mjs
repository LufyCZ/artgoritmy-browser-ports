import {Alphabet} from './Alphabet.mjs';
const $=id=>document.getElementById(id);
// The WinForms group box traverses all edits, then all Browse buttons,
// using the designer's TabIndex rather than their on-screen row order.
const editSizes=[16,128,2,4,8,64,32,1024,2048,256,512];
const browseSizes=[256,128,512,2048,1024,64,4,2,8,32,16];
const editorTabs=['textBoxName',...editSizes.map(n=>'textBoxPath'+n),
  ...browseSizes.map(n=>'browse'+n),'alphabetOK','alphabetCancel','allFolders'];
export class FormAlphabet {
  constructor(store,message,guard) {
    this.store=store; this.message=message;
    const paths=$('alphabetPaths');
    for(let i=0;i<11;i++) {
      const row=document.createElement('div'); row.className='path-row';
      const size=2**(i+1);
      row.innerHTML=`<label for="textBoxPath${size}">${size}x${size}</label><input id="textBoxPath${size}"><button type="button" id="browse${size}" aria-label="Procházet ${size}x${size}...">Procházet...</button><span>Snímků:</span><span id="lbl${size}"></span>`;
      paths.append(row); row.querySelector('button').onclick=guard(async()=>{const p=await this.chooseFolder(); if(p!==null) this.setPath(i,p);});
    }
    $('allFolders').onclick=guard(async()=>{const p=await this.chooseFolder(); if(p!==null) for(let i=0;i<11;i++) this.setPath(i,p);});
    $('alphabetOK').onclick=guard(async()=>{
      const a=new Alphabet(store); a.Name=$('textBoxName').value;
      a.FolderPaths=Array.from({length:11},(_,i)=>$('textBoxPath'+2**(i+1)).value);
      if(a.FolderPaths.some(p=>p==='')) { await message('Nejsou vyplněny všechny složky','Chybí složka'); return; }
      if(!a.valid()) { await message('Některá ze složek neexistuje','Neexistující složka'); return; }
      $('alphabetDialog').close(); this.resolve(a);
    });
    $('alphabetCancel').onclick=()=>{$('alphabetDialog').close();this.resolve(null);};
    // The form defines neither a WinForms CancelButton nor an AcceptButton.
    // Escape in the child folder picker still dismisses that picker normally.
    $('alphabetDialog').addEventListener('cancel',event=>event.preventDefault());
    $('alphabetDialog').addEventListener('keydown',event=>{
      if(event.key!=='Tab' || event.altKey || event.ctrlKey || event.metaKey)return;
      const i=editorTabs.indexOf(document.activeElement.id);
      if(i<0)return;
      event.preventDefault();
      const direction=event.shiftKey?-1:1;
      $(editorTabs[(i+direction+editorTabs.length)%editorTabs.length]).focus();
    });
    $('folderOK').onclick=()=>this.finishFolder($('folders').value || null);
    $('folderCancel').onclick=()=>this.finishFolder(null);
    $('folderDialog').addEventListener('cancel',()=>this.folderResolve(null));
    $('browseFolder').onclick=()=>{ $('folderFiles').value=''; $('folderFiles').click(); };
    $('folderFiles').onchange=guard(async()=>{
      const path=await store.importFolder(Array.from($('folderFiles').files));
      if(path!==null) this.finishFolder(path);
    });
  }
  setPath(i,path) {
    const size=2**(i+1); $('textBoxPath'+size).value=path;
    const files=this.store.directory(path);
    if(files===null) throw new Error(`Could not find a part of the path '${path}'.`);
    $('lbl'+size).textContent=files.length;
  }
  show(al=null) {
    $('textBoxName').value=al?.Name ?? ''; $('textBoxName').readOnly=al!==null;
    for(let i=0;i<11;i++) {
      if(al) this.setPath(i,al.FolderPaths[i]);
      else { $('textBoxPath'+2**(i+1)).value=''; $('lbl'+2**(i+1)).textContent=''; }
    }
    $('alphabetDialog').showModal();
    return new Promise(resolve=>this.resolve=resolve);
  }
  chooseFolder() {
    $('folders').replaceChildren();
    for(const path of this.store.folders.keys()) {
      const option=new Option(path,path); $('folders').append(option);
    }
    $('folders').selectedIndex=-1; $('folderDialog').showModal();
    return new Promise(resolve=>this.folderResolve=resolve);
  }
  finishFolder(path) { $('folderDialog').close(); this.folderResolve(path); }
}
