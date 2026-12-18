const url=new URL('./3rdparty/agg/raster.wasm',import.meta.url);
const bytes=url.protocol==='file:'&&typeof process!=='undefined'&&process.versions?.node
  ? await (await import('node:fs/promises')).readFile(url)
  : await fetch(url).then(response=>{
    if(!response.ok)throw new Error('AGG rasterizer unavailable');
    return response.arrayBuffer();
  });
const module=await WebAssembly.compile(bytes);
let emit,emitVertex,engine;
function initialize(){
  engine=new WebAssembly.Instance(module,{
    env:{emit_vertex(x,y,command){emitVertex(x,y,command);},emit_span(y,x,len,at){
      if(len<0){const value=new Uint8Array(engine.memory.buffer,at,1)[0];emit(y,x,x-len,value);return;}
      const coverage=new Uint8Array(engine.memory.buffer,at,len);
      for(let i=0;i<len;){
        const value=coverage[i];let j=i+1;
        while(j<len&&coverage[j]===value)j++;
        emit(y,x+i,x+j,value);
        i=j;
      }
    }},
    wasi_snapshot_preview1:{fd_close:()=>8,fd_seek:()=>8,fd_write:()=>8},
  }).exports;
  engine._initialize();
}
initialize();

function uploadPaths(paths,count){
  const buffer=engine.malloc(count*16);
  if(!buffer)throw new Error('AGG path allocation failed');
  const data=new Float64Array(engine.memory.buffer,buffer,count*2);
  let i=0;
  for(const path of paths){
    for(const [x,y] of path){data[i++]=x;data[i++]=y;}
    data[i++]=NaN;data[i++]=0;
  }
  return buffer;
}

export function cleanAggPaths(paths,[left,bottom,right,top]){
  if(!paths.length)return [];
  const vertices=paths.reduce((sum,path)=>sum+path.length,0),count=vertices+paths.length;
  const buffer=uploadPaths(paths,count),result=[];
  let subpath;
  emitVertex=(x,y,command)=>{
    if(command===1){subpath=[];result.push(subpath);}
    subpath.push([x,y]);
  };
  const instance=engine;
  try {
    instance.clean_polyline(buffer,count,vertices,left,bottom,right,top);
    return result;
  } catch(error) {
    if(error instanceof WebAssembly.RuntimeError){initialize();throw new Error('AGG path cleanup failed',{cause:error});}
    throw error;
  } finally{
    emitVertex=null;
    if(engine===instance)instance.free(buffer);
  }
}

export function rasterizeAgg(paths,clip,onSpan,width=0,square=false,{cubic=false,originalVertices=0,canvasWidth=0,canvasHeight=0,collection=false}={}){
  if(!paths.length||clip.width<=0||clip.height<=0)return;
  const count=paths.reduce((sum,path)=>sum+1+path.length,0);
  const buffer=uploadPaths(paths,count);
  emit=onSpan;
  const instance=engine;
  try {
    instance.render_coverage(buffer,count,width,+square,clip.left,clip.top,clip.left+clip.width,clip.top+clip.height,
      +cubic,collection?count-paths.length:originalVertices,canvasWidth,canvasHeight,+collection);
  } catch(error) {
    // A native limit trap interrupts C++ destructors. Drop that heap.
    if(error instanceof WebAssembly.RuntimeError){initialize();throw new Error('AGG raster limit exceeded',{cause:error});}
    throw error;
  } finally{
    emit=null;
    if(engine===instance)instance.free(buffer);
  }
}
