// Expand desktop macros before type adaptation; WebGL must see the selected desktop branch.
export const lexGLSL = text => text.match(/0[xX][\da-fA-F]+[uU]?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fFuU]?|[A-Za-z_]\w*|##|<<=|>>=|\+\+|--|&&|\|\||\^\^|==|!=|<=|>=|<<|>>|[+*/%&|^\-]=|\S/g) || [];

function pasteTokens(body,name) {
  const result=[];
  for(let i=0;i<body.length;i++) {
    const token=body[i];
    if(token!=='##'){result.push(token);continue;}
    const left=result.pop(),right=body[++i];
    if(left===undefined||right===undefined||right==='##')throw new Error(`Invalid token paste in shader macro ${name}.`);
    if(left===null||right===null){result.push(left??right);continue;}
    const joined=left+right,tokens=lexGLSL(joined);
    if(tokens.length!==1||tokens[0]!==joined||joined==='##')throw new Error(`Invalid token paste in shader macro ${name}.`);
    result.push(joined);
  }
  return result.filter(token=>token!==null);
}

export function preprocessGLSL(source) {
  const macros = new Map([['__VERSION__', {body:['330']}], ['GL_core_profile', {body:['1']}]]);
  const lines = source.replace(/\\\r?\n/g, '\u0001').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, text => text.replace(/[^\n\u0001]/g,' ')).split(/\r?\n/);
  const stack = [], output = [];
  let active = true, lineNumber = 1, sourceNumber = 0;
  function expand(tokens, disabled = new Set(), locations = []) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const name = tokens[i], macro = macros.get(name);
      let expansionLine=locations[i]??lineNumber;
      if (name === '__LINE__') { out.push(String(expansionLine)); continue; }
      if (name === '__FILE__') { out.push(String(sourceNumber)); continue; }
      if (!macro || disabled.has(name)) { out.push(name); continue; }
      let body = macro.body;
      if (macro.params) {
        if (tokens[i+1] !== '(') { out.push(name); continue; }
        const args = []; let arg = [], nesting = 0, end = i + 2;arg.lines=[];
        for (; end < tokens.length; end++) {
          const token = tokens[end];
          if (token === ')' && nesting === 0) { if (arg.length || macro.params.length) args.push(arg); break; }
          if (token === ',' && nesting === 0) { args.push(arg); arg = [];arg.lines=[]; continue; }
          if (token === '(') nesting++; if (token === ')') nesting--;
          arg.push(token);arg.lines.push(locations[end]??lineNumber);
        }
        if (end === tokens.length) throw Object.assign(new Error(`Unterminated shader macro ${name}.`),{incompleteMacro:true});
        if (args.length !== macro.params.length) throw new Error(`Invalid arguments to shader macro ${name}.`);
        i = end;expansionLine=locations[end]??lineNumber;
        const values = new Map(macro.params.map((param,index)=>[param,expand(args[index],disabled,args[index].lines)]));
        // The reference desktop compiler expands arguments before pasting.
        // A missing operand is a placemarker, not a neighboring body token.
        body = body.flatMap((token,index)=>{
          const value=values.get(token);
          if(!value)return [token];
          return !value.length&&(body[index-1]==='##'||body[index+1]==='##')?[null]:value;
        });
      }
      const hidden=new Set([...disabled,name]);
      if(macro.body.includes('##'))body=pasteTokens(body,name);
      let replacement=expand(body,hidden,body.map(()=>expansionLine));
      while(macros.get(replacement.at(-1))?.params && tokens[i+1]==='(') {
        let end=i+1,nesting=0;
        do {if(tokens[end]==='(')nesting++;if(tokens[end]===')')nesting--;end++;}while(end<tokens.length&&nesting);
        if(nesting)throw Object.assign(new Error(`Unterminated shader macro ${name}.`),{incompleteMacro:true});
        replacement=expand([...replacement,...tokens.slice(i+1,end)],hidden,[...replacement.map(()=>expansionLine),...locations.slice(i+1,end)]);i=end-1;
      }
      out.push(...replacement);
    }
    return out;
  }
  function condition(text) {
    const defined = text.replace(/\bdefined\s*(?:\(\s*([A-Za-z_]\w*)\s*\)|([A-Za-z_]\w*))/g, (_,a,b)=>macros.has(a||b)?'1':'0');
    const tokens = expand(lexGLSL(defined)); let pos = 0;
    if(!tokens.length)throw new Error('Shader #if or #elif has no expression.');
    // The desktop preprocessor uses signed 64-bit intermediates, including
    // for literals with a U suffix. Shader expression types are separate.
    const signed = value => BigInt.asIntN(64,value);
    const shift = value => BigInt.asUintN(6,value);
    const literal = token => {
      const bare=token.replace(/[uU]$/,'');
      const value=BigInt(/^0[0-7]+$/.test(bare)?'0o'+bare.slice(1):bare);
      return value>0x7fffffffffffffffn?0x7fffffffffffffffn:value;
    };
    const priority = {'||':1,'&&':3,'|':4,'^':5,'&':6,'==':7,'!=':7,'<':8,'>':8,'<=':8,'>=':8,'<<':9,'>>':9,'+':10,'-':10,'*':11,'/':11,'%':11};
    function expression(min = 0) {
      const token = tokens[pos++]; let value;
      if (['!','~','+','-'].includes(token)) {
        const rhs=expression(12); value=token==='!'?BigInt(!rhs):token==='~'?~rhs:token==='-'?signed(-rhs):rhs;
      } else if (token==='(') { value=expression(); if(tokens[pos++]!==')') throw new Error('Invalid shader #if expression.'); }
      else if (/^\d/.test(token || '')) {
        if(!/^(?:0[xX][\da-fA-F]+|[1-9]\d*|0[0-7]*)[uU]?$/.test(token))throw new Error('Invalid integer in shader #if.');
        value=literal(token);
      }
      else if(/^[A-Za-z_]\w*$/.test(token||'')&&token!=='defined')value=0n;
      else throw new Error('Invalid shader #if expression.');
      while(pos<tokens.length) {
        const op=tokens[pos], prec=priority[op];
        if(!prec || prec<min) break;
        pos++; const rhs=expression(prec+1);
        // The reference desktop compiler evaluates both logical operands
        // before selecting a branch and diagnoses zero divisors in either.
        if(rhs===0n&&(op==='/'||op==='%'))throw new Error(op==='/'?
          'Division by 0 in shader preprocessor directive.':'Zero modulus in shader preprocessor directive.');
        switch(op) {
          case '||':value=BigInt(!!value||!!rhs);break; case '&&':value=BigInt(!!value&&!!rhs);break;
          case '|':value|=rhs;break;case '^':value^=rhs;break;case '&':value&=rhs;break;
          case '==':value=BigInt(value===rhs);break;case '!=':value=BigInt(value!==rhs);break;
          case '<':value=BigInt(value<rhs);break;case '>':value=BigInt(value>rhs);break;case '<=':value=BigInt(value<=rhs);break;case '>=':value=BigInt(value>=rhs);break;
          case '<<':value=signed(value<<shift(rhs));break;case '>>':value>>=shift(rhs);break;
          case '+':value=signed(value+rhs);break;case '-':value=signed(value-rhs);break;case '*':value=signed(value*rhs);break;
          case '/':value=signed(value/rhs);break;case '%':value%=rhs;break;
        }
      }
      return value;
    }
    const result=expression(); if(pos!==tokens.length) throw new Error('Invalid shader #if expression.'); return !!result;
  }
  for (let index=0; index<lines.length; index++) {
    let line=lines[index], extraLines=(line.match(/\u0001/g)||[]).length;
    line=line.replace(/\u0001/g,'');
    const directive = line.match(/^\s*#\s*(\w+)\b(.*)$/);
    let result = '';
    if (!directive && active) {
      while(true) {
        try {
          const tokens=lexGLSL(line), locations=[];let cursor=0,currentLine=lineNumber;
          for(const token of tokens) {
            const start=line.indexOf(token,cursor);currentLine+=(line.slice(cursor,start).match(/\n/g)||[]).length;
            locations.push(currentLine);cursor=start+token.length;
          }
          result=expand(tokens,new Set(),locations).join(' ');break;
        }
        catch(error) {
          if(!error.incompleteMacro || index+1===lines.length || /^\s*#/.test(lines[index+1]))throw error;
          const next=lines[++index];extraLines+=1+(next.match(/\u0001/g)||[]).length;line+='\n'+next.replace(/\u0001/g,'');
        }
      }
    }
    else if(directive) {
      const [,name,tail] = directive;
      if(['ifdef','ifndef','undef'].includes(name)&&!/^\s*[A-Za-z_]\w*\s*$/.test(tail))throw new Error(`Invalid shader #${name}.`);
      if(['else','endif'].includes(name)&&tail.trim())throw new Error(`Unexpected tokens after shader #${name}.`);
      if (['if','ifdef','ifndef'].includes(name)) {
        const selected=active && (name==='if'?condition(tail):name==='ifdef'?macros.has(tail.trim()):!macros.has(tail.trim()));
        stack.push({parent:active,selected,otherwise:false}); active=selected;
      } else if (name==='elif' || name==='else') {
        const state=stack.at(-1); if(!state || state.otherwise) throw new Error(`Unexpected shader #${name}.`);
        active=state.parent && !state.selected && (name==='else'||condition(tail));
        state.selected ||= active; state.otherwise=name==='else';
      } else if (name==='endif') {
        const state=stack.pop(); if(!state) throw new Error('Unexpected shader #endif.'); active=state.parent;
      } else if (active) {
        if(name==='define') {
          const m=tail.match(/^\s*([A-Za-z_]\w*)(\(([^)]*)\))?(.*)$/);
          if(!m) throw new Error('Invalid shader #define.');
          const params=m[2]?(m[3].trim()?m[3].split(',').map(p=>p.trim()):[]):undefined;
          const body=lexGLSL(m[4]),macro={params,body};
          if(/^GL_|__/.test(m[1])||body.includes('#')||body[0]==='##'||body.at(-1)==='##'||
            body.some((token,index)=>token==='##'&&body[index+1]==='##'))throw new Error(`Invalid shader macro ${m[1]}.`);
          if(params&&(new Set(params).size!==params.length||params.some(p=>!/^[_A-Za-z]\w*$/.test(p))))throw new Error(`Invalid parameters to shader macro ${m[1]}.`);
          if(macros.has(m[1])&&JSON.stringify(macros.get(m[1]))!==JSON.stringify(macro))throw new Error(`Shader macro ${m[1]} redefined.`);
          macros.set(m[1],macro);
        } else if(name==='undef') macros.delete(tail.trim());
        else if(name==='error') throw new Error(tail.trim());
        else if(name==='line') {
          const values=expand(lexGLSL(tail)).map(Number); lineNumber=values[0]-1; if(values.length>1) sourceNumber=values[1];
          result=`#line ${values.join(' ')}`;
        } else result=`#${name}${tail}`;
      }
    }
    output.push(result+'\n'.repeat(extraLines)); lineNumber+=1+extraLines;
  }
  if(stack.length) throw new Error('Unterminated shader #if.');
  return output.join('\n');
}
