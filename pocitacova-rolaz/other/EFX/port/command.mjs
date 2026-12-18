import {div,extended,integer,mul,fromNumber,matrixNumber} from './numeric.mjs';
import {createGenerator,generatorSpecs,sampleGenerator,setGeneratorValue} from './generators.mjs';
import {readProfileSections,readProfileInteger} from './profile-preset.mjs';
import {applyEffect} from './effects.mjs';
import {combine} from './combine.mjs';
export const newCommand=()=>({slots:Array(48).fill(null),steps:[],iterations:0,randomPart:false,randomCombine:false,randomTarget:false,combines:Array(9).fill(false)});
const unit=extended(9259542123273814145n,-71);
const scale=(v,n,offset=0)=>integer(mul(extended(Math.imul(v,n)),unit))+offset;
// Generator functions return a double value on the x87 stack. The original
// multiplies that value by the command scale and truncates without storing the
// product as another double. For example, the 35% double times 100 stays just
// below 35 in Extended precision, so the resulting combine parameter is 34.
const scaledSample=(gen,rng,factor)=>integer(mul(fromNumber(sampleGenerator(gen,rng)),extended(factor)));
// 00453090: receives Trunc(generator*255); the original rescales these integers.
export function commandParameters(id,values){
  const p=[...values];
  if([102,111,240,250].includes(id)){p[0]=div(p[0],85)+1;if(id===240||id===250)p[1]=div(p[1],85)+1;}
  else if([232,310,320].includes(id))p[0]=scale(p[0],360);
  else if([511,512,513].includes(id))p[0]=scale(p[0],20,1);
  else if(id===521)p[0]=scale(p[0],100,1);
  else if(id===522)p[0]=scale(p[0],30,1);
  else if(id===580)p[0]=scale(p[0],50,1);
  else if([581,582].includes(id))p[0]=scale(p[0],100,1);
  else if([583,587].includes(id))p[0]=scale(p[0],99,1);
  else if(id===585){p[0]=scale(p[0],30,1);p[1]=scale(p[1],35,1);}
  else if(id===586)p[0]=scale(p[0],15,1);
  else if(id===590){p[0]=scale(p[0],20,1);p[1]=scale(p[1],20,1);}
  else if(id===591)p[0]=scale(p[0],160,40);
  else if(id===592){p[0]=scale(p[0],40,1);p[1]=scale(p[1],40,1);}
  else if(id===595){p[0]=scale(p[0],100,1);p[1]=scale(p[1],255,1);}
  else if([610,620].includes(id))p[0]=scale(p[0],200,-100);
  else if(id===640)p[0]=scale(p[0],200);
  else if([740,750,760].includes(id)){p[0]=scale(p[0],100,1);p[1]=scale(p[1],255,1);}
  else if(id===770){p[0]=scale(p[0],100,1);p[1]=scale(p[1],8,1);}
  else if(id===780)p[0]=scale(p[0],100,1);
  else if(id===790){p[0]=scale(p[0],100,1);p[1]=scale(p[1],90,10);}
  else if(id===900)p[0]=scale(p[0],510,-255);
  else if(id===1100)return p.map(v=>v<=128?1:0);
  else if([2495,2630].includes(id))throw Error('Kdo ma ty parametry asi generovat???!!!');
  else if(![593,594,1000].includes(id))p[0]=0;
  return p;
}
export function commandPart(source,state,rng){
  const sample=(i,factor)=>scaledSample(state.slots[i],rng,factor);
  let x=sample(2,source.width),y=sample(3,source.height);
  if(source.width-x<10)x=source.width-10;if(source.height-y<10)y=source.height-10;
  // 00456cf8 calls Height (slot 5) for BOTH dimensions; slot 4 is only validated.
  const w=Math.max(10,sample(5,source.width-x)),h=Math.max(10,sample(5,source.height-y));
  return {image:source.crop(x&65535,y&65535,w&65535,h&65535),x,y};
}
export function commandIteration(target,sources,state,resources,rng){
  const source=sources[rng.Random(sources.length)];
  let {image,x,y}=state.randomPart?commandPart(source,state,rng):{image:source.clone(),x:0,y:0};
  // The ten-pixel minimum can move the crop origin outside a small source.
  // The original skips that iteration before evaluating effects or placement.
  if(!image)return null;
  state.steps.forEach((step,i)=>{
    const op=resources.operations[step];if(!op)throw Error('Out of Operation bounds');
    const values=[0,1,2].map(j=>state.slots[18+i*3+j]?scaledSample(state.slots[18+i*3+j],rng,255):0);
    image=applyEffect(image,op.id,commandParameters(op.id,values),resources,rng,{fixed:true,resetAtSingularities:true});
  });
  if(state.randomTarget){
    x=scaledSample(state.slots[0],rng,target.width)-div(image.width,2);
    y=scaledSample(state.slots[1],rng,target.height)-div(image.height,2);
    if(x<0||y<0){image=image.crop(Math.max(0,-x)&65535,Math.max(0,-y)&65535,image.width&65535,image.height&65535);x=Math.max(0,x);y=Math.max(0,y);}
    if(!image)throw Error('Access violation');
  }
  if(!state.randomCombine)return combine(target,image,x,y,300,0);
  const choices=state.combines.map((on,i)=>on?i:-1).filter(i=>i>=0),i=choices[rng.Random(choices.length)];
  const scaleBy=[100,image.width,image.height,image.width,image.height,100,div(Math.max(image.width,image.height),2),div(image.height,2),div(image.width,2)][i];
  const p=scaledSample(state.slots[9+i],rng,scaleBy);
  return combine(target,image,x,y,[410,420,430,440,450,520,530,540,550][i],p);
}
// 004573xx / 004577xx. .gst is Delphi TIniFile, not a new web-only format.
export function encodeGST(state,recovered,decimalSeparator='.'){
  let text='[Settings]\r\nIterations='+state.iterations+'\r\nRandomPart='+Number(state.randomPart)+'\r\nRandomCombine='+Number(state.randomCombine)+'\r\nTargetRandomCoord='+Number(state.randomTarget)+'\r\n';
  recovered.combineNames.forEach((name,i)=>text+='Combine '+name+'='+Number(state.combines[i])+'\r\n');
  // TIniFile creates the section on the first write, not for an empty list.
  if(state.steps.length)text+='[Operation]\r\n';
  state.steps.forEach((op,i)=>text+=`Oper${i}=${op}\r\n`);
  recovered.slots.forEach((name,i)=>{
    const gen=state.slots[i];text+=`[${name} Generator]\r\nGenType=${gen?generatorSpecs[gen.type].className:'None'}\r\n`;
    if(gen)generatorSpecs[gen.type].params.forEach((p,j)=>text+=p[0]+'='+String(gen.values[j]).replace('.',decimalSeparator)+'\r\n');
  });return text;
}
export class CommandPresetError extends Error {
  constructor(message,state){
    super(message);
    this.state=state;
  }
}
export function decodeGST(text,previous,recovered,operations,decimalSeparator='.'){
  const sections=readProfileSections(text),settings=sections.get('settings'),oper=sections.get('operation');
  const out={...previous,steps:[],combines:[...previous.combines],slots:[...previous.slots]};
  const boolean=(key,fallback)=>readProfileInteger(settings?.get(key),Number(fallback))!==0;
  out.iterations=Math.max(0,Math.min(100000,readProfileInteger(settings?.get('iterations'),out.iterations)));
  out.randomPart=boolean('randompart',out.randomPart);
  // The native handler clears and rebuilds the operation list before it
  // reads the remaining checkboxes or replaces any generator objects.
  for(let i=0;i<10;i++){
    const op=readProfileInteger(oper?.get('oper'+i),-1);
    if(op<0)continue;
    if(!operations[op])throw new CommandPresetError('Access violation',out);
    out.steps.push(op);
  }
  out.randomCombine=boolean('randomcombine',out.randomCombine);
  out.randomTarget=boolean('targetrandomcoord',out.randomTarget);
  out.combines=recovered.combineNames.map((name,i)=>boolean(('Combine '+name).toLowerCase(),out.combines[i]));
  recovered.slots.forEach((name,index)=>{
    const section=sections.get((name+' Generator').toLowerCase()),className=section?.get('gentype')??'None';
    out.slots[index]=null;
    if(className.toLowerCase()==='none')return;
    const type=generatorSpecs.findIndex(s=>s.className.toLowerCase()===className.toLowerCase());
    if(type<0)throw new CommandPresetError('Access violation',out);
    const gen=createGenerator(type);
    out.slots[index]=gen;
    generatorSpecs[type].params.forEach(([key,min,max],j)=>{
      const value=matrixNumber(section.get(key.toLowerCase())??'',decimalSeparator);
      if(value!==undefined&&value>=min&&value<=max)setGeneratorValue(gen,j,value);
    });
  });
  return out;
}
