const url=new URL('./grayraster.wasm',import.meta.url);
async function loadRaster(){
  if(url.protocol==='file:'&&typeof process!=='undefined'&&process.versions?.node){
    return (await import('node:fs/promises')).readFile(url);
  }
  const response=await fetch(url);
  if(!response.ok)throw new Error('Qt grayscale rasterizer unavailable');
  return response.arrayBuffer();
}
const {instance}=await WebAssembly.instantiate(await loadRaster());
const api=instance.exports;
api._initialize();

// Consume the returned view before drawing the next outline.
export function outlineMask(contours,left,width,height){
  const buffer=api.memory.buffer;
  const points=new Int32Array(buffer,api.raster_points(),384*2);
  const tags=new Uint8Array(buffer,api.raster_tags(),384);
  const ends=new Int32Array(buffer,api.raster_contours(),2);
  let length=0;
  const point=({x,y},tag)=>{
    points[length*2]=x*64;
    points[length*2+1]=y*64;
    tags[length++]=tag;
  };
  contours.forEach((curves,index)=>{
    point(curves[0][0],1);
    for(const segment of curves){
      if(segment.length===4){
        point(segment[1],2);
        point(segment[2],2);
      }
      point(segment.at(-1),1);
    }
    ends[index]=length-1;
  });
  const pointer=api.raster_mask(length,contours.length,left,width,height);
  if(!pointer)throw new Error('Qt outline rasterization failed');
  return new Uint8Array(api.memory.buffer,pointer,width*height);
}
