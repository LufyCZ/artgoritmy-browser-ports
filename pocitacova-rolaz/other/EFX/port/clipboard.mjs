import {EfxImage} from './image.mjs';

function canvasFor(width,height){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  return canvas;
}

function pngFor(image){
  const canvas=canvasFor(image.width,image.height);
  canvas.getContext('2d',{alpha:false}).putImageData(new ImageData(image.rgba(),image.width,image.height),0,0);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode clipboard image.')),'image/png'));
}

async function imageFrom(blob){
  const bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none'});
  try{
    const {width,height}=bitmap,canvas=canvasFor(width,height);
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.drawImage(bitmap,0,0);
    const pixels=ctx.getImageData(0,0,width,height).data,image=new EfxImage(width,height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const src=(y*width+x)*4,dst=(height-1-y)*image.stride+x*3;
      image.data[dst]=pixels[src+2];image.data[dst+1]=pixels[src+1];image.data[dst+2]=pixels[src];
    }
    return image;
  }finally{bitmap.close();}
}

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
      const png=pngFor(image);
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
      if(type)try{return await imageFrom(await item.getType(type));}catch{/* Try the next image item. */}
    }
    return null;
  }

  readEvent(data){
    const files=[...(data?.files??[])],type=imageType(files.map(file=>file.type));
    if(type)return imageFrom(files.find(file=>file.type===type)).catch(()=>null);
    // A readable non-image clipboard is not the same as an unavailable one.
    return data?.types?.length||this.#mirrored?null:this.#local?.clone()??null;
  }
}
