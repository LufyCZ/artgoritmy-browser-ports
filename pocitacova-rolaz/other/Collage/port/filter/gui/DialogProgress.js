import {element,button,dialog,message,icon} from './Dialogs.js';
import {Picture} from '../graphics/Picture.js';
import {serializeSolver} from '../graphics/factory/SolvingThread.js';
export function solveWithProgress(solver){return new Promise(resolve=>{
 const worker=new Worker(new URL('../graphics/factory/SolvingThread.js',import.meta.url),{type:'module'});
 let settled=false,d;
 // A running module cannot receive a stop message until it yields.
 const finish=result=>{if(settled)return;settled=true;worker.terminate();resolve(result);};
 const lines=solver.filter.queue.map(item=>element('div',{class:'progressLine'},[element('span',{class:'tick'}),element('span',{text:item.module.toString()})])),progress=element('progress',{max:100,value:0});
 const body=element('div',{},[element('div',{class:'progressLines'},lines),progress,element('div',{class:'buttons'},[button('Cancel',()=>d.close(),{iconFile:'50.png'})])]);d=dialog('Filter progress',body,()=>finish(null),{closeOnEscape:false});
 worker.onmessage=async event=>{if(settled)return;const data=event.data;if(data.error){await message(data.error);return;}if('progress' in data){progress.value=Math.trunc(data.progress*100);lines[data.index].firstChild.replaceChildren(icon('02.png'));return;}if('result' in data){const pic=data.result;finish(pic?new Picture(pic.width,pic.height,null,pic.data):null);d.close();}};
 worker.onerror=async event=>{event.preventDefault();if(!settled)await message(event.message);};
 worker.postMessage(serializeSolver(solver));
 });}
