export function originalOrdinal(i){if(i===0)return 'th';if(i<=3)return ['','1st','2nd','3rd'][i];if(i===4)return '';throw new Error('Access violation: original ordinal text pointer exceeds string literal.');}
const ansi=new TextDecoder('windows-1252');
const utf8=new TextDecoder('utf-8',{fatal:true});
const byteToChar=Array.from(ansi.decode(Uint8Array.from({length:256},(_,i)=>i)));
const charToByte=new Map(byteToChar.map((c,i)=>[c,i]));
const unescapeControl={a:'\x07',b:'\b',f:'\f',n:'\n',r:'\r',t:'\t',v:'\v'};

function readValue(value){
 if(!value.startsWith('"')||!value.endsWith('"'))return value;
 // Grandphics' FOX 1.0 writes \xNN Windows bytes. Also accept older
 // browser projects that stored quoted values using JSON.
 try{return JSON.parse(value);}catch{}
 return value.slice(1,-1).replace(/\\(?:x([\da-fA-F]{2})|([abfnrtv"\\]))/g,
  (_,hex,escaped)=>hex?byteToChar[parseInt(hex,16)]:(unescapeControl[escaped]??escaped));
}
function writeValue(value){
 const s=String(value),chars=Array.from(s);
 // Preserve names outside this Windows code page in the port's older
 // UTF-8/JSON form. The original does not have Unicode filenames.
 if(chars.some(c=>!charToByte.has(c)))return JSON.stringify(s);
 if(s&&s===s.trim()&&!/["\\\x00-\x1f\x7f-\uffff]/.test(s))return s;
 return '"'+chars.map(c=>{
  if(c==='"'||c==='\\')return '\\'+c;
  const b=charToByte.get(c);
  return b<32||b>=127?'\\x'+b.toString(16).toUpperCase().padStart(2,'0'):c;
 }).join('')+'"';
}
export function parseSettings(source){
 let text=source;
 if(typeof text!=='string'){try{text=utf8.decode(source);}catch{text=ansi.decode(source);}}
 const sections={};let current=null;
 for(const line of text.split(/\r?\n/)){
  const s=line.trim();if(!s||s[0]==='#'||s[0]===';')continue;
  const section=s.match(/^\[([^\]]+)\]/);
  if(section){
   const name=section[1];
   if(!Object.hasOwn(sections,name))Object.defineProperty(sections,name,{value:{},enumerable:true});
   current=sections[name];continue;
  }
  const pair=s.match(/^([^=]+)=(.*)$/);
  if(pair&&current)current[pair[1].trim()]=readValue(pair[2].trim());
 }
 return sections;
}
export function writeSettings(sections){
 return Object.entries(sections).map(([name,values])=>'['+name+']\r\n'+
  Object.entries(values).map(([key,value])=>key+'='+writeValue(value)+'\r\n').join('')+'\r\n').join('');
}
export function projectInteger(value){return Number.parseInt(value,10)|0;}
export function validateProject(s,filename){
 let message='',count=0;
 if(!s.Project)message+="Missing 'Project' section!\n";
 else if(!Object.hasOwn(s.Project,'count'))message+="Missing 'count' entry (information about number of transformations)!\n";
 else {
  count=projectInteger(s.Project.count);
  for(let i=0;i<count;i++)if(!s[i]||!Object.hasOwn(s.Project,i))
   message+='Missing informations about '+originalOrdinal(i)+' transformation!\n';
 }
 if(message)throw new Error(message+"\nError opening project '"+filename+"'!\n");
 return count;
}
let db;
async function database(){if(!db)db=await new Promise((resolve,reject)=>{const req=indexedDB.open('Grandphics',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});return db;}
export async function storeFile(name,blob){const d=await database();return new Promise((resolve,reject)=>{const tx=d.transaction('files','readwrite');tx.objectStore('files').put(blob,name.split(/[\\/]/).pop());tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
export async function readFile(name){const d=await database();return new Promise((resolve,reject)=>{const req=d.transaction('files').objectStore('files').get(name.split(/[\\/]/).pop());req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
