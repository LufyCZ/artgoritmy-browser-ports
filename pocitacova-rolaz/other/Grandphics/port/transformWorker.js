import { computeSnapshot } from './transformFunctions.js';
self.onmessage=({data})=>{
  try{const state=computeSnapshot(data.state,data.index,(value,total,index)=>self.postMessage({type:'progress',value,total,index}));self.postMessage({type:'result',state});}
  catch(error){self.postMessage({type:'error',message:error.message});}
};
self.postMessage({type:'ready'});
