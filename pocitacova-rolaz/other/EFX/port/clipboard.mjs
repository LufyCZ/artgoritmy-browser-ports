import {decodeCanvasPicture,encodeCanvasPicture} from './picture-file.mjs';

function imageType(types){
  return types.find(type=>type==='image/png')??types.find(type=>type.startsWith('image/'));
}

export class ImageClipboard{
  #local=null;
  #write=null;
  #mirrored=false;
  get canPaste(){return Boolean(navigator.clipboard?.read)||this.#local!==null;}

  copy(image){
    this.#local=image;
    this.#write=null;
    this.#mirrored=false;
    if(!image||!navigator.clipboard?.write||typeof ClipboardItem==='undefined')return;
    try{
      const png=encodeCanvasPicture(image,'image/png');
      // Some browsers reject writes before consuming the image promise.
      png.catch(()=>{});
      const write=navigator.clipboard.write([new ClipboardItem({'image/png':png})]).then(()=>true,()=>false);
      this.#write=write;
      write.then(success=>{
        if(this.#write===write){this.#mirrored=success;this.#write=null;}
      });
    }catch{
      // The internal clipboard is still usable in restricted contexts.
    }
  }

  read(){
    const local=this.#local;
    if(!navigator.clipboard?.read)return local?.clone()??null;
    return this.#readSystem(local,this.#write);
  }

  async #readSystem(local,write){
    if(write)await write;
    let items;
    try{items=await navigator.clipboard.read();}
    catch{return local?.clone()??null;}
    for(const item of items){
      const type=imageType(item.types);
      if(type)try{return await decodeCanvasPicture(await item.getType(type));}catch{/* Try the next image item. */}
    }
    return null;
  }

  readEvent(data){
    const files=[...(data?.files??[])],type=imageType(files.map(file=>file.type));
    if(type)return decodeCanvasPicture(files.find(file=>file.type===type)).catch(()=>null);
    // A readable non-image clipboard is not the same as an unavailable one.
    return data?.types?.length||this.#mirrored?null:this.#local?.clone()??null;
  }
}
