import {bitmap, mosaicAtlas, drawMosaic, prepareBmpBands, decodeBMP, stretchBitmap, blit, cssColor} from './Graphics.js';
import {prepareMosaicJpeg} from './Jpeg.mjs';
import {StrToInt, DelimitedText, textLines, decodeText} from './Delphi.js';
import {circuitSaveTarget,circuitImageFilterDraft} from './SaveName.js';
import {circuitOpenName} from './OpenName.js';
import {enterFolder,localFile} from './LocalFolder.js';
import {bindSpinEdit} from './MainSpin.js';
import {showEditor} from './Unit2.js';
import {circuitColorPicker} from './ColorDialog.js';

// Unit1: global mosaic state and TForm1 handlers, 004eeccc–004f0d88.
export class TForm1 {
  constructor() {
    this.lineWidth=5; this.gap=5; this.lines=4; this.tileSize=45;
    this.background=0xffffff; this.foreground=0;this.columns=5;this.rows=5;
    this.pattern={columns:3,rows:3,cells:new Int32Array(2500)};
    this.resolution=0;this.sizeLabel='675 x 675';this.atlasBacking=null;
  }
  updateLabel(multiplier=1) {
    this.sizeLabel=`${Math.imul(Math.imul(this.pattern.columns,this.columns),this.tileSize)*multiplier|0} x ${Math.imul(Math.imul(this.pattern.rows,this.rows),this.tileSize)*multiplier|0}`;
  }
  SpinEdit1Change(value) {this.lineWidth=value;this.updateTileSize();}
  SpinEdit2Change(value) {this.lines=value;this.updateTileSize();}
  SpinEdit3Change(value) {this.columns=value;this.updateLabel();}
  SpinEdit4Change(value) {this.rows=value;this.updateLabel();}
  SpinEdit5Change(value) {this.gap=value;this.updateTileSize();}
  updateTileSize() {
    this.tileSize=Math.trunc(((Math.imul((this.lineWidth*2+this.gap*2)|0,this.lines)+this.gap*2)|0)/2);
    this.updateLabel();
  }
  ComboBox1Change(index) {this.resolution=index;this.updateLabel(index+1);}
  ReadPattern(text) {
    const lines=textLines(text);this.pattern.cells.fill(0);
    let columns=0;
    for(let y=0;y<lines.length;y++) {
      const fields=DelimitedText(lines[y]);columns=fields.length;
      for(let x=0;x<columns;x++) {
        const value=StrToInt(fields[x]);
        if(x>=50 || y>=50) throw Error('Access violation');
        this.pattern.cells[x*50+y]=value;
      }
    }
    this.pattern.rows=lines.length;this.pattern.columns=columns;
  }
  WritePattern() {
    let text='';
    for(let y=0;y<this.pattern.rows;y++) {
      for(let x=0;x<this.pattern.columns;x++) text+=`${this.pattern.cells[x*50+y]} `;
      text+='\r\n';
    }
    return text;
  }
  createAtlas(multiplier) {
    const atlas=mosaicAtlas(this,multiplier);
    if(!this.atlasBacking) this.atlasBacking={width:21*this.tileSize*multiplier,height:18*this.tileSize*multiplier};
    return atlas;
  }
  Button1Click() {
    const atlas=this.createAtlas(1);
    this.preview??=bitmap(1350,1350);
    return drawMosaic(this.preview,atlas,this.pattern,this,1,this.atlasBacking);
  }
  Button2Click(format=null) {
    const multiplier=this.resolution+1,atlas=this.createAtlas(multiplier);
    const width=Math.imul(Math.imul(this.pattern.columns,this.columns),this.tileSize)*multiplier|0;
    const height=Math.imul(Math.imul(this.pattern.rows,this.rows),this.tileSize)*multiplier|0;
    const prepare=format==='jpeg'?prepareMosaicJpeg:format==='bmp'||format===true?prepareBmpBands:null;
    const output=prepare?prepare(width,height):bitmap(width,height);
    let drawFailed=false;
    const draw=(band,top)=>{
      try {return drawMosaic(band,atlas,this.pattern,this,multiplier,this.atlasBacking,top);}
      catch(error){drawFailed=true;throw error;}
    };
    try {return prepare?output(draw):draw(output);}
    finally {
      // Button2Click divides the global tile size again after DrawMosaic has restored it.
      this.tileSize=drawFailed?Math.imul(this.tileSize,multiplier):Math.trunc(this.tileSize/multiplier);
    }
  }
}

if(typeof document!=='undefined') {
  const form=new TForm1(),$=id=>document.getElementById(id);
  let icons=[],saveKind='pattern',lastOpenName='',lastPatternName='',lastImageName='',lastImageType=0,activeImageType=0;
  const openDialog=$('OpenDialog'),saveDialog=$('SaveDialog');
  let localFolder=null;
  const knownFiles=new Map();
  function rememberFile(name,read) {knownFiles.set(name.toLowerCase(),{name,read});}
  function rememberPattern(name,text) {rememberFile(name,()=>text);}
  function errorMessage(error,title='Circuit Mozaic Generator') {
    $('messageTitle').textContent=title;
    $('message').textContent=error.message||String(error);
    if(!$('MessageDialog').open) $('MessageDialog').showModal();
  }
  const action=fn=>async()=>{try {await fn();} catch(error) {errorMessage(error);}};
  const busyFiles=new WeakSet();
  const fileAction=(dialog,fn)=>action(async()=>{
    if(!dialog.open||busyFiles.has(dialog))return;
    const controls=[...dialog.querySelectorAll('button:enabled,input:enabled,select:enabled')];
    busyFiles.add(dialog);
    for(const control of controls)control.disabled=true;
    try {await fn();}
    finally {
      for(const control of controls)control.disabled=false;
      busyFiles.delete(dialog);
      if(dialog.open)dialog.querySelector('input[type=text]').focus();
    }
  });
  for(const dialog of [openDialog,saveDialog])dialog.addEventListener('cancel',event=>{
    if(busyFiles.has(dialog))event.preventDefault();
  });
  const label=()=>$('Label9').textContent=form.sizeLabel;
  for(const button of document.querySelectorAll('dialog .close')) button.onclick=()=>button.closest('dialog').close();
  for(let i=1;i<=5;i++) bindSpinEdit($(`SpinEdit${i}`),value=>{
    form[`SpinEdit${i}Change`](value);label();
  });
  $('ComboBox1').onchange=()=>{form.ComboBox1Change($('ComboBox1').selectedIndex);label();};
  const chooseColor=circuitColorPicker();
  for(const [id,property] of [['Image5','background'],['Image6','foreground']]) {
    const swatch=$(id);
    swatch.onclick=action(async()=>{
      const color=await chooseColor();
      if(color!==null){
        swatch.dataset.color=swatch.style.backgroundColor=color;
        form[property]=cssColor(color);
      }
    });
  }
  $('Button1').onclick=action(()=>{
    try {form.Button1Click();} finally {if(form.preview) blit($('Image1'),form.preview);}
  });
  function acceptedPattern() {$('Button4').textContent='Upravit vzor';$('Button7').disabled=false;}
  $('Button4').onclick=action(async()=>{
    await ready;
    showEditor(form.pattern,selection,icons,acceptedPattern,errorMessage);
  });
  const selection={column:0,row:0};
  function showLocation(dialog) {
    const output=dialog.querySelector('.folder-controls output');
    output.value=localFolder?[localFolder.root.name,...localFolder.path].join('/'):
      dialog===openDialog?'Examples and uploads':'Downloads';
    dialog.querySelector('[data-reset-folder]').hidden=!localFolder;
  }
  async function refreshFiles() {
    const folders=[],names=[];
    if(localFolder) {
      for await(const entry of localFolder.directory.values()) {
        if(entry.kind==='directory')folders.push(entry.name);
        else if(entry.name.toLowerCase().endsWith('.dat'))names.push(entry.name);
      }
      folders.sort();
      if(localFolder.path.length)folders.unshift('..');
    } else {
      for(const file of knownFiles.values())if(file.name.toLowerCase().endsWith('.dat'))names.push(file.name);
    }
    const entries=folders.map(name=>{
      const option=new Option(name+'/',name);option.dataset.folder='true';return option;
    });
    entries.push(...names.sort().map(name=>new Option(name,name)));
    $('files').replaceChildren(...entries);
    $('files').selectedIndex=entries.findIndex(option=>!option.dataset.folder&&option.value.toLowerCase()===lastOpenName.toLowerCase());
  }
  for(const dialog of [openDialog,saveDialog]) {
    const panel=dialog.querySelector('.folder-controls');
    panel.hidden=typeof window.showDirectoryPicker!=='function';
    const update=async()=>{
      showLocation(dialog);
      if(dialog===openDialog)await refreshFiles();
    };
    panel.querySelector('[data-choose-folder]').onclick=fileAction(dialog,async()=>{
      try {
        const root=await window.showDirectoryPicker({id:'circuit-mozaic-files',mode:'readwrite'});
        localFolder={root,path:[],directory:root};
        await update();
      } catch(error) {
        if(error.name!=='AbortError')throw error;
      }
    });
    panel.querySelector('[data-reset-folder]').onclick=fileAction(dialog,async()=>{
      localFolder=null;
      await update();
    });
  }
  $('Button3').onclick=action(async()=>{
    await ready;
    if(openDialog.open||busyFiles.has(openDialog))return;
    $('openFilename').value=lastOpenName;
    showLocation(openDialog);
    openDialog.showModal();
    await fileAction(openDialog,refreshFiles)();
    $('openFilename').focus();
    $('openFilename').select();
  });
  async function acceptOpen(draft) {
    const name=circuitOpenName(draft);
    if(!name)return;
    if(localFolder&&$('files').selectedOptions[0]?.dataset.folder) {
      localFolder=await enterFolder(localFolder,[name]);
      $('openFilename').value='';
      showLocation(openDialog);
      await refreshFiles();
      return;
    }
    lastOpenName=name;
    openDialog.close();
    try {
      let data;
      if(localFolder) {
        const source=await localFile(localFolder,draft,name);
        if(!source.handle)throw Error('Soubor neexistuje.');
        localFolder=source.parent;
        data=await (await source.handle.getFile()).arrayBuffer();
      } else {
        const file=knownFiles.get(name.toLowerCase());
        if(!file)throw Error('Soubor neexistuje.');
        data=await file.read();
      }
      form.ReadPattern(typeof data==='string'?data:decodeText(data));acceptedPattern();
    } catch(error) {errorMessage(error,'Circuitmozaicgenerator');}
  }
  $('browse').onclick=()=>$('OpenDialog1').click();
  $('OpenDialog1').onchange=fileAction(openDialog,async()=>{
    const file=$('OpenDialog1').files[0];
    try {
      if(file) {
        rememberFile(file.name,()=>file.arrayBuffer());
        localFolder=null;
        await acceptOpen(file.name);
      }
    }
    finally {$('OpenDialog1').value='';}
  });
  const submitOpen=fileAction(openDialog,()=>acceptOpen($('openFilename').value));
  const pickKnown=()=>{if($('files').value)$('openFilename').value=$('files').value;};
  $('files').onchange=pickKnown;
  $('files').ondblclick=()=>{pickKnown();submitOpen();};
  $('openFilename').oninput=()=>{$('files').selectedIndex=-1;};
  $('openFile').onclick=submitOpen;
  for(const id of ['openFilename','files']) $(id).onkeydown=event=>{
    if(event.key==='Enter'){
      event.preventDefault();
      if(id==='files')pickKnown();
      submitOpen();
    }
  };
  function showSave(kind) {
    if(saveDialog.open||busyFiles.has(saveDialog))return;
    saveKind=kind;$('filename').value=kind==='pattern'?lastPatternName:lastImageName;
    $('filetype').replaceChildren(...(kind==='pattern'?['Data files (*.dat)']:['JPEG Image File (*.jpg)','Bitmaps (*.bmp)']).map((name,index)=>new Option(name,index)));
    if(kind==='image') $('filetype').selectedIndex=activeImageType=lastImageType;
    showLocation(saveDialog);
    saveDialog.showModal();$('filename').focus();$('filename').select();
  }
  $('Button7').onclick=()=>showSave('pattern');$('Button2').onclick=()=>showSave('image');
  $('filetype').onchange=()=>{
    const type=$('filetype').selectedIndex;
    if(saveKind==='image'&&type!==activeImageType){
      $('filename').value=circuitImageFilterDraft($('filename').value,type===1?'bmp':'jpeg');
      activeImageType=type;
    }
  };
  function download(blob,name) {
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('saveFile').onclick=fileAction(saveDialog,async()=>{
    const bmp=$('filetype').selectedIndex===1;
    const draft=$('filename').value,kind=saveKind==='pattern'?'pattern':bmp?'bmp':'jpeg';
    const target=circuitSaveTarget(draft,kind);
    if(!target)return;
    const {picker,output:name}=target;
    const local=localFolder&&await localFile(localFolder,draft,name);
    if(local) {
      const {tileSize,atlasBacking}=form;
      const blob=kind==='pattern'?new Blob([form.WritePattern()]):form.Button2Click(kind);
      try {
        const handle=local.handle??await local.parent.directory.getFileHandle(name,{create:true});
        await blob.stream().pipeTo(await handle.createWritable({mode:'exclusive'}));
      } catch(error) {
        // A failed disk write must not consume the high-resolution export step.
        Object.assign(form,{tileSize,atlasBacking});
        throw error;
      }
      localFolder=local.parent;
    }
    saveDialog.close();
    if(saveKind==='pattern') {
      lastPatternName=picker;
      if(!local) {
        const text=form.WritePattern();
        localStorage.setItem(`CircuitMozaic:pattern:${name}`,text);rememberPattern(name,text);
        download(new Blob([text],{type:'application/octet-stream'}),name);
      }
    } else {
      lastImageType=$('filetype').selectedIndex;
      lastImageName=picker;
      if(!local)download(form.Button2Click(kind),name);
    }
  });
  $('filename').onkeydown=event=>{
    if(event.key==='Enter'){
      event.preventDefault();
      $('saveFile').click();
    }
  };
  const ready=(async()=>{
    const response=await fetch('port/manifest.json');if(!response.ok)throw Error('The specified file was not found');
    const manifest=await response.json();
    for(const name of manifest.examples)rememberFile(name,async()=>{
      const response=await fetch(`app/examples/${encodeURIComponent(name)}`);
      if(!response.ok)throw Error('Soubor neexistuje.');
      return response.arrayBuffer();
    });
    for(let id=0;id<15;id++) {
      const response=await fetch(`app/img/img${String(id).padStart(2,'0')}.bmp`);
      if(!response.ok)throw Error('The specified file was not found');
      const decoded=decodeBMP(await response.arrayBuffer()),canvas=document.createElement('canvas');blit(canvas,decoded);
      const palette=canvas.toDataURL();blit(canvas,stretchBitmap(decoded,36,36));icons.push({palette,grid:canvas.toDataURL()});
    }
    for(let i=0;i<localStorage.length;i++) {
      const key=localStorage.key(i);if(key.startsWith('CircuitMozaic:pattern:'))rememberPattern(key.slice(22),localStorage.getItem(key));
    }
    document.body.dataset.ready='true';
  })();
  ready.catch(errorMessage);
}
