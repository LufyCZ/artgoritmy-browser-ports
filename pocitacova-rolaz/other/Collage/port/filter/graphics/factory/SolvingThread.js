import {modules} from './FilterXmlParser.js';
import {FilterSolver} from './FilterSolver.js';
import {Picture} from '../Picture.js';
export function serializeSolver(solver){return {filter:{...solver.filter,queue:solver.filter.queue.map(item=>({...item,moduleType:Object.keys(modules).find(key=>item.module instanceof modules[key]),module:undefined}))},variables:solver.variables};}
export function restoreSolver(payload){
 const filter=payload.filter;
 for(const item of filter.queue)item.module=new modules[item.moduleType]();
 for(const val of Object.values(payload.variables))if(val.type==='PICTURE')val.value=new Picture(val.value.width,val.value.height,null,val.value.data);
 return new FilterSolver(filter,payload.variables.inputImage.value,payload.variables);
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 let stopped=false;
 self.onmessage=async event=>{
  if(event.data.stop){stopped=true;return;}
  try{
   const solver=restoreSolver(event.data);stopped=false;
   while(!solver.isEnd()&&!stopped){solver.nextStep();self.postMessage({progress:solver.getProgress(),index:solver.moduleId-1});await new Promise(r=>setTimeout(r,0));}
   self.postMessage({result:solver.getResult()});self.close();
  }catch(error){self.postMessage({error:error.message});self.close();}
 };
}
