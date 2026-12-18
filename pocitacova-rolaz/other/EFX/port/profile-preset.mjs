const ansi=new TextDecoder('windows-1250');
const ansiAlphabet=ansi.decode(Uint8Array.from({length:256},(_,i)=>i));
const ansiBytes=new Map(Array.from(ansiAlphabet,(ch,i)=>[ch,i]).filter(([ch])=>ch!=='\ufffd'));
const trimStart=text=>text.replace(/^[\x01-\x20]+/,'');
const trim=text=>trimStart(text).replace(/[\x01-\x20]+$/,'');

export function decodeProfilePreset(buffer){
  const bytes=new Uint8Array(buffer);
  if(bytes[0]===0xff&&bytes[1]===0xfe)return new TextDecoder('utf-16le').decode(bytes);
  if(bytes[0]===0xfe&&bytes[1]===0xff)return new TextDecoder('utf-16be').decode(bytes);
  if(bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)return new TextDecoder().decode(bytes);
  return ansi.decode(bytes);
}

export function encodeProfilePreset(text){
  return Uint8Array.from(text,ch=>ansiBytes.get(ch)??0x3f);
}

function profileBlocks(text){
  const blocks=[{header:'',name:'',lines:[]}];
  const lines=text.split(/\r\n|\n|\r/);
  if(lines.at(-1)==='')lines.pop();
  for(const line of lines){
    const header=/^\[([^\]]*)\]/.exec(trimStart(line));
    if(header)blocks.push({header:line,name:trim(header[1]).toLowerCase(),lines:[]});
    else blocks.at(-1).lines.push(line);
  }
  return blocks;
}

function profileLineKey(line){
  const equals=line.indexOf('=');
  return equals<0||trimStart(line).startsWith(';')?'':trim(line.slice(0,equals)).toLowerCase();
}

export function updateProfilePreset(existing,generated){
  const merged=profileBlocks(existing);
  for(const update of profileBlocks(generated).slice(1)){
    const section=merged.find(block=>block.name===update.name);
    if(!section){merged.push(update);continue;}
    const values=new Map();
    let entry;
    for(const line of update.lines){
      const key=profileLineKey(line);
      if(key){entry=[line];values.set(key,entry);}
      else if(entry)entry.push(line);
    }
    section.lines=section.lines.flatMap(line=>{
      const key=profileLineKey(line);
      if(!key||!values.has(key))return line;
      const [next,...continuations]=values.get(key);
      values.delete(key);
      return [line.slice(0,line.indexOf('=')+1)+next.slice(next.indexOf('=')+1),...continuations];
    });
    for(const lines of values.values())section.lines.push(...lines);
  }
  return merged.flatMap(block=>block.header?[block.header,...block.lines]:block.lines).join('\r\n')+'\r\n';
}

export function writeProfileSection(name,entries){
  const lines=entries.map(([key,value],i)=>{
    // The profile writer strips leading spaces. Each successive key write
    // trims earlier lines and drops blank continuation lines. The final
    // value still has the interior spacing from the editor.
    const [first,...rest]=trimStart(value).split(/\r\n|\n|\r/);
    if(i===entries.length-1)return [key+'='+first,...rest].join('\r\n');
    return [key+'='+trim(first),...rest.map(trim).filter(Boolean)].join('\r\n');
  });
  return ['['+name+']',...lines,''].join('\r\n');
}

export function readProfileSections(text){
  const sections=new Map();
  let values=null;
  for(const raw of text.split('\0',1)[0].split(/\r\n|\n|\r/)){
    const line=trim(raw);
    const match=/^\[([^\]]*)\]/.exec(line);
    if(match){
      const name=trim(match[1]).toLowerCase();
      values=null;
      if(!sections.has(name))sections.set(name,values=new Map());
    }else if(values&&!line.startsWith(';')){
      const equals=line.indexOf('=');
      if(equals<0)continue;
      const key=trim(line.slice(0,equals)).toLowerCase();
      if(values.has(key))continue;
      let value=trim(line.slice(equals+1));
      if(value.length>1&&(value[0]==='"'||value[0]==="'")&&value.at(-1)===value[0])value=value.slice(1,-1);
      values.set(key,value.slice(0,1023));
    }
  }
  return sections;
}

export function readFirstProfileSection(text,name){
  return readProfileSections(text).get(name.toLowerCase())??new Map();
}

export function parseProfileInteger(text){
  // The archived Val routine skips leading ASCII spaces only. A signed
  // input is decimal, and an unsigned $ prefix reads a 32-bit bit pattern.
  const hex=/^ *\$0*([\da-f]{1,8})(?![\s\S])/i.exec(text);
  if(hex)return Number(BigInt.asIntN(32,BigInt('0x'+hex[1])));
  const decimal=/^ *([+-]?)0*(\d{1,10})(?![\s\S])/.exec(text);
  if(decimal){
    const value=Number(decimal[1]+decimal[2]);
    if(value>= -0x80000000&&value<=0x7fffffff)return value||0;
  }
  throw new TypeError('Invalid profile integer');
}

export function readProfileInteger(text='',fallback){
  // TIniFile.ReadInteger first rewrites a bare 0x prefix, then uses
  // Delphi integer conversion with the caller's default on failure.
  try{return parseProfileInteger(text.replace(/^0x/i,'$'));}
  catch{return fallback;}
}
