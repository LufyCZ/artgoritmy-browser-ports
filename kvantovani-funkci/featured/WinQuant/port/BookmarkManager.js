import {TBookmarks} from './Bookmark.js';
import {makeForm,inputQuery,showError} from './Forms.js';
export class TBookmarkManagerDlg {
  constructor(openFile){this.TmpBookmarks=new TBookmarks();this.ImportBookmarks=new TBookmarks();this.openFile=openFile;const h={};for(const name of ['ImportBtnClick','IncludeBtnClick','IncAllBtnClick','ArrowBtnClick','DeleteBtnClick','CopyRenameBtnClick','SortBtnClick','ListClick'])h[name]=el=>this[name](el);h.ModalResult=r=>{this.form.shell.close();this.resolve(r===1);};h.Close=()=>{this.form.shell.close();this.resolve(false);};this.form=makeForm('BookmarkManager',h,true);}
  Execute(bookmarks){this.TmpBookmarks.Copy(bookmarks);this.UpdateBookmarkList();return new Promise(resolve=>{this.resolve=resolve;this.form.shell.showModal();});}
  GetBookmarks(){return this.TmpBookmarks;}
  UpdateBookmarkList(index=-1){
    const list=this.form.refs.BookmarkList;list.replaceChildren();
    // The Pascal code assigns Items[loop] after Clear instead of calling Add.
    for(let loop=0;loop<this.TmpBookmarks.Count();loop++)throw new Error('List index out of bounds ('+loop+')');
    list.selectedIndex=index;
  }
  async ImportBtnClick(){const file=await this.openFile();if(file){this.ImportBookmarks.FileName=file.name;this.ImportBookmarks.LoadFromFile(file.bytes);}for(let loop=0;loop<this.ImportBookmarks.Count();loop++)throw new Error('List index out of bounds ('+loop+')');}
  IncludeBtnClick(){for(const o of this.form.refs.ImportList.selectedOptions)this.TmpBookmarks.AddMark(this.ImportBookmarks.GetMark(o.index));this.UpdateBookmarkList();}
  IncAllBtnClick(){for(const d of this.ImportBookmarks.MarkList)this.TmpBookmarks.AddMark(d);this.UpdateBookmarkList();}
  ArrowBtnClick(el){const i=this.form.refs.BookmarkList.selectedIndex,up=el===this.form.refs.UpBitBtn;this.TmpBookmarks.MoveMark(i,i+(up?-1:1));this.UpdateBookmarkList(up?Math.max(0,i-1):Math.min(this.TmpBookmarks.Count()-1,i+1));}
  DeleteBtnClick(){this.TmpBookmarks.DeleteMark(this.form.refs.BookmarkList.selectedIndex);this.UpdateBookmarkList();}
  async CopyRenameBtnClick(el){const i=this.form.refs.BookmarkList.selectedIndex;if(i<0)return;try{const name=await inputQuery('Bookmark name',"Type new bookmark's name",this.form.refs.BookmarkList.options[i].text);if(name!==null){if(el===this.form.refs.CopyBtn)this.TmpBookmarks.AddMark(this.TmpBookmarks.GetMark(i),name);else this.TmpBookmarks.RenameMark(i,name);}this.UpdateBookmarkList();}catch{/* The original handler ignores all exceptions. */}}
  SortBtnClick(){this.TmpBookmarks.Sort();this.UpdateBookmarkList();}
  ListClick(el){el.title=(el===this.form.refs.BookmarkList?this.TmpBookmarks:this.ImportBookmarks).GetName(el.selectedIndex);}
}
