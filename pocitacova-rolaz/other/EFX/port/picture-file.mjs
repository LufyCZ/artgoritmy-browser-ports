import {BitmapStreamError, decodeBMP, EfxImage, encodeBMP} from './image.mjs';

export const pictureFormats = [
  {description:'Bitmap pictures',accept:{'image/bmp':['.bmp']}},
  {description:'PNG images',accept:{'image/png':['.png']}},
  {description:'JPEG images',accept:{'image/jpeg':['.jpg','.jpeg']}},
];
const formatsByExtension = new Map(pictureFormats.flatMap(({accept}) =>
  Object.entries(accept).flatMap(([type,extensions]) => extensions.map(extension => [extension,type]))
));
export const pictureAccept = [...formatsByExtension.keys()].join(',');
export const pictureType = name => formatsByExtension.get(name.slice(name.lastIndexOf('.')).toLowerCase());

function canvasFor(width,height){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  return canvas;
}

export function encodeCanvasPicture(image,type){
  const {width,height}=image,canvas=canvasFor(width,height);
  canvas.getContext('2d',{alpha:false}).putImageData(new ImageData(image.rgba(),width,height),0,0);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob?.type===type)resolve(blob);
    else reject(Error('Could not encode picture.'));
  },type,0.95));
}

export async function decodeCanvasPicture(blob,{background,colorSpaceConversion='none'}={}){
  const bitmap=await createImageBitmap(blob,{colorSpaceConversion});
  try{
    const {width,height}=bitmap,canvas=canvasFor(width,height);
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    if(background){
      ctx.fillStyle=background;ctx.fillRect(0,0,width,height);
    }
    ctx.drawImage(bitmap,0,0);
    const pixels=ctx.getImageData(0,0,width,height).data,image=new EfxImage(width,height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const src=(y*width+x)*4,dst=(height-1-y)*image.stride+x*3;
      image.data[dst]=pixels[src+2];image.data[dst+1]=pixels[src+1];image.data[dst+2]=pixels[src];
    }
    return image;
  }finally{bitmap.close();}
}

export async function decodePicture(buffer,type){
  if(type==='image/bmp')return decodeBMP(buffer);
  if(!type)throw Error('Can not read this picture format');
  try{
    return await decodeCanvasPicture(new Blob([buffer],{type}),{
      background:'#fff',colorSpaceConversion:'default',
    });
  }catch{throw new BitmapStreamError();}
}

export async function encodePicture(image,type){
  if(type==='image/bmp')return encodeBMP(image).buffer;
  return (await encodeCanvasPicture(image,type)).arrayBuffer();
}
