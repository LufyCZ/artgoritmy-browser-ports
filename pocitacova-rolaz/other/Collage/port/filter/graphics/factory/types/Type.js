import {parseIntJava,parseFloatJava,colorCheck,floatString} from '../../../../Java.js';
import {Picture} from '../../Picture.js';
export const types=['FLOAT','PICTURE','INT','CONV_KERNEL','FLOAT_ARRAY','INT_ARRAY','COLOR'];
export function createValueFromString(str,type) {
  if(str===null)return null;
  let parts=str.split(';');while(parts.length>1&&parts.at(-1)==='')parts.pop();
  let value;
  if(type==='INT')value=parseIntJava(str);
  else if(type==='FLOAT')value=parseFloatJava(str);
  else if(type==='COLOR'){if(parts.length!==3)return null;value=colorCheck(parts.map(parseIntJava));}
  else if(type==='CONV_KERNEL'){
    try { const width=parseIntJava(parts[0]),height=parseIntJava(parts[1]);if(parts.length!==width*height+2)return null;if(width<=0||height<=0)throw Error('Width and height must be > 0');value={width,height,data:parts.slice(2).map(parseFloatJava)}; }catch(e){if(e.message.startsWith('For input string'))return null;throw e;}
  }
  else if(type==='INT_ARRAY'||type==='FLOAT_ARRAY') {try{value=parts.map(type==='INT_ARRAY'?parseIntJava:parseFloatJava);}catch{return null;}}
  else if(type==='PICTURE'){if(parts.length!==5)return null;const a=parts.map(parseIntJava);value=new Picture(a[0],a[1],colorCheck(a.slice(2)));}
  else return null;
  return {type,value};
}
export function createStringFromValue(val){const v=val.value;switch(val.type){case 'FLOAT':return floatString(v);case 'INT':return String(v);case 'COLOR':return v.slice(0,3).join(';');case 'INT_ARRAY':return v.join(';');case 'FLOAT_ARRAY':return v.map(floatString).join(';');case 'CONV_KERNEL':return [v.width,v.height,...v.data.map(floatString)].join(';');default:throw Error('PICTURE to String not supported.');}}
