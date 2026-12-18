import {Round,extended,mul,fromNumber,toNumber} from './numeric.mjs';
export const generatorSpecs=[
  {className:'TUniformGenerator',name:'Uniform gen.',params:[]},
  {className:'TBetaGenerator',name:'Beta gen.',params:[['Alpha',1,40,1],['Epsilon',1,40,1]]},
  {className:'TDoubleExpGenerator',name:'Double exponential gen.',params:[['Sigma',1,100,22]]},
  {className:'TExpGenerator',name:'Exponential gen.',params:[['Delta',0,.9,0],['Sigma',.1,.5,.1]]},
  {className:'TErlangGenerator',name:'Erlang gen.',params:[['Delta',0,1,0],['Alpha',0,14,2],['Beta',.01,.04,.01]]},
  {className:'TGamaGenerator',name:'Gama gen.',params:[['Delta',0,100,0],['Alpha',1,100,75],['Beta',1,100,75]]},
  {className:'TFishSnedGenerator',name:'FisherSnedecor gen.',params:[['M',1,99,25],['N',1,99,75]]},
  {className:'TConstantGenerator',name:'Constant',params:[['Value',0,100,50]]},
  // Only the native GST class loader exposes Rayle; the combo's ninth entry stays blank.
  {className:'TRayleGenerator',name:'Rayle gen.',params:[['Delta',0,1,.1]]}
];
export const hundredth=extended(11805916207174113034n,-70);
export const percent=v=>toNumber(mul(fromNumber(v),hundredth));
export function createGenerator(type){
  const spec=generatorSpecs[type];if(!spec)return null;
  return {type,values:spec.params.map(p=>p[3])};
}
export function setGeneratorValue(gen,index,value){
  const p=generatorSpecs[gen.type].params[index];if(!p)throw Error('Params out of range');
  if(!Number.isFinite(value))throw Error('Invalid floating point operation');
  if(value<p[1]||value>p[2])throw Error('GenParam - out of range');gen.values[index]=value;
}
const finite=v=>{if(!Number.isFinite(v))throw Error('Invalid floating point operation');return v;};
// 004390e8: rejection beta; 004391b8: integer gamma products plus fractional beta.
function betaSmall(a,b,rng){
  let x,y;
  do{x=a===0?0:Math.exp(Math.log(1-rng.Random())/a);y=b===0?0:Math.exp(Math.log(1-rng.Random())/b);}while(x+y>1);
  return x===0&&y===0?0:x/(x+y);
}
function product(n,rng){let p=1;for(let i=0;i<n;i++)p*=1-rng.Random();return p;}
function beta(a,b,rng){
  if(a<=3&&b<=3)return betaSmall(a,b,rng);
  const ia=Math.trunc(a),ib=Math.trunc(b),x=-Math.log(product(ia,rng)),y=-Math.log(product(ib,rng));
  const bx=betaSmall(a-ia,1-(a-ia),rng),by=betaSmall(b-ib,1-(b-ib),rng);
  const ex=-Math.log(1-rng.Random()),ey=-Math.log(1-rng.Random());return finite((x+bx*ex)/(x+y+bx*ex+by*ey));
}
function chi(n,rng){
  n=Round(n);
  if(n&1)return -2*Math.log(product(n,rng));
  if(n<50){const a=n*.5,ia=Math.trunc(a),p=product(ia,rng),b=beta(a-ia,1-(a-ia),rng);return -Math.log(p)*2+-Math.log(1-rng.Random())*b*2;}
  const u=rng.Random();return Math.sqrt(2*n-1)+u*u*.5;
}
export function sampleGenerator(gen,rng){
  if(!gen)throw Error('Generator not assigned.');
  const [a,b,c]=gen.values;let v;
  switch(gen.type){
    case 0:return rng.Random();
    case 1:return beta(a,b,rng);
    case 2:{
      const u=rng.Random(),x=Math.exp(-Math.log(1-rng.Random())/a);
      // The x87 subtraction at 0043969f subtracts the second-draw
      // exponential from the first-draw exponential.
      v=u===0?x-1:Math.exp(-Math.log(u)/a)-x+.5;
      if(v<0||v>1)v=rng.Random();
      return finite(v);
    }
    case 3:return Math.min(1,finite(a-b*Math.log(1-rng.Random())));
    case 4:return Math.min(1,finite(a-c*Math.log(product((Math.trunc(b)&65535)+1,rng))));
    case 5:{const ia=Math.trunc(b),p=product(ia,rng),fraction=b-ia,z=beta(fraction,1-fraction,rng);v=(a-(Math.log(p)+z*Math.log(1-rng.Random()))*c/123);return Math.min(1,finite(percent(v)));}
    case 6:{const x=chi(a,rng),y=chi(b,rng);if(y===0)throw Error('Floating point division by zero');return Math.min(1,finite(Round(a)*Round(b)*x/y*(.008/110)));}
    case 7:return percent(a);
    case 8:{let u;do{u=rng.Random();}while(u===0);return Math.min(1,finite(a*Math.sqrt(-Math.log(u))));}
    default:throw Error('Generator not assigned.');
  }
}
