export function StrToInt(text) {
  const original=String(text), s=original.replace(/^ +/, '');
  const match=/^([+-]?)(?:(?:\$|0?[xX])([\da-fA-F]+)|(\d+))$/.exec(s);
  if (match) {
    const value=(match[1]==='-'?-1:1)*parseInt(match[2]||match[3],match[2]?16:10);
    if (match[2] ? Math.abs(value)<=4294967295 : value>=-2147483648 && value<=2147483647) return value|0;
  }
  throw Error(`'${original}' is not a valid integer value`);
}

// TStringList.DelimitedText: delimiter=' ', StrictDelimiter=False, QuoteChar='"'.
export function DelimitedText(text) {
  const result=[];
  let i=0;
  while(i<text.length) {
    while(i<text.length && text.charCodeAt(i)<=32) i++;
    if(i===text.length) break;
    let token='';
    if(text[i]==='"') {
      i++;
      while(i<text.length) {
        if(text[i]==='"') {
          i++;
          if(text[i]!=='"') break;
        }
        token+=text[i++];
      }
    } else {
      while(i<text.length && text.charCodeAt(i)>32) token+=text[i++];
    }
    result.push(token);
  }
  return result;
}

export function decodeText(buffer) {
  const bytes=new Uint8Array(buffer);
  if(bytes[0]===255 && bytes[1]===254) return new TextDecoder('utf-16le').decode(bytes);
  if(bytes[0]===254 && bytes[1]===255) return new TextDecoder('utf-16be').decode(bytes);
  if(bytes[0]===239 && bytes[1]===187 && bytes[2]===191) return new TextDecoder('utf-8').decode(bytes);
  return new TextDecoder('windows-1250').decode(bytes);
}

export function textLines(text) {
  const lines=text.split('\0')[0].split(/\r\n|\r|\n/);
  if(lines.at(-1)==='') lines.pop();
  return lines;
}

export function spinValue(input) {
  try { return StrToInt(input.value); }
  // TSpinEdit.GetValue (004cad60) catches conversion errors and returns MinValue.
  catch { return +input.min; }
}
