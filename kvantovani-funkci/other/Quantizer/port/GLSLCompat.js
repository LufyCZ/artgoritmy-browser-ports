function matrixDimensions(type) {
  const match = /^mat([234])(?:x([234]))?$/.exec(type);
  if (!match) return undefined;
  const [, columns, rows = columns] = match;
  return {columns, rows};
}

function matrixType(columns, rows) {
  return columns === rows ? `mat${columns}` : `mat${columns}x${rows}`;
}

function vectorSize(type) {
  return /^vec([234])$/.exec(type)?.[1];
}

function matrixProductType(left, right) {
  const a = matrixDimensions(left), b = matrixDimensions(right);
  if (a && b && a.columns === b.rows) return matrixType(b.columns, a.rows);
  if (a && a.columns === vectorSize(right)) return `vec${a.rows}`;
  if (b && b.rows === vectorSize(left)) return `vec${b.columns}`;
  return undefined;
}

// Desktop GLSL 330 allows implicit int/uint -> float conversions, including overloads.
export function promoteImplicitIntegers(source, onCall) {
  const builtinType = /^(?:void|float|int|uint|bool|[biu]?vec[234]|mat[234](?:x[234])?|[iu]?sampler\w+)$/;
  const tokens = [...source.matchAll(/^\s*#[^\n]*|\/\*[\s\S]*?\*\/|\/\/[^\n]*|0[xX][\da-fA-F]+[uU]?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fFuU]?|[A-Za-z_]\w*|<<=|>>=|\+\+|--|&&|\|\||\^\^|==|!=|<=|>=|<<|>>|[+*/%&|^\-]=|\S/gm)]
    .filter(m => !/^\s*(?:#|\/\/|\/\*)/.test(m[0])).map(m => ({text:m[0],start:m.index,end:m.index+m[0].length}));
  const scopes = [new Map(Object.entries({gl_FragCoord:'vec4',gl_FrontFacing:'bool',gl_PointCoord:'vec2',gl_FragDepth:'float',gl_PrimitiveID:'int',gl_Position:'vec4'}))];
  const structs = new Map(), functions = new Map(), edits = new Map();
  const bridgesAt = new Map(), replacements = new Map();
  let bridgePrefix, bridgeCount=0;
  const lookup = name => { for(let i=scopes.length-1;i>=0;i--) if(scopes[i].has(name)) return scopes[i].get(name); };
  const resolveType = name => {
    const matrix = matrixDimensions(name);
    return matrix ? matrixType(matrix.columns, matrix.rows) : lookup('@type:'+name) || name;
  };
  const isType = name => builtinType.test(name || '') || structs.has(resolveType(name));
  const scalar = type => /^(?:float|vec|mat)/.test(type || '')?'float':/^(?:uint|uvec)/.test(type || '')?'uint':/^(?:bool|bvec)/.test(type || '')?'bool':/^(?:int|ivec)/.test(type || '')?'int':undefined;
  const integerType = type => ['int','uint'].includes(scalar(type)) && !type?.endsWith(']');
  const floatType = type => scalar(type)==='float' && !type?.endsWith(']');
  const floatVersion = type => /^[iu]vec/.test(type)?type.slice(1):'float';
  function promote(node, target) {
    if (!node || !integerType(node.type) || !floatType(target)) return;
    const cast = floatVersion(node.type);
    edits.set(`${node.start}:${node.end}`,{start:node.start,end:node.end,cast,comma:node.comma}); node.type=cast;
  }
  const common = (a,b) => floatType(a)?a:floatType(b)?b:a||b;
  const priority = {'=':1,'+=':1,'-=':1,'*=':1,'/=':1,'%=':1,'&=':1,'|=':1,'^=':1,'<<=':1,'>>=':1,'||':3,'^^':4,'&&':5,'|':6,'^':7,'&':8,'==':9,'!=':9,'<':10,'>':10,'<=':10,'>=':10,'<<':11,'>>':11,'+':12,'-':12,'*':13,'/':13,'%':13};
  let pos=0;
  const text = (offset=0)=>tokens[pos+offset]?.text;
  const take = value => { if(text()===value) {pos++;return true;} return false; };
  function expression(min=1) {
    let node=atom(); if(!node) return null;
    while(pos<tokens.length) {
      const op=text();
      if(op==='?' && min<=2) {
        pos++;const yes=expressionList(); if(!take(':')) break;
        const no=expression(2); if(!yes||!no) break;
        const type=common(yes.type,no.type);promote(yes,type);promote(no,type);
        node={start:node.start,end:no.end,type};continue;
      }
      const prec=priority[op]; if(!prec || prec<min) break;
      pos++;const rhs=expression(prec===1?prec:prec+1);if(!rhs) break;
      if(prec===1) promote(rhs,node.type);
      else if(!['&','|','^','<<','>>','&&','||','^^','%'].includes(op)) {
        const type=common(node.type,rhs.type);promote(node,type);promote(rhs,type);
      }
      const comparison=['==','!=','<','>','<=','>=','&&','||','^^'].includes(op);
      let type=prec===1?node.type:common(node.type,rhs.type);
      if(!comparison && prec!==1) {
        if(/^(?:[biu]?vec|mat)/.test(node.type||'')) type=node.type;
        else if(/^(?:[biu]?vec|mat)/.test(rhs.type||'')) type=rhs.type;
        if(op==='*') type=matrixProductType(node.type,rhs.type) ?? type;
      }
      node={start:node.start,end:rhs.end,type:comparison?'bool':type};
    }
    return node;
  }
  function expressionList() {
    let node=expression();
    while(node && take(',')) {
      const rhs=expression();
      if(!rhs) break;
      node={start:node.start,end:rhs.end,type:rhs.type,comma:true};
    }
    return node;
  }
  function acceptsArgument(parameter, actualType) {
    if(!parameter.type || !actualType) return false;
    if(parameter.type===actualType) return true;
    if(parameter.mode==='out') return integerType(parameter.type) && floatVersion(parameter.type)===actualType;
    return parameter.mode==='in' && integerType(actualType) && floatVersion(actualType)===parameter.type;
  }
  function spelledType(type, spelling, variable='') {
    const array=type.indexOf('[');
    return spelling + (variable ? ' '+variable : '') + (array===-1 ? '' : type.slice(array));
  }
  function outputBridge(token, signature, args, converted) {
    const key=converted.join(',');
    let name=signature.bridges.get(key);
    if(!name) {
      if(!bridgePrefix) {
        bridgePrefix='qt_output_';
        while(tokens.some(token=>token.text.startsWith(bridgePrefix))) {
          bridgePrefix=bridgePrefix.slice(0,-1)+'x_';
        }
      }
      name=bridgePrefix+bridgeCount++;
      signature.bridges.set(key,name);
      const variables=args.map((_,i)=>bridgePrefix+'arg'+i);
      const temporaries=args.map((_,i)=>bridgePrefix+'temp'+i);
      const formals=signature.params.map((p,i)=>p.mode+' '+(converted.includes(i)
        ? spelledType(args[i].type,args[i].type,variables[i])
        : spelledType(p.type,p.spelling,variables[i])));
      const locals=converted.map(i=>spelledType(signature.params[i].type,signature.params[i].spelling,temporaries[i])+';');
      const call=token.text+'('+variables.map((v,i)=>converted.includes(i)?temporaries[i]:v).join(',')+');';
      const copyBack=converted.map(i=>variables[i]+'='+args[i].type+'('+temporaries[i]+');');
      const returnType=spelledType(signature.type,signature.spelling);
      const result=bridgePrefix+'result';
      const saveResult=signature.type==='void'?'':spelledType(signature.type,signature.spelling,result)+'=';
      const finish=signature.type==='void'?'':'return '+result+';';
      // Define the bridge where the original declaration and its types
      // are visible. A fresh out argument is copied back by the outer
      // call, so an indexed l-value is still evaluated exactly once.
      const definition=` ${returnType} ${name}(${formals.join(',')}){${locals.join('')}${saveResult}${call}${copyBack.join('')}${finish}} `;
      bridgesAt.set(signature.end,(bridgesAt.get(signature.end)||'')+definition);
    }
    replacements.set(token.start,{end:token.end,name});
  }
  function callType(token,args) {
    let name=token.text;
    const signatures=functions.get(name);
    if(signatures) {
      const candidates=signatures.filter(f=>f.params.length===args.length &&
        f.params.every((p,i)=>acceptsArgument(p,args[i].type)));
      const exact=candidates.find(f=>f.params.every((p,i)=>p.type===args[i].type));
      const match=exact ?? (candidates.length===1 ? candidates[0] : undefined);
      if(match) {
        const outputs=[];
        match.params.forEach((p,i)=>{
          if(p.mode==='out' && p.type!==args[i].type) outputs.push(i);
          if(p.mode==='in') promote(args[i],p.type);
        });
        if(outputs.length && match.end!==undefined) outputBridge(token,match,args,outputs);
        return match.type;
      }
      return signatures[0].type;
    }
    if(isType(name)) {
      name=resolveType(name);
      if(structs.has(name)) [...structs.get(name).values()].forEach((type,i)=>promote(args[i],type));
      return name;
    }
    const floatOnly=/^(?:sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|asinh|acosh|atanh|pow|exp|log|exp2|log2|sqrt|inversesqrt|floor|ceil|trunc|round|roundEven|fract|mod|modf|mix|step|smoothstep|length|distance|dot|cross|normalize|faceforward|reflect|refract|matrixCompMult|outerProduct|transpose|determinant|inverse|dFdx|dFdy|fwidth|floatBitsToInt|floatBitsToUint|isnan|isinf)$/;
    if(floatOnly.test(name)) args.forEach((arg,i)=>{if(!(name==='mix'&&i===2&&scalar(arg.type)==='bool'))promote(arg,'float');});
    if(name==='step' || name==='smoothstep') return args.at(-1)?.type;
    if(name==='transpose') {
      const matrix=matrixDimensions(args[0]?.type);
      if(matrix) return matrixType(matrix.rows,matrix.columns);
    }
    if(name==='outerProduct') {
      const rows=vectorSize(args[0]?.type),columns=vectorSize(args[1]?.type);
      if(rows && columns) return matrixType(columns,rows);
    }
    if(['min','max','clamp','lessThan','lessThanEqual','greaterThan','greaterThanEqual','equal','notEqual'].includes(name) && args.some(a=>floatType(a.type))) args.forEach(arg=>promote(arg,'float'));
    if(['length','distance','dot','determinant','noise1'].includes(name))return 'float';
    if(/^noise[234]$/.test(name))return 'vec'+name.at(-1);
    if(['any','all'].includes(name))return 'bool';
    if(['isnan','isinf','lessThan','lessThanEqual','greaterThan','greaterThanEqual','equal','notEqual','not'].includes(name)) return /vec/.test(args[0]?.type||'')?'bvec'+args[0].type.at(-1):'bool';
    if(/^textureSize$/.test(name))return /1D/.test(args[0]?.type||'')?'int':/3D|Array/.test(args[0]?.type||'')?'ivec3':'ivec2';
    if(/^texture/.test(name) && name!=='textureSize') {
      promote(args[1],'float');
      if(name.includes('Grad')) {promote(args[2],'float');promote(args[3],'float');}
      if(name.includes('Lod'))promote(args[2],'float');
      const count=name.includes('Offset')?1:0;
      if(!name.includes('Grad')&&!name.includes('Lod')&&args.length===3+count)promote(args.at(-1),'float');
    }
    if(/^(?:texture|texelFetch)/.test(name))return /Shadow/.test(args[0]?.type||'')?'float':/^isampler/.test(args[0]?.type||'')?'ivec4':/^usampler/.test(args[0]?.type||'')?'uvec4':'vec4';
    if(name==='floatBitsToInt')return args[0]?.type.replace('vec','ivec').replace('float','int');
    if(name==='floatBitsToUint')return args[0]?.type.replace('vec','uvec').replace('float','uint');
    if(/^(?:int|uint)BitsToFloat$/.test(name))return args[0]?.type.replace(/^[iu]vec/,'vec').replace(/^(?:uint|int)$/,'float');
    return args[0]?.type;
  }
  function atom() {
    const token=tokens[pos];if(!token)return null;
    let node;
    if(['+','-','!','~','++','--'].includes(token.text)) {
      pos++;node=atom();if(!node)return null;node={start:token.start,end:node.end,type:token.text==='!'?'bool':node.type};
    } else if(take('(')) {
      const inside=expressionList();if(!inside)return null;
      if(!take(')'))return inside;node={...inside,start:token.start,end:tokens[pos-1].end,comma:false};
    } else if(/^[A-Za-z_]/.test(token.text)||/^(?:\d|\.)/.test(token.text)) {
      pos++;let name=token.text;
      if(isType(name) && text()==='[') { pos++;const size=expression();take(']');name+='['+(size?source.slice(size.start,size.end):'')+']'; }
      if(take('(')) {
        const args=[];
        while(pos<tokens.length && text()!==')') { const before=pos,arg=expression();if(arg)args.push(arg);if(!take(',')||pos===before)break; }
        take(')');const end=tokens[Math.max(0,pos-1)].end;
        const array=name.match(/^(.*?)\[/);if(array)args.forEach(arg=>promote(arg,array[1]));
        node={start:token.start,end,type:array?resolveType(array[1])+name.slice(array[1].length):callType(token,args)};
        onCall?.(name,args,token);
      } else node={start:token.start,end:token.end,type:lookup(name)||(/^(?:\d|\.)/.test(name)?/^0x/i.test(name)?/[uU]$/.test(name)?'uint':'int':/[.eEfF]/.test(name)?'float':/[uU]$/.test(name)?'uint':'int':undefined)};
    } else return null;
    while(pos<tokens.length) {
      if(take('.')) {
        const member=tokens[pos++];if(!member)break;
        let type=structs.get(node.type)?.get(member.text);
        if(member.text==='length' && take('(')) {take(')');type='int';}
        else if(!type && /^[xyzwrgba stpq]+$/.test(member.text) && scalar(node.type)) {
          const base=scalar(node.type);type=member.text.length===1?base:(base==='float'?'':base==='int'?'i':base==='uint'?'u':'b')+'vec'+member.text.length;
        }
        node={start:node.start,end:tokens[pos-1].end,type};
      } else if(take('[')) {
        expressionList();if(!take(']'))break;
        let type=node.type;
        if(type?.endsWith(']'))type=type.replace(/\[[^\]]*\]$/,'');
        else if(/vec/.test(type||''))type=scalar(type);
        else {
          const matrix=matrixDimensions(type);
          if(matrix) type='vec'+matrix.rows;
        }
        node={start:node.start,end:tokens[pos-1].end,type};
      } else if(['++','--'].includes(text())) node={...node,end:tokens[pos++].end};
      else break;
    }
    return node;
  }
  const qualifiers=new Set(['const','in','out','inout','uniform','attribute','varying','centroid','flat','smooth','noperspective','highp','mediump','lowp','invariant','precise']);
  function arrayType(type) {
    while(take('[')) {const start=pos;while(pos<tokens.length&&text()!==']')pos++;type+='['+tokens.slice(start,pos).map(t=>t.text).join(' ')+']';take(']');}return type;
  }
  function declaration(fields) {
    const before=pos;while(qualifiers.has(text()))pos++;
    let type=text(), spelling=type;
    if(take('struct')) {
      let name=text()==='{'?`anonymous${pos}`:tokens[pos++]?.text;
      if(take('{')) {
        const members=new Map();
        while(pos<tokens.length&&text()!=='}') {const start=pos;declaration(members);if(pos===start)pos++;}
        take('}');const identity='@struct'+structs.size;structs.set(identity,members);scopes.at(-1).set('@type:'+name,identity);
      }
      type=resolveType(name);spelling=name;
    } else if(isType(type)){pos++;type=resolveType(type);}else{pos=before;return false;}
    type=arrayType(type);
    if(take(';'))return true;
    const name=tokens[pos++];
    if(!name||!/^[A-Za-z_]\w*$/.test(name.text)) {pos=before;return false;}
    if(take('(')) {
      const params=[];
      while(pos<tokens.length&&text()!==')') {
        let mode='in';while(qualifiers.has(text())){if(['in','out','inout'].includes(text()))mode=text();pos++;}
        const paramSpelling=tokens[pos++]?.text;
        const paramType=resolveType(paramSpelling);if(paramType==='void'&&text()===')')break;
        const prefixType=arrayType(paramType),paramName=/^[A-Za-z_]\w*$/.test(text()||'')?tokens[pos++].text:undefined;
        params.push({name:paramName,type:arrayType(prefixType),mode,spelling:paramSpelling});if(!take(','))break;
      }
      take(')');
      const list=functions.get(name.text)||[];
      let signature=list.find(f=>f.params.length===params.length && f.params.every((p,i)=>p.type===params[i].type));
      if(!signature) {
        signature={type,params,spelling,bridges:new Map()};
        list.push(signature);functions.set(name.text,list);
      }
      if(take('{')) {
        scopes.push(new Map(params.filter(p=>p.name).map(p=>[p.name,p.type])));
        block();scopes.pop();
      } else take(';');
      signature.end ??= tokens[pos-1]?.end;
      return true;
    }
    let current=name;
    do {
      const declared=arrayType(type);
      if(take('=')) {const init=expression();promote(init,declared);}
      (fields||scopes.at(-1)).set(current.text,declared);
      if(!take(','))break;current=tokens[pos++];
    }while(current);
    take(';');return true;
  }
  function block() {while(pos<tokens.length&&text()!=='}')statement();take('}');}
  function scopedStatement() {
    scopes.push(new Map());
    statement();
    scopes.pop();
  }
  function condition() {
    if(text()==='const' && isType(text(1))) pos++;
    if(isType(text()) && /^[A-Za-z_]\w*$/.test(text(1)||'') && text(2)==='=') {
      const type=resolveType(text()), name=text(1);
      pos+=3;
      promote(expression(),type);
      scopes.at(-1).set(name,type);
    } else expressionList();
  }
  function statement() {
    const before=pos;
    if(take('{')) {scopes.push(new Map());block();scopes.pop();}
    else if(take('for')) {
      scopes.push(new Map());take('(');
      if(!declaration()) {expressionList();take(';');}
      condition();take(';');expressionList();take(')');scopedStatement();scopes.pop();
    } else if(take('while')) {
      scopes.push(new Map());take('(');condition();take(')');scopedStatement();scopes.pop();
    } else if(take('do')) {
      scopedStatement();take('while');take('(');expressionList();take(')');take(';');
    } else if(['if','switch'].includes(text())) {
      pos++;take('(');expressionList();take(')');scopedStatement();if(take('else'))scopedStatement();
    } else if(take('return')) {expressionList();take(';');}
    else if(!declaration()) {expressionList();take(';');}
    if(pos===before)pos++;
  }
  while(pos<tokens.length)statement();
  const insertions=new Map();
  for(const edit of edits.values()) {
    const start=insertions.get(edit.start)||{open:[],close:[]};start.open.push(edit);insertions.set(edit.start,start);
    const end=insertions.get(edit.end)||{open:[],close:[]};end.close.push(edit);insertions.set(edit.end,end);
  }
  const positions=new Set([...insertions.keys(),...replacements.keys(),...bridgesAt.keys()]);
  let output='',cursor=0;
  for(const index of [...positions].sort((a,b)=>a-b)) {
    const insert=insertions.get(index);
    output+=source.slice(cursor,index);
    if(insert) output+=insert.close.map(edit=>edit.comma?'))':')').join('');
    output+=bridgesAt.get(index)||'';
    if(insert) for(const edit of insert.open.sort((a,b)=>b.end-a.end))output+=`${edit.cast}(${edit.comma?'(':''}`;
    const replacement=replacements.get(index);
    output+=replacement?.name||'';
    cursor=replacement?.end??index;
  }
  return output+source.slice(cursor);
}
