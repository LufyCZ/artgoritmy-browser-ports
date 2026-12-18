import {resizeBitmap} from './Raster.mjs';
import {xmlDocument,child,content,documentXML,element as el,escapeXML} from './XMLserial.mjs';
export const normalizePath=p=>p ? p.replaceAll("\\","/").replace(/^(\.\/)+/,"").replace(/\/$/,"").toLowerCase() || "." : "";
const wordPunctuation=/['\u002d\u2010\u2011]/g;
// Significant filename punctuation precedes letters and digits in the
// measured Windows NLS locales, with symbols + and = after punctuation.
const nlsMarks=' !#$%&(),.;@[]^_`{}~’+=';
const markWeight=new Map([...nlsMarks].map((mark,i)=>[mark,i]));
const wordParts=/([ !#$%&(),.;@\[\]^_`{}~’+=])/u;
export const isAlphabetImageName=name=>/\.(jpg|bmp|png|gif)[^.]*$/i.test(name);

export function alphabetNameComparer(locale=globalThis.navigator?.language??'en-US') {
  const {compare}=new Intl.Collator(locale);
  const primary=new Intl.Collator(locale,{sensitivity:'base'}).compare;
  const compareCore=(a,b)=>{
    const partsA=a.split(wordParts).filter(Boolean),partsB=b.split(wordParts).filter(Boolean);
    for(let i=0;i<Math.min(partsA.length,partsB.length);i++){
      const left=partsA[i],right=partsB[i];
      const p=markWeight.get(left),q=markWeight.get(right);
      const result=p===undefined&&q===undefined?primary(left,right):(p??Infinity)-(q??Infinity);
      if(result)return result;
    }
    return partsA.length-partsB.length||compare(a,b);
  };
  return (a,b)=>{
    // Framework's Windows word sort defers apostrophes and hyphens.
    // ICU puts them in the primary order unless we handle this level.
    const word=compareCore(a.replace(wordPunctuation,''),b.replace(wordPunctuation,''));
    if(word)return word;
    const marksA=[...a.matchAll(wordPunctuation)],marksB=[...b.matchAll(wordPunctuation)];
    for(let i=0;i<Math.min(marksA.length,marksB.length);i++){
      const position=marksB[i].index-marksA[i].index;
      if(position)return position;
      const symbol=marksA[i][0].charCodeAt(0)-marksB[i][0].charCodeAt(0);
      if(symbol)return symbol;
    }
    return marksA.length-marksB.length;
  };
}
const compareNames=alphabetNameComparer();
const orderedFolders=new WeakMap();
export class Alphabet {
  constructor(store) { this.Name=""; this.FolderPaths=Array(11).fill(""); this.FilePath=null; this.store=store; this.cache=new Map(); }
  getIndex(size) { let n=0; while(size>2) { size=Math.trunc(size/2); n++; } return n; }
  files(size) {
    const i=this.getIndex(size); if(i>10) return null;
    const files=this.store.directory(this.FolderPaths[i]); if(!files) return null;
    // Framework's three-character wildcard includes longer extensions with
    // that prefix (e.g. .jpgx). Storage replaces the array on each import.
    if(!orderedFolders.has(files))
      orderedFolders.set(files,files.filter(f=>isAlphabetImageName(f.name)).sort((a,b)=>compareNames(a.name,b.name)));
    return orderedFolders.get(files);
  }
  getCount(size) { return this.files(size)?.length ?? -1; }
  valid() { return this.FolderPaths.every(p=>this.store.directory(p)!==null); }
  async getImage(size,number) {
    const files=this.files(size); if(files===null) return null;
    if(!files.length) throw new Error("Attempted to divide by zero.");
    const file=files[Number(number%BigInt(files.length))], key=file.key+":"+size;
    if(!this.cache.has(key)) this.cache.set(key,this.store.decode(file).then(image=>
      image.rasterize?image.rasterize(size):resizeBitmap(image,size)));
    return this.cache.get(key);
  }
  static Load(text,store) {
    const node=xmlDocument(text,"Alphabet"); if(!node) return null;
    const a=new Alphabet(store); a.Name=content(node,"Name");
    const paths=child(node,"FolderPaths"); if(paths) a.FolderPaths=Array.from(paths.children).map(n=>n.textContent);
    return a;
  }
  Save() { return documentXML("Alphabet",el("Name",escapeXML(this.Name))+el("FolderPaths",this.FolderPaths.map(p=>el("string",escapeXML(p))).join(""))); }
  toString() { return this.Name; }
}
