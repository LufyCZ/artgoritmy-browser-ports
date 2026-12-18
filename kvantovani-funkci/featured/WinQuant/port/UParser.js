import {TParserStack,EStackEmpty} from './UParserStack.js';
import {Single,Round,Trunc,RNG,EOverflow,EUnderflow,EMathError} from './Delphi.js';
import {sinX87,cosX87,tanX87,powerX87,sinhX87,coshX87,tanhX87,atanhX87,angleX87,hypotX87,moduloX87,decimalSingleX87} from './X87.js';
const Identifiers=['RNDSGN','ACOSH','ASINH','ATANH','COTAN','RANDG','ROUND','TRUNC','ATAN','ACOS','ASIN','COSH','FRAC','SINH','SQRT','TANH','ABS','COS','ANG','EXP','HPT','LOG','MAX','MIN','RND','SIN','SGN','SQR','TAN','LN','PI','X','Y','+','*','/','^','%','(',')'];
const Unary=new Set(['NEG','ABS','ATAN','COS','EXP','LN','ROUND','SIN','SQR','SQRT','TRUNC','ACOS','ACOSH','ASIN','ASINH','ATANH','COSH','COTAN','SINH','TAN','TANH','FRAC','SGN']);
const Binary=new Set(['+','-','*','/','ANG','%','^','HPT','LOG','MAX','MIN','RANDG']);
const Values=new Set(['NUM','X','Y','PI','RND','RNDSGN']);
export class EParseError extends Error {}
export {EOverflow,EUnderflow};
export class TParser {
  constructor(random=RNG,randomize=true){this.ParseString='';this.MathError=false;this.XVar=0;this.YVar=0;this.Result=0;this.PreparedStack=new TParserStack();this.TmpStack=new TParserStack();this.CopyStack=new TParserStack();this.random=random;if(randomize)random.Randomize();}
  Read(awaiting){
    const s=this.ParseString;
    while(this.Pos<=s.length&&s[this.Pos-1]===' ')this.Pos++;
    if(this.Pos>s.length)return {ItemType:'EOL'};
    this.PrevPos=this.Pos;
    const ch=s[this.Pos-1].toUpperCase();
    if(/[0-9]/.test(ch)) {
      // Delphi Val consumes a numeric prefix on its second call, not JS parseFloat's Infinity or hex syntax.
      const rest=s.slice(this.Pos-1),m=rest.match(/^\d+(?:\.\d*)?(?:[eE][+-]?\d+)?/);
      let str=m[0];
      if(/[eE]/.test(rest[str.length]||'')&&str.length<rest.length)throw new EParseError('Invalid floating point operation');
      this.Pos+=str.length;return {ItemType:'NUM',Value:decimalSingleX87(str)};
    }
    if(ch==='-'){this.Pos++;return {ItemType:awaiting?'NEG':'-'};}
    for(const id of Identifiers)if(s.slice(this.Pos-1,this.Pos-1+id.length).toUpperCase()===id){this.Pos+=id.length;return {ItemType:id};}
    this.Pos++;return {ItemType:'ERROR'};
  }
  Priority(token){const t=token.ItemType;return Unary.has(t)?20:t==='^'?15:['*','/','%'].includes(t)?10:['+','-'].includes(t)?5:Binary.has(t)?3:-1;}
  Calculate(token){
    const t=token.ItemType;let out;
    try {
    if(Unary.has(t)||Binary.has(t)){
      if(this.TmpStack.Empty())throw new EParseError('INTERNAL ERROR: Not enough operands on position '+this.PrevPos);
      const A=this.TmpStack.Pop().Value;
      switch(t){
        case 'NEG':out=-A;break;case 'ABS':out=Math.abs(A);break;case 'ATAN':out=Math.atan(A);break;case 'COS':out=cosX87(A);break;case 'EXP':out=Math.exp(A);break;
        case 'LN':if(A>0)out=Math.log(A);else this.MathError=true;break;
        case 'ROUND':out=Round(A);break;case 'SIN':out=sinX87(A);break;case 'SQR':out=A*A;break;
        case 'SQRT':if(A>0)out=Math.sqrt(A);else this.MathError=true;break;case 'TRUNC':out=Trunc(A);break;
        case 'ACOS':if(A>=-1&&A<=1)out=Math.acos(A);else this.MathError=true;break;
        // Delphi ArcCosh explicitly returns zero at and below one.
        case 'ACOSH':out=A<=1?0:Math.acosh(A);break;
        case 'ASIN':if(A>=-1&&A<=1)out=Math.asin(A);else this.MathError=true;break;
        case 'ASINH':out=A===0?0:Math.asinh(A);break;
        case 'ATANH':if(A>-1&&A<1)out=atanhX87(A);else this.MathError=true;break;
        case 'COSH':out=coshX87(A);break;
        case 'COTAN':if(sinX87(A)!==0)out=1/tanX87(A);else this.MathError=true;break;
        case 'SINH':out=sinhX87(A);break;
        case 'TAN':if(cosX87(A)!==0)out=tanX87(A);else this.MathError=true;break;
        // FRAC subtracts an x87 floating-point integer, not a Delphi Int64.
        case 'TANH':out=tanhX87(A);break;case 'FRAC':out=A-Math.trunc(A);break;case 'SGN':out=A>0?1:-1;break;
        default:{
          if(this.TmpStack.Empty())throw new EParseError('INTERNAL ERROR: Not enough operands on position '+this.PrevPos);
          const B=this.TmpStack.Pop().Value;
          switch(t){
            case '+':out=B+A;break;case '-':out=B-A;break;case '*':out=B*A;break;case '/':if(A!==0)out=B/A;else this.MathError=true;break;
            case '%':if(A!==0)out=moduloX87(B,A);else this.MathError=true;break;
            case '^':if((A===Math.trunc(A)||B>=0)&&(B!==0||A>=0))out=powerX87(B,A);else this.MathError=true;break;
            case 'HPT':out=hypotX87(B,A);break;
            case 'ANG':out=angleX87(B,A);break;
            case 'LOG':if(B>1&&A>0)out=Math.log(A)/Math.log(B);else this.MathError=true;break;
            case 'MAX':out=Math.max(B,A);break;case 'MIN':out=Math.min(B,A);break;case 'RANDG':out=this.random.RandG(B,A);break;
          }
        }
      }
    }else switch(t){case 'NUM':out=token.Value;break;case 'X':out=this.XVar;break;case 'Y':out=this.YVar;break;case 'RND':out=this.random.Random();break;case 'PI':out=Math.PI;break;case 'RNDSGN':out=this.random.Random()<.5?-1:1;break;}
    } catch(e) { if(e instanceof EMathError)this.MathError=true;else throw e; }
    if(Number.isNaN(out))this.MathError=true;
    if(!this.MathError&&(!Number.isFinite(out)||!Number.isFinite(Single(out))))throw new EOverflow();
    return {ItemType:'NUM',Value:Single(out)};
  }
  Prepare(){
    this.PreparedStack.ClearStack();this.TmpStack.ClearStack();this.Pos=1;let awaiting=true;
    while(this.Pos<=this.ParseString.length){
      const token=this.Read(awaiting),t=token.ItemType;
      if(t==='ERROR')throw new EParseError('ERROR: Syntax error on position '+this.PrevPos);
      if((t==='('||Values.has(t)||Unary.has(t))&&!awaiting)throw new EParseError('ERROR: Awaiting right bracket or binary operator on position '+this.PrevPos);
      if((t===')'||Binary.has(t))&&awaiting)throw new EParseError('ERROR: Awaiting left bracket, number, variable, nulary or unary operator on position '+this.PrevPos);
      if(Values.has(t))this.PreparedStack.Push(token);
      else if(Unary.has(t)||Binary.has(t)){
        while(!this.TmpStack.Empty()&&this.TmpStack.Peek().ItemType!=='('&&this.Priority(this.TmpStack.Peek())>this.Priority(token))this.PreparedStack.Push(this.TmpStack.Pop());
        this.TmpStack.Push(token);
      }else if(t==='(')this.TmpStack.Push(token);
      else if(t===')'){
        try{while(this.TmpStack.Peek().ItemType!=='(')this.PreparedStack.Push(this.TmpStack.Pop());this.TmpStack.Pop();}
        catch(e){if(e instanceof EStackEmpty)throw new EParseError('ERROR: Too many right brackets on position '+this.PrevPos);throw e;}
      }
      if(Values.has(t)||t===')')awaiting=false;else if(Unary.has(t)||Binary.has(t)||t==='(')awaiting=true;
    }
    if(awaiting)throw new EParseError('ERROR: Unexpected end of equation');
    while(!this.TmpStack.Empty()){const t=this.TmpStack.Pop();if(Unary.has(t.ItemType)||Binary.has(t.ItemType))this.PreparedStack.Push(t);else throw new EParseError('ERROR: Missing right bracket on position '+this.Pos);}
    this.PreparedStack.Reverse();
  }
  Evaluate(){
    this.MathError=false;this.TmpStack.ClearStack();this.CopyStack.Copy(this.PreparedStack);
    while(!this.CopyStack.Empty()){const t=this.CopyStack.Pop();if(Values.has(t.ItemType)||Unary.has(t.ItemType)||Binary.has(t.ItemType))this.TmpStack.Push(this.Calculate(t));else throw new EParseError('INTERNAL ERROR: Operators error');if(this.MathError)return;}
    if(this.TmpStack.Empty())throw new EParseError('ERROR: Unexpected end of equation');this.Result=this.TmpStack.Pop().Value;if(!this.TmpStack.Empty())throw new EParseError('ERROR: Unexpected end of equation');
  }
}
// Tags and state transitions follow TSyntaxTester, including DeleteTag's retained number state.
export class TSyntaxTester {
  constructor(){this.Reset();}
  Reset(){this.LastButtonTag=9;this.OpenedBrackets=0;this.PartOfNumber=0;this.TagArray=[];}
  AddTag(Tag,Caption){
    const L=this.LastButtonTag,P=this.PartOfNumber;
    if([9,0,4,3].includes(L)&&![0,6,2,5,3].includes(Tag))return;
    if(L===5&&((P===3&&Tag!==6)||(P!==3&&![0,6,2,5,3].includes(Tag))))return;
    if([1,2].includes(L)&&![1,4,5].includes(Tag))return;
    if(L===6&&(![1,4,5,6,7,8].includes(Tag)||(P===1&&Tag===7)||(P===2&&[7,8].includes(Tag))))return;
    if(L===7&&Tag!==6)return;if(L===8&&![6,5].includes(Tag))return;if(Tag===1&&this.OpenedBrackets===0)return;
    if(Tag===7)this.PartOfNumber=1;else if(Tag===8)this.PartOfNumber=2;else if(Tag===5)this.PartOfNumber=L===8?3:0;else if(Tag!==6)this.PartOfNumber=0;
    if(Tag===0)this.OpenedBrackets++;if(Tag===1)this.OpenedBrackets--;this.LastButtonTag=Tag;Caption=Caption.toLowerCase();
    if(Tag===3){Caption+='(';Tag=0;this.OpenedBrackets++;}else if(Tag===4)Caption=' '+Caption+' ';
    this.TagArray.push({Tag,Caption});
  }
  DeleteTag(){if(this.TagArray.length){const t=this.TagArray.pop();if(t.Tag===0)this.OpenedBrackets--;if(t.Tag===1)this.OpenedBrackets++;this.LastButtonTag=this.TagArray.at(-1)?.Tag??9;}}
  GetString(){return this.TagArray.map(t=>t.Caption).join('');}
}
