import * as sm from './sympy.js';
import {greaterThan,realPart} from './complex.js';
import {Random} from './random.js';
import {linspace,pyDiv,sample} from './numpy.js';
export {cols} from './colors.js';
export const random=new Random();
export const {x,y,z}=sm;
export const asqrt=args=>sm.call('sqrt',sm.call('Abs',args));
export const adiv=(a,b)=>sm.divide(a,b);
export const pow10=args=>sm.Pow(sm.Integer(2),args);
export const sub=(a,b)=>sm.Add(a,b);
export const mmod=(a,b,rng=random)=>sm.Add(a,sm.negate(sm.Mul(sm.call('floor',adiv(a,sm.Integer(rng.randint(2,50)))),a)));
export const mpow=(a,b)=>sm.Pow(sm.call('Abs',a),b);
const L=0.15,L2=L/2,L8=L/8;
export function __build_expr(max_depth,functions,depth=0,rng=random) {
  const r=rng.random();
  if(depth>=max_depth)return rng.choice([x,y,x,y,sm.Integer(rng.randint(-10,10))]);
  if(r<L) {
    if(r<L8)return sm.Float(rng.random()*10);
    if(r<L2)return x;
    return y;
  }
  const [exprf,arity]=rng.choice(functions),args=[];
  for(let i=0;i<arity;i++)args.push(__build_expr(max_depth,functions,depth+1,rng));
  return exprf(...args);
}
export function build_expr(max_depth,functions,rng=random) {
  if(!functions.length)throw new Error('max() arg is an empty sequence');
  if(Math.max(...functions.map(([,arity])=>arity))<2)throw new Error('Need functions with arity >= 2 for expression generation.');
  for(;;){const expr=__build_expr(max_depth,functions,0,rng);if(sm.free_symbols(expr).size===2)return expr;}
}
export function lin_mutate(expr,strong=0.1,rng=random,depth=0) {
  if(depth>=990)throw new Error('maximum recursion depth exceeded');
  const atoms=sm.atoms(expr).size;
  function prand() {
    if(rng.randint(0,atoms)<=Math.ceil(atoms*strong))return sm.Float(Math.trunc(rng.random()*strong*2*10)/10);
    return sm.Integer(0);
  }
  function erand() {
    if(rng.randint(0,atoms)<=Math.ceil(atoms*strong))return sm.Float(Math.trunc(rng.random()*strong/2*10)/10);
    return sm.Integer(1);
  }
  const nexpr=sm.replaceAtoms(expr,e=>{
    const scaled=sm.Mul(e,erand()),offset=prand();
    // The archived zero atom absorbs a zero Float without changing its type.
    return scaled.op==='num'&&scaled.p===0n&&offset.op==='float'&&offset.value===0
      ? scaled
      : sm.Add(scaled,offset);
  });
  return sm.free_symbols(nexpr).size===2?sm.subs(nexpr,'zoo',sm.Integer(1)):lin_mutate(expr,0.1,rng,depth+1);
}
export function functionsFrom(values) {
  const f=[];
  if(values.abs)f.push([e=>sm.call('Abs',e),1]);
  if(values.add)f.push([sm.Add,2],[sub,2]);
  if(values.mul)f.push([sm.Mul,2],[adiv,2]);
  if(values.sincos)f.push([e=>sm.call('sin',e),1],[e=>sm.call('cos',e),1]);
  if(values.tan)f.push([e=>sm.call('tan',e),1]);
  if(values.exp)f.push([mpow,2]);
  if(values.floor)f.push([e=>sm.call('floor',e),1]);
  return f;
}
function sampleArray(expr,xx,yy,transform=n=>n) {
  const shape={width:xx.length,height:yy.length};
  const axes=sm.free_symbols(expr),hasX=axes.has('x'),hasY=axes.has('y');
  const f=sm.compile(expr,shape);
  // NumPy broadcasts a row x array and a column y array. A lambda
  // that drops y returns a 1D array, and one that drops both is scalar.
  const grid=sample(expr,hasX?xx:[xx[0]],hasY?yy:[yy[0]],(_,x,y)=>transform(f(x,y)));
  return {grid,rank:hasY?2:hasX?1:0};
}
export function plotty(expr,xs,ys,pixels_x,pixels_y,style=0,color=0,dpi=100,show=true,assumptions) {
  if(!expr)throw new Error("bad operand type for abs(): 'NoneType'");
  const xx=linspace(xs[0],xs[1],pixels_x),yy=linspace(ys[1],ys[0],pixels_y);
  assumptions?.inspect(expr);
  const magnitudeExpr=sm.resolvePiecewise(sm.call('Abs',expr),xx,yy);
  const magnitude=sampleArray(magnitudeExpr,xx,yy);
  const {grid,rank}=magnitude;
  const figure={expr,xs,ys,xx,yy,grid,style,color,dpi,show,lines:[]};
  if(style===1&&rank!==2)throw new Error('Invalid dimensions for image data');
  if((style===2||style===3)&&rank!==2)throw new Error('Input must be a 2D array.');
  if(style===4) {
    // The archived symbolic comparison turns an unbounded real sum with
    // a known sign into a scalar before imshow sees it.
    if(sm.hasInfiniteSumSign(expr))
      throw new sm.SymbolicEvaluationError('Invalid dimensions for image data','TypeError');
    if(sm.positive(expr)||sm.positive(sm.negate(expr)))throw new Error('Invalid dimensions for image data');
    // The original evaluates abs(lxy) first, but plots the signed
    // comparison on its own broadcast shape, not the magnitude's shape.
    const signed=sampleArray(sm.resolvePiecewise(expr,xx,yy),xx,yy,n=>greaterThan(n,0)?1:0);
    if(signed.rank!==2)throw new Error('Invalid dimensions for image data');
    figure.grid=signed.grid;
  } else if(style===5) {
    const xxx=linspace(xs[0],xs[1],pyDiv(pixels_y,10));
    const f=sm.compile(sm.subs(expr,'zoo',sm.Integer(1)),{width:1,height:yy.length});
    for(let j=0;j<xxx.length;j++)figure.lines.push({x:Float64Array.from(yy,(_,i)=>i),y:Float64Array.from(yy,y=>realPart(f(xxx[j],y))),alpha:1/Math.sqrt(j+1)});
  } else if(style===6) {
    const yyy=linspace(ys[0],ys[1],pyDiv(pixels_x,10));
    const f=sm.compile(sm.subs(expr,'zoo',sm.Integer(1)),{width:xx.length,height:1});
    for(let j=0;j<yyy.length;j++)figure.lines.push({x:Float64Array.from(xx,(_,i)=>i),y:Float64Array.from(xx,x=>realPart(f(x,yyy[j]))),alpha:1/Math.sqrt(j+1)});
  } else if(style===7) {
    if(rank===0){
      const arg=magnitudeExpr.op==='Abs'?magnitudeExpr.args[0]:null;
      const type=arg?.op==='num'&&arg.q===1n?'numpy.int32':magnitudeExpr.op==='num'&&magnitudeExpr.q===1n?'int':'numpy.float64';
      throw new TypeError("object of type '"+type+"' has no len()");
    }
    const rows=rank===1?grid.width:grid.height;
    for(let i=1;i<pyDiv(rows,10);i++){
      if(rank===1?xx.length!==1:xx.length!==grid.width)throw new Error('x and y must have same first dimension');
      figure.lines.push({x:xx,y:grid.data.subarray(i*grid.width,(i+1)*grid.width),alpha:1/i});
    }
  }
  return figure;
}
