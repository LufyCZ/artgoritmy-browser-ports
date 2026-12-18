export const pyDiv = (a,b) => {
  if(b===0||b===0n)throw new Error('integer division or modulo by zero');
  if(typeof a==='bigint'||typeof b==='bigint'){a=BigInt(a);b=BigInt(b);const q=a/b;return a%b!==0n&&(a<0n)!==(b<0n)?q-1n:q;}
  return Math.floor(a/b);
};
export const mod = (a,b) => a-Math.floor(a/b)*b;
export const pyRound = n => n<0?-Math.floor(-n+0.5):Math.floor(n+0.5);
// The original Win32 Python 2.7 decimal encoder operates on UTF-16 code units.
const decimalZeros=[
  0x0660,0x06f0,0x07c0,0x0966,0x09e6,0x0a66,0x0ae6,0x0b66,0x0be6,0x0c66,
  0x0ce6,0x0d66,0x0e50,0x0ed0,0x0f20,0x1040,0x1090,0x17e0,0x1810,0x1946,
  0x19d0,0x1a80,0x1a90,0x1b50,0x1bb0,0x1c40,0x1c50,0xa620,0xa8d0,0xa900,
  0xa9d0,0xaa50,0xabf0,0xff10
];
export class PythonIntegerError extends Error {
  constructor(message,name='ValueError') {
    super(message);
    this.name=name;
  }
}

function literalRepr(text) {
  const quote=text.includes("'")&&!text.includes('"')?'"':"'";
  const escaped=text.replace(/[\x00-\x1f\x7f-\xff\\"']/g,char=>{
    if(char===quote||char==='\\')return '\\'+char;
    if(char==='"'||char==="'")return char;
    return '\\x'+char.charCodeAt(0).toString(16).padStart(2,'0');
  });
  return quote+escaped+quote;
}

export function int(text) {
  const encoded=String(text)
    .replace(/[\x09-\x0d\x1c-\x1f\x85\xa0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/g,' ')
    .replace(/[\u0100-\uffff]/g,char=>{
      const code=char.charCodeAt(0),zero=decimalZeros.find(start=>code>=start&&code<start+10);
      return zero===undefined?char:String(code-zero);
    });
  const invalid=/[^\x01-\xff]+/.exec(encoded);
  if(invalid){
    const [chars]=invalid,start=invalid.index;
    const code=chars.charCodeAt(0).toString(16).padStart(chars[0]==='\0'?2:4,'0');
    const unit=chars[0]==='\0'?'x':'u';
    const location=chars.length===1
      ? "character u'\\"+unit+code+"' in position "+start
      : 'characters in position '+start+'-'+(start+chars.length-1);
    throw new PythonIntegerError("'decimal' codec can't encode "+location+': invalid decimal Unicode string','UnicodeEncodeError');
  }
  const literal=encoded.replace(/^ +/,'');
  if(!/^[+-]?\d+ *$/.test(literal))
    throw new PythonIntegerError('invalid literal for int() with base 10: '+literalRepr(literal.slice(0,200)));
  const n=BigInt(literal);
  return n<=BigInt(Number.MAX_SAFE_INTEGER)&&n>=BigInt(Number.MIN_SAFE_INTEGER)?Number(n):n;
}
export function linspace(start,stop,num) {
  num=Math.trunc(Number(num));
  if(num<=0)return new Float64Array(0);
  const a=new Float64Array(num);
  const delta=typeof start==='bigint'||typeof stop==='bigint'?Number(BigInt(stop)-BigInt(start)):stop-start;
  const step=delta/(num-1),first=Number(start);
  for(let i=0;i<num;i++)a[i]=num===1?first:i*step+first;
  if(num>1)a[num-1]=Number(stop);
  return a;
}
export function sample(expr,xx,yy,evaluate) {
  const data=new Float64Array(xx.length*yy.length);
  for(let j=0;j<yy.length;j++)for(let i=0;i<xx.length;i++)data[j*xx.length+i]=evaluate(expr,xx[i],yy[j]);
  return {data,width:xx.length,height:yy.length};
}
