import {normalizePath} from './Alphabet.mjs';
import {decodeImage} from './Image.mjs';
export class Storage {
  constructor(manifest) {
    this.folders=new Map(); this.decoded=new Map();
    for(const path of manifest.files) {
      const i=path.lastIndexOf("/"), folder=i<0?'.':normalizePath(path.slice(0,i));
      const parts=folder.split('/');
      for(let n=1;n<parts.length;n++) {
        const parent=parts.slice(0,n).join('/');
        if(!this.folders.has(parent)) this.folders.set(parent,[]);
      }
      if(!this.folders.has(folder)) this.folders.set(folder,[]);
      this.folders.get(folder).push({name:path.slice(i+1),key:path,url:"app/"+path});
    }
  }
  async open() {
    this.db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open("Genforms",1);
      r.onupgradeneeded=()=>r.result.createObjectStore("folders");
      r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
    });
    const tx=this.db.transaction("folders");
    await new Promise((resolve,reject)=>{
      const r=tx.objectStore("folders").openCursor();
      r.onsuccess=()=>{ const c=r.result; if(!c) { resolve(); return; } this.folders.set(c.key,c.value); c.continue(); }; r.onerror=()=>reject(r.error);
    });
  }
  directory(path) { return this.folders.get(normalizePath(path)) ?? null; }
  async importFolder(files) {
    if(!files.length) return null;
    const top=files[0].webkitRelativePath.split("/")[0] || "Images";
    const groups=new Map(); groups.set(normalizePath(top),[]);
    for(const file of files) {
      const relative=file.webkitRelativePath || top+"/"+file.name, slash=relative.lastIndexOf("/"), folder=normalizePath(relative.slice(0,slash));
      const parts=folder.split('/');
      for(let n=1;n<parts.length;n++) {
        const parent=parts.slice(0,n).join('/');
        if(!groups.has(parent)) groups.set(parent,[]);
      }
      if(!groups.has(folder)) groups.set(folder,[]);
      groups.get(folder).push({name:file.name,key:relative+":"+file.lastModified+":"+file.size,blob:file});
    }
    const tx=this.db.transaction("folders","readwrite");
    for(const [path,entries] of groups) { this.folders.set(path,entries); tx.objectStore("folders").put(entries,path); }
    await new Promise((resolve,reject)=>{ tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); });
    this.decoded.clear();
    return top;
  }
  async decode(file) {
    if(!this.decoded.has(file.key)) this.decoded.set(file.key,(async()=>{
      const bytes=new Uint8Array(await (file.blob?file.blob.arrayBuffer():fetch(file.url).then(r=>{if(!r.ok)throw new Error('Out of memory.');return r.arrayBuffer();})));
      const decoded=await decodeImage(bytes);if(decoded)return decoded;
      const blob=file.blob;
      const image=new Image(); const url=blob?URL.createObjectURL(blob):file.url;
      try {
        image.src=url; await image.decode();
        const canvas=document.createElement("canvas"); canvas.width=image.naturalWidth; canvas.height=image.naturalHeight;
        const ctx=canvas.getContext("2d",{willReadFrequently:true}); ctx.drawImage(image,0,0);
        const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        return {width:canvas.width,height:canvas.height,data:new Uint8Array(data)};
      } catch { throw new Error("Out of memory."); }
      finally { if(blob) URL.revokeObjectURL(url); }
    })());
    return this.decoded.get(file.key);
  }
}
