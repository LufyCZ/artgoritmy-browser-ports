// RVIN's bundled SymPy orders Add terms by CPython's signed 32-bit hash.
// Mul orders commutative factors by Basic.compare before inserting its coefficient.
const classes = [
  'Zero','One','Half','Infinity','NaN','NegativeOne','NegativeInfinity','Integer','Rational','Float',
  'Exp1','Pi','ImaginaryUnit','Symbol','Wild','Temporary','Pow','Mul','Add','Derivative','Integral',
  'Abs','Sign','Sqrt','Floor','Ceiling','Re','Im','Arg','Conjugate','Exp','Log','Sin','Cos','Tan','Cot',
  'ASin','ACos','ATan','ACot','Sinh','Cosh','Tanh','Coth','ASinh','ACosh','ATanh','ACoth',
  'RisingFactorial','FallingFactorial','factorial','binomial','Gamma','LowerGamma','UpperGamma','PolyGamma',
  'Erf','Chebyshev','Chebyshev2','Function','WildFunction','Lambda','Order','Equality','Unequality',
  'StrictGreaterThan','StrictLessThan','GreaterThan','LessThan'
];
const rank = new Map(classes.map((name,index)=>[name,index]));
const constantTypes = new Map(Object.entries({
  E:'Exp1',pi:'Pi',I:'ImaginaryUnit',oo:'Infinity','-oo':'NegativeInfinity',nan:'NaN',zoo:'ComplexInfinity'
}));
const commutative = [['commutative',1]];
const real = [...commutative,['complex',1],['hermitian',1],['imaginary',0],['real',1]];
const numeric = node=>node.op==='num'||node.op==='float';
const compareValue = (left,right)=>left<right?-1:left>right?1:0;
const fixHash = hash=>hash===-1?-2:hash;

function className(node) {
  if(node.op==='symbol')return 'Symbol';
  if(node.op==='constant')return constantTypes.get(node.name)??node.name;
  if(node.op!=='num')return node.op==='float'?'Float':node.op;
  if(node.q===1n)return node.p===0n?'Zero':node.p===1n?'One':node.p===-1n?'NegativeOne':'Integer';
  return node.q===2n&&node.p===1n?'Half':'Rational';
}

function tupleHash(parts,hash) {
  let value=0x345678,multiplier=1000003;
  for(let i=0;i<parts.length;i++){
    value=Math.imul(value^hash(parts[i]),multiplier);
    multiplier+=82520+2*(parts.length-i-1);
  }
  return fixHash((value+97531)|0);
}

function stringHash(value) {
  let hash=value.length?value.charCodeAt(0)<<7:0;
  for(let i=0;i<value.length;i++)hash=Math.imul(hash,1000003)^value.charCodeAt(i);
  return fixHash(hash^value.length);
}

function integerHash(value) {
  // The long hash folds a nonzero magnitude modulo ULONG_MAX.
  const magnitude=value<0n?-value:value;
  const folded=magnitude===0n?0n:1n+(magnitude-1n)%0xffffffffn;
  return fixHash(Number(value<0n?-folded:folded)|0);
}

function floatContent(value) {
  const view=new DataView(new ArrayBuffer(8));
  view.setFloat64(0,Math.abs(value));
  const bits=view.getBigUint64(0),scale=Number(bits>>52n);
  let mantissa=bits&0xfffffffffffffn,exponent=(scale||1)-1075;
  if(scale)mantissa|=0x10000000000000n;
  if(!mantissa)return [[0,0n,0,0],53];
  while((mantissa&1n)===0n){mantissa>>=1n;exponent++;}
  return [[value<0?1:0,mantissa,exponent,mantissa.toString(2).length],53];
}

export function mutationArguments() {
  const hashes=new WeakMap(),contents=new WeakMap();
  function content(node){
    if(contents.has(node))return contents.get(node);
    let parts=node.args??[];
    if(node.op==='symbol')parts=[node.name,...(['x','y'].includes(node.name)?real:commutative)];
    if(node.op==='num')parts=[node.p,node.q];
    if(node.op==='float')parts=floatContent(node.value);
    if(node.op==='Add'||node.op==='Mul'){
      const coefficient=parts.find(numeric);
      parts=parts.filter(part=>part!==coefficient);
      parts.sort(node.op==='Add'?(a,b)=>hash(a)-hash(b):compare);
      if(coefficient)parts.unshift(coefficient);
    }
    contents.set(node,parts);
    return parts;
  }
  function hash(value){
    if(typeof value==='string')return stringHash(value);
    if(typeof value==='bigint')return integerHash(value);
    if(typeof value==='number')return fixHash(value|0);
    if(Array.isArray(value))return tupleHash(value,hash);
    if(!hashes.has(value))hashes.set(value,tupleHash([className(value),...content(value)],hash));
    return hashes.get(value);
  }
  function compareParts(left,right) {
    if(Array.isArray(left)){
      for(let i=0;i<Math.min(left.length,right.length);i++){
        const order=compareParts(left[i],right[i]);
        if(order)return order;
      }
      return left.length-right.length;
    }
    if(typeof left==='object')return compare(left,right);
    return compareValue(left,right);
  }
  function compare(left,right) {
    const a=className(left),b=className(right);
    if(a!==b)return (rank.get(a)??classes.length)-(rank.get(b)??classes.length)||compareValue(a,b);
    const x=content(left),y=content(right);
    return x.length-y.length||compareParts(x,y);
  }
  return node=>node.op==='Add'||node.op==='Mul'?content(node):node.args;
}
