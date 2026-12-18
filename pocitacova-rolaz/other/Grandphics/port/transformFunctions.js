import { Transformation } from './transformations/transformation.js';
import { allocatePixels } from './functions.js';
import { urng } from './newran.js';
const internal=new Set(['env','spec','controls','window','image_data','fxProgress']);
const scratch=['alphar','alphag','alphab','minusAlphar','minusAlphag','minusAlphab','maskr','maskg','maskb'];
export function snapshot(env){
  return {
    rng:{mt:urng.mt.slice(),index:urng.index},
    transforms:env.transforms.map(t=>{
      const values={};
      for(const [key,v] of Object.entries(t))if(!internal.has(key)&&!(key in t.controls)&&typeof v!=='function'&&(v===null||typeof v!=='object'||Array.isArray(v)))values[key]=v;
      for(const key of scratch)try{if(t[key]!==undefined)values[key]=t[key];}catch{}
      const controls=Object.fromEntries(Object.entries(t.controls).map(([key,g])=>[key,{...g}]));
      return {values,controls,pixels:Uint32Array.from(t.image_data||[])};
    })
  };
}
function applyTransform(t,s){
  Object.assign(t,s.values);
  for(const [name,g] of Object.entries(s.controls))Object.assign(t.controls[name],g);
  t.image_data=allocatePixels(s.pixels.length);t.image_data.set(s.pixels);
}
export function restore(env,s){
  s.transforms.forEach((t,i)=>applyTransform(env.transforms[i],t));
  urng.mt.set(s.rng.mt);urng.index=s.rng.index;
}
export function computeSnapshot(s,index,onprogress=()=>{}){
  const env={transforms:[],defaults:{}};
  for(const state of s.transforms){const t=new Transformation(state.values.kind,env);applyTransform(t,state);env.transforms.push(t);t.onprogress=(n,total)=>onprogress(n,total,env.transforms.indexOf(t));}
  urng.mt.set(s.rng.mt);urng.index=s.rng.index;
  env.recalcTo=to=>{let repaint=false;for(let i=0;i<=to;i++){const t=env.transforms[i];if(!t)throw new Error('Access violation: invalid transformation source '+i+'.');if(repaint||(t.randomized&&!t.is_frozen)){repaint=true;t.calculate();}}};
  env.transforms[index].calculate();
  return snapshot(env);
}
export function calculateInWorker(env,index){
  return new Promise((resolve,reject)=>{
    const state=snapshot(env);
    const worker=new Worker(new URL('./transformWorker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      try{
        // The module worker installs its handler after its asynchronous imports finish.
        if(data.type==='ready')worker.postMessage({state,index});
        else if(data.type==='progress')env.transforms[data.index??index].onprogress?.(data.value,data.total);
        else{worker.terminate();if(data.type==='error'){reject(new Error(data.message));return;}restore(env,data.state);env.transforms.forEach(t=>t.refreshControls?.());env.transforms[index].renderImage?.();resolve();}
      }catch(error){worker.terminate();reject(error);}
    };
    worker.onerror=e=>{e.preventDefault();worker.terminate();reject(new Error(e.message));};
  });
}
