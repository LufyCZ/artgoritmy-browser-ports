const url=new URL('./3rdparty/cntr/contours.wasm',import.meta.url);
const bytes=url.protocol==='file:'&&typeof process!=='undefined'&&process.versions?.node
  ?await (await import('node:fs/promises')).readFile(url)
  :await fetch(url).then(response=>{
    if(!response.ok)throw new Error('Matplotlib contour tracer unavailable');
    return response.arrayBuffer();
  });
const module=await WebAssembly.compile(bytes);
let output,engine;
function initialize(){
  engine=new WebAssembly.Instance(module,{
    env:{emit_contour(level,count,coords,codes){
      const xy=new Float64Array(engine.memory.buffer,coords,count*2);
      const commands=new Uint8Array(engine.memory.buffer,codes,count);
      const compound=[];
      let ring;
      for(let i=0;i<count;i++){
        if(commands[i]===1){ring=[];compound.push(ring);}
        ring.push([xy[i*2],xy[i*2+1]]);
      }
      output[level].push(compound);
    }},
    wasi_snapshot_preview1:{fd_close:()=>8,fd_seek:()=>8,fd_write:()=>8},
  }).exports;
  engine._initialize();
}
initialize();

// Each returned collection contains the original separate compound paths.
// The subpaths of a compound must be rasterized together, not painted as
// separate polygons, so the hole winding is preserved.
export function traceContourGrid({width,height,data},intervals){
  if(width<2||height<2||!intervals.length)return intervals.map(()=>[]);
  if(width*height!==data.length)throw new Error('Invalid contour grid');
  const instance=engine,cells=data.length,levelOffset=cells*8;
  const size=levelOffset+intervals.length*16;
  if(size>0xffffffff)throw new Error('Contour allocation failed');
  const ptr=instance.malloc(size);
  if(!ptr)throw new Error('Contour allocation failed');
  output=intervals.map(()=>[]);
  try{
    const input=new Float64Array(instance.memory.buffer,ptr,cells+intervals.length*2);
    input.set(data);
    for(let i=0;i<intervals.length;i++)input.set(intervals[i],cells+i*2);
    if(instance.trace_grid(width,height,ptr,intervals.length,ptr+levelOffset))
      throw new Error('Contour tracing failed');
    return output;
  }catch(error){
    // A trap can interrupt the legacy routine before it frees allocations.
    // Discard that arena so another plot can still be opened.
    if(error instanceof WebAssembly.RuntimeError)initialize();
    throw error;
  }finally{
    output=null;
    if(engine===instance)instance.free(ptr);
  }
}
