import {TDocument} from './Document.js';
import {TCalculator} from './Calculations.js';
import {TBookmarks} from './Bookmark.js';
import {TSyntaxTester} from './UParser.js';
import {strToExtended,extendedToSingle,scaledSpanSingle} from './X87.js';
import {Single as S,pixel,cssColor,fromCSS,FloatToStr,DecimalSeparator} from './Delphi.js';
import {makeForm,forms,menu,blit,message,chooseFile,download,showError,bindMainKeyboard} from './Forms.js';
import {TResultWin} from './Result.js';
import {TAboutBox} from './About.js';
import {TBookmarkManagerDlg} from './BookmarkManager.js';
import {bindBookmarkCombo} from './BookmarkCombo.js';
import {WinQuantHelp} from './Help.js';
import {bindRangeTrackPaging} from '../../../../_runtime/swing-track.mjs';
import {resolveWindowsSaveFilename,windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';
import {chooseBookmarkFolder,resolveBookmarkFolderEntry} from './BookmarkFolder.js';
import {paletteColorPicker} from './ColorDialog.js';
const PredefRes=[[300,300],[320,200],[640,480],[800,600],[1024,768],[1280,1024]];
const docFields={IntEdit1:'XF',IntEdit2:'XT',IntEdit3:'YF',IntEdit4:'YT',RangeFromEdit:'RangeF',RangeToEdit:'RangeT'};
export class TPagesDlg {
  bookmarkSaveFormat=0;
  bookmarkSaveDirectory=null;
  bookmarkOpenFormat=0;
  bookmarkOpenFolder=null;
  bookmarkFileHandle=null;
  openedBookmarkFiles=new Map();
  choosePaletteColor=paletteColorPicker();
  constructor(){
    this.Doc=new TDocument();this.Calculator=new TCalculator();this.PreviewBitmap={};this.Bookmarks=new TBookmarks();this.Tester=new TSyntaxTester();this.ZoomRatio=2;this.Percent=10;this.CurrInt=0;this.CurrMark=-1;this.CopyInt={...this.Doc.GetInt(0)};this.activeTab='DisplayTabSheet';this.ResultWin=new TResultWin(()=>this.FocusAfterImageMinimize());this.AboutBox=new TAboutBox();this.BookmarkManagerDlg=new TBookmarkManagerDlg(()=>this.OpenFileDialog({name:'',format:0,directory:null,editable:false}));this.Calculator.OnError=text=>showError(new Error(text));
    const h={};for(const name of ['ValueCheck','PreviewBtnClick','ExitClick','DisplayBtnClick','WriteBtnClick','ReadBtnClick','FileNewItemClick','FileSaveItemClick','FileSaveAsItemClick','FileOpenItemClick','HelpAboutExecute','BookmarkManagerClick','FuncEditExit','DirectIRadioBtnClick','CalcIRadioBtnClick','FnButtonsClick','FnDelBtnClick','FnClearBtnClick','RevXBtnClick','RevYBtnClick','ZoomIn','ZoomOut','UDBtnClick','LRBtnClick','CenterBtnClick','ResComboChange','GetRangeBtnClick','RangeZoomBtnClick','RangeLRBtnClick','AdaptBtnClick','RestoreDefaultsBtnClick','IntervalTrackChange','LColBitBtnClick','RColBitBtnClick','NaNColBitBtnClick','SplitBtnClick','RemoveBtnClick','EffectComboChange','IntEditExit','PatternChange','InvertCheckClick','IPComboChange','LevellingEditExit','SwapColorsBtnClick','CopyIntBtnClick','PasteIntBtnClick','SetEqLengthsbtnClick','WinQUANTHelpClick'])h[name]=el=>this[name](el);
    h.TabChanged=tab=>{this.activeTab=tab;if(tab==='ColorTabSheet')this.PaintColorPreviews();};h.Close=()=>this.ExitClick().catch(showError);
    this.form=makeForm('MainWin',h);document.body.prepend(this.form.shell);this.r=this.form.refs;menu(this.form,forms.MainWin.children.find(c=>c.cls==='TMainMenu'),h);this.r.FuncEdit.maxLength=255;this.r.BookmarkCombo.maxLength=100;this.BookmarkCombo=bindBookmarkCombo(this.r.BookmarkCombo);this.DirectIRadioBtnClick();this.UpdateFormData();
    this.form.shell.append(this.ResultWin.restoreButton);
    this.BindIntervalTrack();
    this.form.body.addEventListener('focusin',event=>{this.imageReturnFocus=event.target;});
    bindMainKeyboard(this.form,[this.ResultWin.restoreButton]);
    this.help=new WinQuantHelp();
    document.addEventListener('keydown',e=>{
      const modal=Array.from(document.querySelectorAll('dialog[open]')).at(-1);
      if(e.key==='F1'){
        if(modal&&modal===this.help.dialog){e.preventDefault();return;}
        const owner=e.target.closest?.('[data-help-context]');
        if(modal&&!modal.contains(owner))return;
        e.preventDefault();
        this.help.open(owner?.dataset.helpContext).catch(showError);
        return;
      }
      if(modal||this.form.shell.inert)return;
      if(e.key==='Enter'&&this.form.body.contains(e.target)&&e.target.tagName!=='BUTTON'&&!this.r.DisplayBtn.disabled){
        // VCL's default button runs before the focused edit's OnExit.
        e.preventDefault();this.DisplayBtnClick().catch(showError);
      }
      if(e.key==='Escape'&&(this.form.shell.contains(e.target)||e.target===document.body))this.ExitClick().catch(showError);
    });
    window.addEventListener('beforeunload',e=>{if(this.Bookmarks.UnsavedChanges){e.preventDefault();e.returnValue='';}});
  }
  UpdateFormData(){
    const r=this.r,d=this.Doc;this.BookmarkCombo.update(this.Bookmarks.MarkList.map(mark=>mark.Name),this.CurrMark);r.ResCombo.selectedIndex=0;r.FuncEdit.value=d.Func;
    for(const [id,key] of Object.entries(docFields))r[id].value=FloatToStr(d[key]);r.HorResEdit.value=d.GetXRes();r.VerResEdit.value=d.GetYRes();r.ZoomRatioEdit.value=FloatToStr(this.ZoomRatio);r.PercentEdit.value=FloatToStr(this.Percent);
    const i=d.RequiredInt(this.CurrInt);r.IntervalTrack.max=d.IntCount()-1;r.IntervalTrack.disabled=d.IntCount()===1;
    r.IntervalGroup.querySelector('.group-title').textContent='Interval '+(this.CurrInt+1);r.IntFromEdit.value=FloatToStr(i.FromPer*100);r.IntToEdit.value=FloatToStr(i.ToPer*100);r.IntFromEdit.disabled=this.CurrInt===0;r.IntToEdit.disabled=this.CurrInt===d.IntCount()-1;
    for(const [id,color,text] of [['LColBitBtn',i.LeftColor,' Left Color '],['RColBitBtn',i.RightColor,'Right Color'],['NaNColBitBtn',d.UndefColor,' NaN Color ']]){r[id].textContent=text;r[id].style.background=cssColor(color);r[id].style.color=cssColor(color^0xffffff);r[id].style.fontWeight='bold';}
    r.EffectCombo.selectedIndex=i.Effect;r.PatternCombo.selectedIndex=i.Pattern;r.InvertPatternCheck.checked=i.Invert;r.IPCombo.selectedIndex=i.IPStyle;
    if(i.LevORRand===0)throw new Error('Floating point division by zero');r.LevellingEdit.value=FloatToStr(100/i.LevORRand);
    r.EmptyPanel.hidden=![0,1].includes(i.Effect);r.ParameterPanel.hidden=![6,7,8,9].includes(i.Effect);r.PatternPanel.hidden=![2,3,4,5].includes(i.Effect);
    if(this.activeTab==='ColorTabSheet')this.PaintColorPreviews();
  }
  ValueCheck(){
    try{
      for(const [id,key] of Object.entries(docFields).slice(0,4))this.Doc[key]=this.ToFloat(this.r[id].value);
      this.Doc.SetRes(this.ToInt(this.r.HorResEdit.value),this.ToInt(this.r.VerResEdit.value));
      this.Doc.RangeF=this.ToFloat(this.r.RangeFromEdit.value);
      this.Doc.RangeT=this.ToFloat(this.r.RangeToEdit.value);
      const zoom=strToExtended(this.r.ZoomRatioEdit.value,DecimalSeparator);
      if(zoom.significand!==0n)this.ZoomRatio=extendedToSingle(zoom);
      this.Percent=this.ToFloat(this.r.PercentEdit.value);
    }catch(e){if(e.name==='EConvertError')this.UpdateFormData();else throw e;}
  }
  ToFloat(text,divisor=1){return extendedToSingle(strToExtended(text,DecimalSeparator),divisor);}
  ToInt(s){const text=s.trim();let n;if(/^[+-]?\d+$/.test(text))n=Number(text);else if(/^\$[\da-f]+$/i.test(text))n=parseInt(text.slice(1),16)|0;else n=NaN;if(!Number.isInteger(n)||n<-2147483648||n>2147483647){const e=new Error("'"+s+"' is not a valid integer value");e.name='EConvertError';throw e;}return n;}
  async CloseBookmarks(){
    if(!this.Bookmarks.UnsavedChanges)return 'OK';
    const choice=await message('Save current unsaved bookmarks?','Confirm',['Yes','No','Cancel']);
    if(choice==='Cancel')return 'Cancel';
    if(choice==='Yes'&&(await this.FileSaveItemClick())===false)return 'Cancel';
    return 'OK';
  }
  async PreviewBtnClick(){this.r.PreviewBtn.disabled=true;const d=new TDocument();d.Copy(this.Doc);d.SetRes(this.r.PreviewBox.width,this.r.PreviewBox.height);try{await this.Calculator.Calculate(this.PreviewBitmap,d,async()=>{await new Promise(resolve=>setTimeout(resolve,0));});blit(this.r.PreviewBox,this.PreviewBitmap);}finally{this.r.PreviewBtn.disabled=false;}}
  ImageReturnTab(){return this.r.PageControl.querySelector('[role="tab"][aria-selected="true"]');}
  FocusAfterImageMinimize(){
    const previous=this.imageReturnFocus;
    const target=previous?.isConnected&&!previous.matches(':disabled')&&!previous.closest('[hidden]')?previous:this.ImageReturnTab();
    target?.focus({preventScroll:true});
  }
  async DisplayBtnClick(button){
    const focus=button===this.r.DisplayBtn;
    // VCL returns to the active tab after Display disables its own button.
    if(focus)this.imageReturnFocus=this.ImageReturnTab();
    this.r.DisplayBtn.disabled=true;
    try{await this.ResultWin.Execute(this.Doc,{focus});}finally{this.r.DisplayBtn.disabled=false;}
  }
  async ExitClick(){if(await this.CloseBookmarks()!=='Cancel'){this.ResultWin.Abort();this.ResultWin.Hide();this.form.shell.hidden=true;}}
  WriteBtnClick(){this.Doc.Name=this.r.BookmarkCombo.value.slice(0,100);this.Bookmarks.AddMark(this.Doc);this.CurrMark=this.Bookmarks.FindName(this.Doc.Name);this.UpdateFormData();}
  ReadBtnClick(){const index=this.Bookmarks.FindName(this.r.BookmarkCombo.value);if(index!==-1){this.Doc.Copy(this.Bookmarks.GetMark(index));this.CurrInt=0;this.CurrMark=index;this.UpdateFormData();}}
  async FileNewItemClick(){if(await this.CloseBookmarks()!=='Cancel'){this.Bookmarks.Clear();this.bookmarkFileHandle=null;this.CurrMark=-1;this.UpdateFormData();}}
  async FileSaveItemClick(){if(this.Bookmarks.FileName==='')return this.FileSaveAsItemClick();return this.SaveBookmarks();}
  async WriteBookmarkFile(handle){
    const dirty=this.Bookmarks.UnsavedChanges;
    const bytes=this.Bookmarks.SaveToFile();
    this.Bookmarks.UnsavedChanges=dirty;
    await new Blob([bytes]).stream().pipeTo(await handle.createWritable());
    this.Bookmarks.UnsavedChanges=false;
  }
  async SaveBookmarks(){
    const handle=this.bookmarkFileHandle;
    if(handle){
      const shell=this.form.shell,focused=document.activeElement;
      shell.inert=true;
      try{
        await this.WriteBookmarkFile(handle);
      }catch(error){
        await message('Cannot save '+handle.name+'.\n'+error.message,'WinQUANT');
        return false;
      }finally{
        shell.inert=false;
        if(shell.contains(focused))focused.focus({preventScroll:true});
      }
      return;
    }
    const bytes=this.Bookmarks.SaveToFile();
    try{localStorage.setItem('WinQUANT:'+this.Bookmarks.FileName,JSON.stringify(Array.from(bytes)));}catch(e){this.Bookmarks.UnsavedChanges=true;throw e;}
    download(bytes,this.Bookmarks.FileName);
  }
  async FileSaveAsItemClick(){
    const target=await this.BookmarkSaveDialog();
    if(target===null)return;
    this.Bookmarks.FileName=target.filename;
    this.bookmarkFileHandle=target.handle;
    this.bookmarkSaveDirectory=target.directory;
    this.bookmarkSaveFormat=target.format;
    this.bookmarkOpenFolder=null;
    if(!target.handle)return this.SaveBookmarks();
  }
  BookmarkSaveDialog(){
    const dialog=document.createElement('dialog');
    dialog.className='message window';
    dialog.setAttribute('aria-label','Save As');
    dialog.innerHTML=`
      <div class="titlebar">Save As</div>
      <form>
        <label>File name:<input aria-label="File name" autofocus></label>
        <label>Save as type:<select aria-label="Save as type"><option>Bookmark files (*.bmk)</option><option>All files (*.*</option></select></label>
        <div class="save-location" hidden>
          <button type="button">Choose folder…</button><span role="status"></span><button type="button" hidden>Use downloads</button>
        </div>
        <div class="dialog-buttons"><button type="submit">Save</button><button type="button">Cancel</button></div>
      </form>`;
    const input=dialog.querySelector('input'),format=dialog.querySelector('select');
    const form=dialog.querySelector('form'),cancel=form.querySelector('.dialog-buttons button[type=button]');
    const location=form.querySelector('.save-location');
    const [chooseFolder,folderName,useDownloads]=location.children;
    let directory=this.bookmarkSaveDirectory;
    const selectDraft=()=>{input.focus();input.select();};
    const showLocation=()=>{
      folderName.textContent=directory?.name??'Downloads';
      useDownloads.hidden=!directory;
    };
    location.hidden=typeof window.showDirectoryPicker!=='function';
    showLocation();
    chooseFolder.onclick=async()=>{
      try{
        directory=await window.showDirectoryPicker({id:'winquant-bookmarks',mode:'readwrite'});
        showLocation();
      }catch(error){
        if(error.name!=='AbortError')await showError(error);
      }
      if(dialog.open)selectDraft();
    };
    useDownloads.onclick=()=>{
      directory=null;
      showLocation();
      selectDraft();
    };
    const stored=this.Bookmarks.FileName;
    const extension=windowsFileExtension(stored);
    const displayed=stored?stored.slice(0,stored.length-extension.length):'Default';
    input.value=displayed;
    format.selectedIndex=this.bookmarkSaveFormat;
    return new Promise(resolve=>{
      const finish=target=>{dialog.close();dialog.remove();resolve(target);};
      cancel.onclick=()=>finish(null);
      dialog.addEventListener('cancel',event=>{event.preventDefault();if(!form.inert)finish(null);});
      form.onsubmit=async event=>{
        event.preventDefault();
        if(form.inert)return;
        const draft=input.value.trim();
        const suffix=windowsFileExtension(draft.split(/[\\/]/).at(-1));
        const selected=format.selectedIndex;
        const accepted=selected===1&&suffix?[suffix]:['.bmk'];
        const prefilled=stored&&draft===displayed&&selected===this.bookmarkSaveFormat;
        const filename=prefilled?stored:resolveWindowsSaveFilename(draft,'.bmk',accepted).replace(/[. ]+$/,'');
        if(!filename)return;
        form.inert=true;
        try {
          let handle=null;
          if(directory){
            try{
              handle=await directory.getFileHandle(filename);
            }catch(error){
              if(error.name!=='NotFoundError')throw error;
            }
          }
          const exists=directory?!!handle:localStorage.getItem('WinQUANT:'+filename)!==null;
          if(exists&&await message(filename+' already exists.\nDo you want to replace it?','Confirm Save As',
            ['Yes','No'],{cancel:'No',defaultButton:'No'})!=='Yes')return;
          if(directory){
            handle??=await directory.getFileHandle(filename,{create:true});
            await this.WriteBookmarkFile(handle);
          }
          finish({filename,format:selected,directory,handle});
        } catch(error) {
          await message('Cannot save '+filename+'.\n'+error.message,'WinQUANT');
        } finally {
          form.inert=false;
          if(dialog.open)selectDraft();
        }
      };
      document.body.append(dialog);
      dialog.showModal();
      input.select();
    });
  }
  OpenFileDialog({name=this.Bookmarks.FileName,format=this.bookmarkOpenFormat,directory=this.bookmarkOpenFolder,editable=true}={}){
    const dialog=document.createElement('dialog');
    dialog.className='message window';
    dialog.setAttribute('aria-label','Open');
    dialog.innerHTML=`
      <div class="titlebar">Open</div>
      <form>
        <output aria-label="Folder location" hidden></output>
        <label><select aria-label="Bookmark file" size="5"></select></label>
        <label>File name:<input aria-label="File name" autofocus></label>
        <label>Files of type:<select aria-label="Files of type"><option>Bookmark files (*.bmk)</option><option>All files (*.*)</option></select></label>
        <div class="dialog-buttons"><button type="submit">Open</button><button type="button">Browse…</button><button type="button">Choose folder…</button><button type="button" hidden>Open editable file…</button><button type="button">Cancel</button></div>
      </form>`;
    const form=dialog.querySelector('form'),input=dialog.querySelector('input');
    const [list,type]=dialog.querySelectorAll('select');
    const [browse,chooseFolder,openEditable,cancel]=form.querySelectorAll('button[type=button]');
    openEditable.hidden=!editable||typeof window.showOpenFilePicker!=='function';
    const location=form.querySelector('output');
    let folderRoot=directory;
    const prefix='WinQUANT:';
    const files=new Map([['winquant.bmk',{name:'WinQuant.bmk',read:async()=>{
      const response=await fetch('app/WinQuant.bmk');
      if(!response.ok)throw new Error('Cannot open file WinQuant.bmk');
      return new Uint8Array(await response.arrayBuffer());
    }}]]);
    for(const [key,file] of this.openedBookmarkFiles)
      files.set(key,{name:file.name,read:async()=>new Uint8Array(await file.arrayBuffer())});
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key.startsWith(prefix))continue;
      const name=key.slice(prefix.length);
      files.set(name.toLowerCase(),{name,read:()=>Uint8Array.from(JSON.parse(localStorage.getItem(key)))});
    }
    const updateList=()=>{
      const items=directory?directory.files.values():files.values();
      const options=[];
      if(directory?.parent)options.push(new Option('..'));
      for(const child of directory?.folders.values()??[])options.push(new Option(child.name+'/',child.name));
      for(const file of items)
        if(type.selectedIndex===1||windowsFileExtension(file.name)==='.bmk')options.push(new Option(file.name));
      list.replaceChildren(...options);
      list.selectedIndex=-1;
      location.value=directory?.path??'';
      location.hidden=!directory;
    };
    const openDirectory=folder=>{
      directory=folder;
      updateList();
      input.value=prefill;
      input.focus();
      input.select();
    };
    const suffix=windowsFileExtension(name);
    // The filter hides the suffix in the initial edit, but Open resolves the displayed draft.
    const prefill=format===1||suffix==='.bmk'?name.slice(0,name.length-suffix.length):name;
    input.value=prefill;
    type.selectedIndex=format;
    updateList();
    type.onchange=updateList;
    list.onchange=()=>{input.value=list.value;};
    list.ondblclick=()=>{if(list.value)form.requestSubmit();};
    return new Promise(resolve=>{
      const finish=value=>{
        if(!dialog.open)return;
        dialog.close();dialog.remove();resolve(value);
      };
      cancel.onclick=()=>finish(null);
      dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});
      chooseFolder.onclick=async()=>{
        const folder=await chooseBookmarkFolder();
        if(folder&&dialog.open){
          folderRoot=folder;
          openDirectory(folder);
        }
      };
      browse.onclick=async()=>{
        const selected=type.selectedIndex;
        const file=await chooseFile(selected===1?'':'.bmk');
        if(!file)return;
        try {
          const bytes=new Uint8Array(await file.arrayBuffer());
          if(!dialog.open)return;
          this.openedBookmarkFiles.set(file.name.toLowerCase(),file);
          finish({name:file.name,bytes,format:selected,folder:null});
        } catch(error) {
          if(dialog.open)showError(error);
        }
      };
      openEditable.onclick=async()=>{
        const selected=type.selectedIndex;
        const options={id:'winquant-bookmark'};
        if(selected===0){
          options.types=[{description:'Bookmark files',accept:{'application/octet-stream':['.bmk']}}];
          options.excludeAcceptAllOption=true;
        }
        try{
          const [handle]=await window.showOpenFilePicker(options);
          if(!handle||!dialog.open)return;
          const file=await handle.getFile();
          finish({name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),format:selected,folder:null,handle});
        }catch(error){
          if(dialog.open&&error.name!=='AbortError')await showError(error);
        }
      };
      form.onsubmit=async event=>{
        event.preventDefault();
        const draft=input.value.trim();
        const quoted=draft.startsWith('"')&&draft.endsWith('"');
        const path=quoted?draft.slice(1,-1):draft;
        const name=directory?path:path.split(/[\\/]/).at(-1);
        if(!name)return;
        const key=name.toLowerCase();
        const selected=type.selectedIndex;
        const selectedRoot=directory?folderRoot:null;
        const entry=directory?resolveBookmarkFolderEntry(directory,path,quoted):null;
        if(entry?.directory){openDirectory(entry.directory);return;}
        const file=directory?(entry?.file&&{
          name:entry.file.name,read:async()=>new Uint8Array(await entry.file.arrayBuffer()),
        }):files.get(key)??(!quoted&&!windowsFileExtension(name)?files.get(key+'.bmk'):undefined);
        if(!file){await message(name+'\nFile not found.\nCheck the file name and try again.','Open');return;}
        try {
          finish({name:file.name,bytes:await file.read(),format:selected,folder:selectedRoot});
        } catch(error) {
          if(dialog.open)showError(error);
        }
      };
      document.body.append(dialog);
      dialog.showModal();
      input.select();
    });
  }
  async FileOpenItemClick(){if(await this.CloseBookmarks()!=='Cancel'){const file=await this.OpenFileDialog();if(file){this.bookmarkOpenFormat=file.format;this.bookmarkOpenFolder=file.folder;this.bookmarkFileHandle=file.handle??null;this.Bookmarks.FileName=file.name;this.Bookmarks.LoadFromFile(file.bytes);}this.CurrMark=0;this.UpdateFormData();}}
  HelpAboutExecute(){this.AboutBox.Execute();}
  async BookmarkManagerClick(){if(await this.BookmarkManagerDlg.Execute(this.Bookmarks))this.Bookmarks.Copy(this.BookmarkManagerDlg.GetBookmarks());this.UpdateFormData();}
  FuncEditExit(){this.Doc.Func=this.r.FuncEdit.value.slice(0,255);}
  DirectIRadioBtnClick(){this.r.FuncEdit.disabled=false;for(const c of this.r.FnPanel.querySelectorAll('button'))c.disabled=true;}
  CalcIRadioBtnClick(){this.r.FuncEdit.value='';this.r.FuncEdit.disabled=true;for(const c of this.r.FnPanel.querySelectorAll('button'))c.disabled=false;this.Tester.Reset();}
  FnButtonsClick(el){const spec=forms.MainWin.children.find(c=>c.name==='PageControl').children[0].children.find(c=>c.name==='FnPanel').children.find(c=>c.name===el.id);this.Tester.AddTag(spec.props.Tag||0,spec.props.Caption);this.Doc.Func=this.Tester.GetString();this.r.FuncEdit.value=this.Doc.Func;}
  FnDelBtnClick(){this.Tester.DeleteTag();this.Doc.Func=this.Tester.GetString();this.r.FuncEdit.value=this.Doc.Func;}
  FnClearBtnClick(){this.r.FuncEdit.value='';this.Tester.Reset();}
  RevXBtnClick(){[this.Doc.XF,this.Doc.XT]=[this.Doc.XT,this.Doc.XF];this.UpdateFormData();}
  RevYBtnClick(){[this.Doc.YF,this.Doc.YT]=[this.Doc.YT,this.Doc.YF];this.UpdateFormData();}
  ZoomIn(el){this.ScaleAxes(el,true);}
  ZoomOut(el){this.ScaleAxes(el,false);}
  ScaleAxes(el,inside){const id=el.id;for(const [axis,match] of [['X',inside?'StretchXBtn':'ShrinkXBtn'],['Y',inside?'StretchYBtn':'ShrinkYBtn']])if(id===(inside?'ZoomInBtn':'ZoomOutBtn')||id===match)for(const end of ['F','T']){const k=axis+end;this.Doc[k]=S(inside?this.Doc[k]/this.ZoomRatio:this.Doc[k]*this.ZoomRatio);}this.UpdateFormData();}
  UDBtnClick(el){let len=S(scaledSpanSingle(this.Doc.YF,this.Doc.YT,this.Percent,100));if(el===this.r.UpBtn)len=-len;this.Doc.YF=S(this.Doc.YF-len);this.Doc.YT=S(this.Doc.YT-len);this.UpdateFormData();}
  LRBtnClick(el){let len=S(scaledSpanSingle(this.Doc.XF,this.Doc.XT,this.Percent,100));if(el===this.r.RightBtn)len=-len;this.Doc.XF=S(this.Doc.XF+len);this.Doc.XT=S(this.Doc.XT+len);this.UpdateFormData();}
  CenterBtnClick(){for(const axis of ['X','Y']){const rad=S((this.Doc[axis+'T']-this.Doc[axis+'F'])/2);this.Doc[axis+'F']=-rad;this.Doc[axis+'T']=rad;}this.UpdateFormData();}
  ResComboChange(){this.Doc.SetRes(...PredefRes[this.r.ResCombo.selectedIndex]);this.UpdateFormData();}
  GetRangeBtnClick(el){[this.Doc.RangeF,this.Doc.RangeT]=el===this.r.GetRangeBtn?this.ResultWin.GetLastMinMax():[this.Calculator.MinVal,this.Calculator.MaxVal];this.UpdateFormData();}
  RangeZoomBtnClick(el){const ratio=el===this.r.RangeZoomInBtn?S(1/this.ZoomRatio):this.ZoomRatio;this.Doc.RangeF=S(this.Doc.RangeF*ratio);this.Doc.RangeT=S(this.Doc.RangeT*ratio);this.UpdateFormData();}
  RangeLRBtnClick(el){let len=S(scaledSpanSingle(this.Doc.RangeF,this.Doc.RangeT,this.Percent,100));if(el===this.r.RangeLeftBtn)len=-len;this.Doc.RangeF=S(this.Doc.RangeF+len);this.Doc.RangeT=S(this.Doc.RangeT+len);this.UpdateFormData();}
  AdaptBtnClick(){const d=this.Doc,mid=S((d.YT+d.YF)/2),dia=S(scaledSpanSingle(d.XF,d.XT,d.GetYRes(),2*d.GetXRes()));d.YF=S(mid-dia);d.YT=S(mid+dia);this.UpdateFormData();}
  RestoreDefaultsBtnClick(){this.ZoomRatio=2;this.Percent=10;this.UpdateFormData();}
  BindIntervalTrack(){
    const track=this.r.IntervalTrack;
    bindRangeTrackPaging(track);
    const move=delta=>{
      const previous=track.value;
      track.value=Number(previous)+delta;
      if(track.value!==previous)track.dispatchEvent(new Event('input',{bubbles:true}));
    };
    track.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      const step={ArrowUp:-1,ArrowDown:1,PageUp:-1,PageDown:1}[event.key];
      if(step===undefined)return;
      event.preventDefault();
      move(step);
    });
    let wheelDelta=0;
    track.addEventListener('wheel',event=>{
      const {deltaMode,deltaY}=event;
      if(track.disabled||document.activeElement!==track||!deltaY)return;
      event.preventDefault();
      const units=deltaMode===1?40:deltaMode===2?120:1;
      wheelDelta+=deltaY*units;
      const steps=Math.trunc(wheelDelta/120);
      wheelDelta-=steps*120;
      if(steps)move(steps);
    },{passive:false});
  }
  IntervalTrackChange(){if(Number(this.r.IntervalTrack.value)!==this.CurrInt){this.CurrInt=Number(this.r.IntervalTrack.value);this.UpdateFormData();}}
  PaintColorPreviews(){
    const d=this.Doc,r=this.r;
    for(const [canvas,global] of [[r.GlobIntPrevBox,true],[r.ColorPreviewBox,false]]){
      const width=canvas.width,height=canvas.height,b={width,height,data:new Uint8Array(width*height*4)};
      // GDI clips boundary pixels but the source still calls the RNG for those pixels.
      for(let x=0;x<=width;x++)for(let y=global?3:0;y<=height;y++)pixel(b,x,y,global?d.GetColorGlobal(S(x/width),{X:x,Y:y}):d.GetColorAtInt(S(x/width),d.RequiredInt(this.CurrInt),{X:x,Y:y}));
      if(global){
        for(let x=0;x<width;x++)for(let y=0;y<3;y++)pixel(b,x,y,0);
        const i=d.RequiredInt(this.CurrInt),roundUp=x=>{const n=Math.trunc(x);return x!==n?n+1:n;};
        const left=roundUp(S(i.FromPer*width)),right=roundUp(S(i.ToPer*width))-1;
        for(let y=2;y>0;y--)pixel(b,left,y,0xffffff);
        for(let x=left;x<right;x++)pixel(b,x,0,0xffffff);
        // A collapsed interval draws the top span backwards by one pixel.
        if(right===left-1)pixel(b,left,0,0xffffff);
        for(let y=0;y<3;y++)pixel(b,right,y,0xffffff);
      }
      blit(canvas,b);
    }
  }
  async ChooseColor(key){
    const target=key==='UndefColor'?this.Doc:this.Doc.RequiredInt(this.CurrInt);
    const color=await this.choosePaletteColor(cssColor(target[key]));
    if(color===null)return;
    target[key]=fromCSS(color);
    this.UpdateFormData();
  }
  LColBitBtnClick(){return this.ChooseColor('LeftColor');}RColBitBtnClick(){return this.ChooseColor('RightColor');}NaNColBitBtnClick(){return this.ChooseColor('UndefColor');}
  SplitBtnClick(){this.Doc.SplitInt(this.CurrInt);this.UpdateFormData();}
  RemoveBtnClick(){this.Doc.DelAndResizeInt(this.CurrInt);this.CurrInt=0;this.UpdateFormData();}
  EffectComboChange(){this.Doc.RequiredInt(this.CurrInt).Effect=this.r.EffectCombo.selectedIndex;this.UpdateFormData();}
  IntEditExit(el){try{if(el===this.r.IntFromEdit)this.Doc.ChangeFromInt(this.CurrInt,this.ToFloat(el.value,100));else this.Doc.ChangeToInt(this.CurrInt,this.ToFloat(el.value,100));}catch(e){if(e.name!=='EConvertError')throw e;}this.UpdateFormData();}
  PatternChange(){this.Doc.RequiredInt(this.CurrInt).Pattern=this.r.PatternCombo.selectedIndex;this.UpdateFormData();}
  InvertCheckClick(){this.Doc.RequiredInt(this.CurrInt).Invert=this.r.InvertPatternCheck.checked;this.UpdateFormData();}
  IPComboChange(){this.Doc.RequiredInt(this.CurrInt).IPStyle=this.r.IPCombo.selectedIndex;this.UpdateFormData();}
  LevellingEditExit(){try{const num=this.ToFloat(this.r.LevellingEdit.value);if(num>0&&num<100)this.Doc.RequiredInt(this.CurrInt).LevORRand=S(100/num);}catch(e){if(e.name!=='EConvertError')throw e;}this.UpdateFormData();}
  SwapColorsBtnClick(){const i=this.Doc.RequiredInt(this.CurrInt);[i.LeftColor,i.RightColor]=[i.RightColor,i.LeftColor];this.UpdateFormData();}
  CopyIntBtnClick(){this.CopyInt={...this.Doc.RequiredInt(this.CurrInt)};}
  PasteIntBtnClick(){this.Doc.CopyIntColoring(this.CurrInt,this.CopyInt);this.UpdateFormData();}
  SetEqLengthsbtnClick(){this.Doc.EqualizeIntLengths();this.UpdateFormData();}
  WinQUANTHelpClick(){return this.help.open();}
}
try{window.WinQUANT=new TPagesDlg();}catch(e){showError(e);}
