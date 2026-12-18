// Dense, immutable matrices of RVIN scalar expression nodes, in row order.
import {Add,Integer,MissingOrderError,Mul,SymbolicEvaluationError,call,divide,negate,str} from './sympy.js';

const zero=()=>Integer(0),one=()=>Integer(1);
const isInteger=value=>value?.op==='num'&&value.q===1n;
const isList=value=>value?.op==='List'||value?.op==='Tuple';
const isZero=value=>value.op==='num'?value.p===0n:value.op==='float'&&value.value===0;
const maxAxis=32;
const maxDeterminant=6;
const fail=(message,name)=>{throw new SymbolicEvaluationError(message,name);};
export const isMatrix=value=>value?.op==='Matrix';
export const matrix=(rows,cols,args)=>({op:'Matrix',name:`${rows}x${cols}`,rows,cols,args});
const at=(value,row,col)=>value.args[row*value.cols+col];

function dimension(value){
  if(!isInteger(value)||value.p<0n)fail('Matrix dimensions must be nonnegative integers.');
  if(value.p>BigInt(maxAxis))fail('Matrix dimensions exceed the supported size.');
  return Number(value.p);
}

function build(rows,cols,entry){
  if(rows>maxAxis||cols>maxAxis)fail('Matrix dimensions exceed the supported size.');
  return matrix(rows,cols,Array.from({length:rows*cols},(_,i)=>entry(Math.floor(i/cols),i%cols)));
}

export function constructMatrix(args){
  if(!args.length)return matrix(0,0,[]);
  if(args.length===1){
    const [data]=args;
    if(isMatrix(data))return data;
    if(!isList(data))fail('Data type not understood; expecting list of lists or lists of values.','TypeError');
    const rows=data.args;
    if(!rows.length)return matrix(0,0,[]);
    if(!rows.some(isList))return build(rows.length,1,row=>rows[row]);
    const cols=rows[0].args?.length;
    if(!rows.every(row=>isList(row)&&row.args.length===cols))fail('mismatched dimensions');
    return build(rows.length,cols,(row,col)=>rows[row].args[col]);
  }
  if(args.length===3&&isList(args[2])){
    const rows=dimension(args[0]),cols=dimension(args[1]),values=args[2].args;
    if(values.length!==rows*cols)fail('List length should be equal to rows*columns');
    return matrix(rows,cols,values);
  }
  fail('Data type not understood; expecting list of lists or lists of values.','TypeError');
}

export function identityMatrix(size){
  const n=dimension(size);
  return build(n,n,(row,col)=>Integer(row===col?1:0));
}

export function diagonalMatrix(values){
  const blocks=values.map(value=>isMatrix(value)?value:matrix(1,1,[value]));
  const rows=blocks.reduce((sum,block)=>sum+block.rows,0);
  const cols=blocks.reduce((sum,block)=>sum+block.cols,0);
  const result=build(rows,cols,zero);
  let firstRow=0,firstCol=0;
  for(const block of blocks){
    for(let i=0;i<block.rows;i++)
      for(let j=0;j<block.cols;j++)result.args[(firstRow+i)*cols+firstCol+j]=at(block,i,j);
    firstRow+=block.rows;
    firstCol+=block.cols;
  }
  return result;
}

export function matrixIndex(value,indices){
  if(!isMatrix(value))fail(`'${value.op}' object has no attribute '__getitem__'`,'TypeError');
  const index=(part,length)=>{
    if(!isInteger(part))fail('Invalid index, a[i,j]','IndexError');
    const i=part.p<0n?BigInt(length)+part.p:part.p;
    if(i<0n||i>=BigInt(length))fail(`Index out of range: a[${part.p}]`,'IndexError');
    return Number(i);
  };
  if(indices.length===1)return value.args[index(indices[0],value.args.length)];
  if(indices.length===2)return at(value,index(indices[0],value.rows),index(indices[1],value.cols));
  fail('Invalid index, a[i,j]','IndexError');
}

export function matrixAdd(values){
  const base=values.find(isMatrix);
  const scalar=values.find(value=>!isMatrix(value));
  if(scalar){
    const type=scalar.op==='symbol'?'symbol.Symbol':
      scalar.op==='float'?'numbers.Float':
      scalar.op==='num'?(scalar.p===0n?'numbers.Zero':scalar.q===1n?'numbers.Integer':'numbers.Rational'):
      scalar.op.toLowerCase()+'.'+scalar.op;
    fail(`cannot add matrix and <class 'sympy.core.${type}'>`,'TypeError');
  }
  if(!values.every(value=>value.rows===base.rows&&value.cols===base.cols))
    fail('Matrix size mismatch.','ShapeError');
  return matrix(base.rows,base.cols,base.args.map((_,i)=>Add(...values.map(value=>value.args[i]))));
}

export function matrixMultiply(left,right){
  if(!isMatrix(left)&&!isMatrix(right))return Mul(left,right);
  if(!isMatrix(left))return matrix(right.rows,right.cols,right.args.map(entry=>Mul(left,entry)));
  if(!isMatrix(right))return matrix(left.rows,left.cols,left.args.map(entry=>Mul(entry,right)));
  if(left.cols!==right.rows)fail('Matrix size mismatch.','ShapeError');
  return build(left.rows,right.cols,(row,col)=>{
    const terms=Array.from({length:left.cols},(_,i)=>Mul(at(left,row,i),at(right,i,col)));
    return Add(...terms);
  });
}

export function matrixPower(value,exponent){
  if(value.rows!==value.cols)fail('','NonSquareMatrixError');
  if(!isInteger(exponent)||exponent.p>32n||exponent.p< -32n)fail('Expected a bounded integer matrix exponent.');
  let n=exponent.p<0n?-exponent.p:exponent.p, factor=exponent.p<0n?matrixOperation('inv',value):value;
  let result=identityMatrix(Integer(value.rows));
  while(n){
    if(n%2n)result=matrixMultiply(result,factor);
    n/=2n;
    if(n)factor=matrixMultiply(factor,factor);
  }
  return result;
}

const minor=(value,row,col)=>build(value.rows-1,value.cols-1,
  (i,j)=>at(value,i+(i>=row?1:0),j+(j>=col?1:0)));
function determinant(value){
  if(!value.rows)return one();
  if(value.rows===1)return value.args[0];
  return Add(...Array.from({length:value.cols},(_,col)=>{
    const entry=at(value,0,col);
    if(isZero(entry))return entry;
    const term=Mul(entry,determinant(minor(value,0,col)));
    return col%2?negate(term):term;
  }));
}

function inverse(value){
  const n=value.rows,identity=identityMatrix(Integer(n));
  const rows=Array.from({length:n},(_,i)=>Array.from({length:2*n},(_,j)=>
    j<n?at(value,i,j):at(identity,i,j-n)));
  // The archived default inverse runs rref on the augmented matrix.
  // Compound symbolic pivots reach the frozen runtime's missing simplify dependency.
  let rank=0;
  for(let col=0;col<2*n&&rank<n;col++){
    let pivot=rank;
    for(;pivot<n;pivot++){
      const entry=rows[pivot][col];
      if(entry.args?.length)throw new MissingOrderError();
      if(!isZero(entry))break;
    }
    if(pivot===n)continue;
    if(col>=n)break;
    [rows[rank],rows[pivot]]=[rows[pivot],rows[rank]];
    const divisor=rows[rank][col];
    rows[rank]=rows[rank].map(entry=>divide(entry,divisor));
    for(let i=0;i<n;i++){
      if(i===rank)continue;
      const multiplier=rows[i][col];
      if(!isZero(multiplier))
        rows[i]=rows[i].map((entry,j)=>Add(entry,negate(Mul(multiplier,rows[rank][j]))));
    }
    rank++;
  }
  if(rank!==n){
    // rref simplifies the remaining augmented pivots before checking rank.
    for(const row of rows.slice(rank))
      if(row.slice(n).some(entry=>entry.args?.length))throw new MissingOrderError();
    fail('Matrix det == 0; not invertible.');
  }
  return build(n,n,(row,col)=>rows[row][col+n]);
}

export const matrixMethods=new Set(['det','trace','transpose','inv']);
export function matrixOperation(name,value){
  if(!isMatrix(value))fail(`Expected a Matrix for ${name}()`,'TypeError');
  if(name==='transpose')return build(value.cols,value.rows,(row,col)=>at(value,col,row));
  if(value.rows!==value.cols)fail('','NonSquareMatrixError');
  if(name==='trace')return Add(...Array.from({length:value.rows},(_,i)=>at(value,i,i)));
  if(value.rows>maxDeterminant)fail('Matrix order exceeds the supported size.');
  return name==='det'?call('expand',determinant(value)):inverse(value);
}

export function matrixString(value){
  const rows=Array.from({length:value.rows},(_,i)=>value.args.slice(i*value.cols,(i+1)*value.cols));
  return 'Matrix(['+rows.map(row=>'['+row.map(entry=>str(entry)).join(', ')+']').join(', ')+'])';
}
