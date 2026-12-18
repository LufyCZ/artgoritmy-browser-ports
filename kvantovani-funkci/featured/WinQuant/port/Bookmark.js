import {TDocument} from './Document.js';
import {Stream,EReadError} from './Delphi.js';
export const SaveFileHeader='WinQUANT Bookmark File ',SaveFileVersion='1.3';
// Delphi Trim removes bytes 0 through ASCII space, not Unicode whitespace.
const trimName=name=>name.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
function compareNames(left,right){
  const limit=Math.min(left[0],right[0]);
  for(let i=1;i<=limit;i++)if(left[i]!==right[i])return left[i]-right[i];
  return left[0]-right[0];
}
export class TBookmarks {
  constructor(){this.MarkList=[];this.FileName='';this.UnsavedChanges=false;}
  Count(){return this.MarkList.length;}
  Clear(){this.ClearList();this.FileName='';this.UnsavedChanges=false;}
  Copy(source){this.FileName=source.FileName;this.UnsavedChanges=true;this.ClearList();for(const doc of source.MarkList)this.AddMark(doc);}
  ClearList(){this.MarkList=[];}
  Sort(){
    // TList uses an unstable midpoint-pivot quicksort.
    const a=this.MarkList;
    const q=(l,r)=>{let i=l,j=r;const p=a[(l+r)>>1].NameBytes;do{while(compareNames(a[i].NameBytes,p)<0)i++;while(compareNames(a[j].NameBytes,p)>0)j--;if(i<=j){[a[i],a[j]]=[a[j],a[i]];i++;j--;}}while(i<=j);if(l<j)q(l,j);if(i<r)q(i,r);};
    if(a.length>1)q(0,a.length-1);
  }
  AddMark(item,name=''){if(name==='')name=item.Name;name=trimName(name);if(name==='')return;this.UnsavedChanges=true;const index=this.FindName(name);if(index!==-1){this.CopyMark(index,item);this.GetMark(index).Name=name;}else{const d=new TDocument();d.Copy(item);d.Name=name.slice(0,100);this.MarkList.push(d);}}
  DeleteMark(index){if(index>=0&&index<this.Count())this.MarkList.splice(index,1);}
  GetMark(index){if(index<0||index>=this.Count())throw new Error('List index out of bounds ('+index+')');return this.MarkList[index];}
  GetName(index){return this.GetMark(index).Name;}
  FindName(name){return this.MarkList.findIndex(d=>d.Name===trimName(name));}
  CopyMark(index,item){this.GetMark(index).Copy(item);this.UnsavedChanges=true;}
  MoveMark(from,to){if(from>=0&&to>=0&&from<this.Count()&&to<this.Count())this.MarkList.splice(to,0,this.MarkList.splice(from,1)[0]);}
  RenameMark(index,name){if(this.FindName(name)!==index){this.AddMark(this.GetMark(index),name);this.DeleteMark(index);this.MoveMark(this.Count()-1,index);}}
  SaveToFile(){const s=new Stream();s.write(new TextEncoder().encode(SaveFileHeader+SaveFileVersion));s.put('i32',this.Count());for(const d of this.MarkList)d.SaveToStream(s);this.UnsavedChanges=false;return s.finish();}
  LoadFromFile(bytes){this.ClearList();const d=new TDocument(),s=new Stream(bytes);s.pos=SaveFileHeader.length+SaveFileVersion.length;try{const n=s.number('i32');for(let i=0;i<n;i++){d.LoadFromStream(s);this.AddMark(d);}this.UnsavedChanges=false;}catch(e){if(!(e instanceof EReadError))throw e;}}
}
