// Symbolic Float evaluation rounds after computing the trigonometric
// function at higher precision. This is separate from NumPy grid sampling.
const precision=192n;
const unit=1n<<precision;
const unitSquared=unit*unit;
const halfPi=0x1921fb54442d18469898cc51701b839a252049c1114cf98e8n;
const floatBits=new DataView(new ArrayBuffer(8));

export function symbolicTrig(name,value) {
  const magnitude=Math.abs(value);
  if(magnitude<2**-28)return name==='cos'?1:value;
  if(!Number.isFinite(magnitude)||magnitude>=2**30)return Math[name](value);

  floatBits.setFloat64(0,magnitude);
  const bits=floatBits.getBigUint64(0);
  const mantissa=(bits&0xfffffffffffffn)|0x10000000000000n;
  const angle=mantissa<<((bits>>52n)-1075n+precision);
  const quadrant=(angle+halfPi/2n)/halfPi;
  const reduced=angle-quadrant*halfPi,squared=reduced*reduced;
  let sin=reduced,cos=unit,sinTerm=sin,cosTerm=cos;
  for(let k=2n;sinTerm||cosTerm;k+=2n){
    sinTerm=-sinTerm*squared/(unitSquared*k*(k+1n));
    cosTerm=-cosTerm*squared/(unitSquared*k*(k-1n));
    sin+=sinTerm;
    cos+=cosTerm;
  }
  switch(Number(quadrant&3n)){
    case 1: [sin,cos]=[cos,-sin];break;
    case 2: [sin,cos]=[-sin,-cos];break;
    case 3: [sin,cos]=[-cos,sin];break;
  }
  if(value<0)sin=-sin;
  if(name==='tan'&&!cos)return Math.tan(value);
  const fixed=name==='sin'?sin:name==='cos'?cos:sin*unit/cos;
  const magnitudeFixed=fixed<0n?-fixed:fixed;
  const drop=BigInt(magnitudeFixed.toString(2).length-57);
  if(drop<=0n)return Number(fixed)/Number(unit);
  // The bundled evaluator computes at 57 bits, then rounds the Float to 53.
  const head=magnitudeFixed>>drop;
  const tail=magnitudeFixed-(head<<drop),half=1n<<(drop-1n);
  const rounded=(head+(tail>half||tail===half&&(head&1n)===1n?1n:0n))<<drop;
  return Number(fixed<0n?-rounded:rounded)/Number(unit);
}
