import {TDocument} from './Document.js';
import {TCalculator} from './Calculations.js';
import {BMP,FloatToStr} from './Delphi.js';
import {makeForm,menu,forms,blit,message,showError,download} from './Forms.js';
import {TPreferencesDlg} from './Preferences.js';
import {encodeJpeg} from './Jpeg.mjs';
import {resolveWindowsSaveFilename,windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';
import {bindResultViewport} from './ResultViewport.js';

async function writeImageFile(directory,name,bytes) {
  let file;
  try{
    file=await directory.getFileHandle(name);
  }catch(e){
    if(e.name!=='NotFoundError')throw e;
  }
  if(file){
    const choice=await message(name+' already exists.\nDo you want to replace it?','Confirm Save As',['Yes','No'],{cancel:'No',defaultButton:'No'});
    if(choice!=='Yes')return false;
  }
  file??=await directory.getFileHandle(name,{create:true});
  await new Blob([bytes]).stream().pipeTo(await file.createWritable());
  return true;
}

export class TResultWin {
  constructor(onMinimize) {
    this.Bitmap={};
    this.TmpDoc=new TDocument();
    this.Calculator=new TCalculator();
    this.Calculator.OnError=message=>showError(new Error(message));
    this.JPEGQuality=100;
    this.imageSaveFormat=0;
    this.imageSaveDirectory=null;
    this.busy=false;
    this.preferences=new TPreferencesDlg();
    this.onMinimize=onMinimize;
    this.form=makeForm('Result',{Close:()=>this.Minimize()});
    const {shell,refs}=this.form;
    shell.id='Result_window';
    const minimize=document.createElement('button');
    minimize.className='result-minimize';
    minimize.tabIndex=-1;
    minimize.textContent='_';
    minimize.setAttribute('aria-label','Minimize Image');
    minimize.onclick=()=>this.Minimize();
    shell.querySelector('.close').before(minimize);

    this.restoreButton=document.createElement('button');
    this.restoreButton.id='Result_restore';
    this.restoreButton.textContent='Image';
    this.restoreButton.setAttribute('aria-label','Restore Image');
    this.restoreButton.setAttribute('aria-controls',shell.id);
    this.restoreButton.onclick=()=>this.Restore();
    this.Hide();

    menu(this.form,forms.Result.children.find(c=>c.cls==='TMainMenu'),{
      SaveAbortClick:()=>this.SaveAbortClick(),PreferencesClick:()=>this.PreferencesClick(),
    });
    const progress=document.createElement('progress');
    progress.id='Result_ProgressBar';
    progress.max=100;
    refs.ProgressBar.replaceWith(progress);
    refs.ProgressBar=progress;
    refs.StatusBar.innerHTML='<span></span><span></span>';
    this.viewport=bindResultViewport(refs.DisplayScroll,refs.DisplayBox);
  }
  Hide(){
    this.form.shell.hidden=true;
    this.restoreButton.hidden=true;
  }
  Minimize(){
    this.viewport.finishHorizontalMotion();
    this.form.shell.hidden=true;
    this.restoreButton.hidden=false;
    this.onMinimize?.();
  }
  Restore(focus=true){
    const wasMinimized=!this.restoreButton.hidden;
    this.form.shell.hidden=false;
    this.restoreButton.hidden=true;
    if(wasMinimized)this.viewport.recenter();
    if(focus)this.form.shell.focus({preventScroll:true});
  }
  async Execute(doc,{focus=false}={}){
    this.TmpDoc.Copy(doc);const r=this.form.refs;this.busy=true;r.SaveAbort.textContent='Abort';r.SaveAbort.dataset.mnemonic='a';r.StatusBar.hidden=true;r.ProgressBar.hidden=false;r.ProgressBar.value=0;
    this.Restore(focus);
    this.Calculator.OnProgress=(_,n)=>{r.ProgressBar.value=n;};
    try{
      const [width,height]=this.TmpDoc.GetRes();
      if(r.DisplayBox.width!==width||r.DisplayBox.height!==height)blit(r.DisplayBox,this.Bitmap,width,height);
      this.viewport.recenter();
      // The calculation changes the bitmap in memory while the window continues to show its previous paint.
      await this.Calculator.Calculate(this.Bitmap,this.TmpDoc,()=>new Promise(resolve=>setTimeout(resolve,0)));
    }finally{
      this.busy=false;r.ProgressBar.hidden=true;r.StatusBar.hidden=false;r.StatusBar.children[0].textContent='Minimal value = '+FloatToStr(this.Calculator.MinVal);r.StatusBar.children[1].textContent='Maximal value = '+FloatToStr(this.Calculator.MaxVal);r.SaveAbort.textContent='Save image';r.SaveAbort.dataset.mnemonic='s';
      // A rejected formula leaves the previous bitmap inside the requested paint box.
      blit(r.DisplayBox,this.Bitmap,r.DisplayBox.width,r.DisplayBox.height);
      this.viewport.recenter();
    }
  }
  Abort(){this.Calculator.StopIt=true;}
  GetLastMinMax(){return [this.Calculator.MinVal,this.Calculator.MaxVal];}
  SaveAbortClick(){if(this.busy)this.Abort();else return this.ImageSave();}
  ImageSave(){
    const d=document.createElement('dialog');
    d.className='message window';
    d.setAttribute('aria-label','Save image');
    d.innerHTML=`
      <div class="titlebar">Save image</div>
      <form>
        <label>File name:<input aria-label="File name" value="Image" autofocus></label>
        <label>Save as type:<select aria-label="Save as type"><option>Formát JPEG (*.jpg)</option><option>Bitmapy (*.bmp)</option></select></label>
        <div class="save-location" hidden>
          <button type="button">Choose folder…</button><span role="status"></span><button type="button" hidden>Use downloads</button>
        </div>
        <div class="dialog-buttons"><button type="submit">Save</button><button type="button">Cancel</button></div>
      </form>`;
    const input=d.querySelector('input'),format=d.querySelector('select');
    const form=d.querySelector('form'),cancel=form.querySelector('.dialog-buttons button[type=button]');
    const folderControls=form.querySelector('.save-location');
    const [chooseFolder,folderName,useDownloads]=folderControls.children;
    const showLocation=()=>{
      folderName.textContent=this.imageSaveDirectory?.name??'Downloads';
      useDownloads.hidden=!this.imageSaveDirectory;
    };
    const selectDraft=()=>{input.focus();input.select();};
    folderControls.hidden=typeof window.showDirectoryPicker!=='function';
    showLocation();
    chooseFolder.onclick=async()=>{
      try{
        this.imageSaveDirectory=await window.showDirectoryPicker({id:'winquant-image',mode:'readwrite'});
        showLocation();
      }catch(e){
        if(e.name!=='AbortError')await showError(e);
      }
      if(d.open)selectDraft();
    };
    useDownloads.onclick=()=>{
      this.imageSaveDirectory=null;
      showLocation();
      selectDraft();
    };
    format.selectedIndex=this.imageSaveFormat;
    const formatSuffix=()=>format.selectedIndex===1?'.bmp':'.jpg';
    let defaultSuffix=formatSuffix();
    format.onchange=()=>{defaultSuffix=formatSuffix();};
    const close=()=>{d.close();d.remove();};
    cancel.onclick=close;
    d.addEventListener('cancel',e=>{e.preventDefault();if(!form.inert)close();});
    form.onsubmit=async event=>{
      event.preventDefault();
      if(form.inert)return;
      const draft=input.value.trim();
      const path=draft.startsWith('"')&&draft.endsWith('"')?draft.slice(1,-1):draft;
      if (/[<>:"|\x00-\x1f]/.test(path.replace(/^[a-z]:/i,''))) {
        await message(draft+'\nThe file name is not valid.','Save image');
        selectDraft();
        return;
      }
      const leaf=path.split(/[\\/]/).at(-1);
      if (/[?*]/.test(leaf)) {
        const suffix=windowsFileExtension(leaf);
        // A wildcard changes the common dialog's default extension while keeping the selected encoder.
        defaultSuffix=suffix&&!/[?*]/.test(suffix)?suffix:'.jpg';
        selectDraft();
        return;
      }
      const selectedFormat=format.selectedIndex,bmp=selectedFormat===1;
      const name=resolveWindowsSaveFilename(input.value||'Image',defaultSuffix);
      if(!name)return;
      const directory=this.imageSaveDirectory;
      const accept=()=>{
        // The original resets the filename but keeps the last accepted filter.
        this.imageSaveFormat=selectedFormat;
        close();
      };
      if(directory)form.inert=true;
      else accept();
      try{
        if(!this.Bitmap.data)throw new Error('Bitmap image is not valid');
        const bytes=bmp?BMP(this.Bitmap):encodeJpeg(this.Bitmap,this.JPEGQuality);
        if(directory){
          if(await writeImageFile(directory,name,bytes))accept();
        }else{
          // A neutral download type keeps Chromium from appending a suffix to a quoted name.
          const type=windowsFileExtension(name)?(bmp?'image/bmp':'image/jpeg'):undefined;
          download(bytes,name,type);
        }
      }catch(e){
        await showError(e);
      }finally{
        form.inert=false;
        if(d.open)selectDraft();
      }
    };
    document.body.append(d);d.showModal();
    input.select();
  }
  async PreferencesClick(){const quality=await this.preferences.Execute(this.JPEGQuality);if(quality!==null)this.JPEGQuality=quality;}
}
