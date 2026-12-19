import {inserting} from './Insertion.js';
import {bindInsertionScrollbar} from './InsertionScrollbar.js';
import {Selection} from './Selection.js';
import {decodeBitmap, decodeJpegTile, recolor, drawImage, encodeBitmap, copyTileBitmap, iconFrameForSize} from './Bitmap.js';
import {readWindowsBmp} from '../../../../_runtime/gdip-bmp.mjs';
import {readWindowsIconFrames} from '../../../../_runtime/gdip-ico.mjs';
import {decodePngAlpha} from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';
import {decodeTIFF} from '../../../../_runtime/tiff/GdiDecode.mjs';
import {normalizeGdiTiffRaster} from '../../../../_runtime/tiff/GdiRaster.mjs';
import {readWindowsGif} from '../../../../_runtime/gif/WindowsRaster.mjs';
import {chooseWin32Color} from '../../../../_runtime/win32-color-dialog.mjs';
import {readSettings, writeSettings, colorCSS} from './Settings.js';
import {zipFiles, unzipFiles} from './Archive.js';
import {saveTileBmp, saveTilePng} from './TileImage.js';
import {encodeJpeg} from '../../../../_runtime/ijg/Jpeg.mjs';
import {NumericUpDown, numericValue, decimalInt, decimalText, decimalProduct, decimalQuotientInt, decimalSeparator, parseDecimal} from './NumericUpDown.js';
import {alphabetThumbnail,loadThumbnailColors,thumbnailSize} from './AlphabetThumbnail.js';
const $ = id => document.getElementById(id);
const defaults = ['triangle','triangle2','triangle3','triangle4','q_circle','q_circle_inv','q_circle2','q_circle2_inv','q_circle3','q_circle3_inv','q_circle4','q_circle4_inv','empty','full'];
async function fetchBytes(url) { const response = await fetch(url); if (!response.ok) throw Error('Parameter is not valid.'); return new Uint8Array(await response.arrayBuffer()); }
function download(bytes, name, type) {
  const url=URL.createObjectURL(new Blob([bytes],{type})), a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function message(text) {
  $('messageText').textContent=text; $('message').showModal();
  await new Promise(resolve => $('message').addEventListener('close',resolve,{once:true}));
}
$('messageOK').onclick=()=>$('message').close();
function presentColorDialog(title, body, buttons) {
  const dialog=$('colorDialogTemplate').content.firstElementChild.cloneNode(true);
  dialog.firstElementChild.textContent=title;
  const actions=dialog.querySelector('.dialogActions');
  actions.before(body);
  return new Promise(resolve=>{
    dialog.finish=value=>{dialog.close();dialog.remove();resolve(value);};
    dialog.oncancel=event=>{event.preventDefault();dialog.finish(false);};
    for (const {text,value} of buttons) {
      const button=document.createElement('button');
      button.type='button'; button.textContent=text; button.onclick=()=>dialog.finish(value);
      actions.append(button);
    }
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Enter' && event.target.closest('.colorGrid')) {
        event.preventDefault();
        dialog.finish(true);
      }
    });
    document.body.append(dialog);
    dialog.showModal();
    actions.firstElementChild.focus();
  });
}
function pixelColor(css) {
  const context=document.createElement('canvas').getContext('2d'); context.fillStyle=css; context.fillRect(0,0,1,1);
  return Array.from(context.getImageData(0,0,1,1).data);
}
function numeric(id) { return decimalInt(numericValue($(id))); }
function filesBesideSettings(files,path) {
  const prefix=path.slice(0,path.lastIndexOf('/')+1);
  return new Map(Array.from(files).filter(([name])=>name.startsWith(prefix)).map(([name,bytes])=>[name.slice(prefix.length),bytes]));
}

export class Form1 {
  constructor() {
    this.loading=false; this.bitmaps=[]; this.coloured=[]; this.sequence=new Selection();
    this.insertion=0; this.export=false; this.selectedIndex=-1; this.foreground=[0,0,0,255]; this.background=[255,255,255,255];
    this.lastClicked=null; this.foreground.color={name:null,value:0,knownColor:35,state:1}; this.background.color={name:null,value:0,knownColor:164,state:1};
  }
  async initialize() {
    [this.manifest,this.thumbnailColors]=await Promise.all([
      fetch('port/manifest.json').then(response=>response.json()),loadThumbnailColors(),
    ]);
    try {
      for (const name of defaults) {
        const tile=decodeBitmap(await fetchBytes('app/Tiles/'+name+'.bmp')); tile.tag=name+'.bmp'; this.bitmaps.push(tile);
      }
    } catch { await message('Unable to load default alphabet pictures.'); }
    this.generateListBox(); this.populateInsertPanel(); this.comboBox1_SelectedIndexChanged(); this.bind();
    const canvas=$('panel1');
    this.resizeObserver=new ResizeObserver(()=>{canvas.width=canvas.clientWidth; canvas.height=canvas.clientHeight;});
    this.resizeObserver.observe(canvas);
  }
  populateInsertPanel() {
    for(let i=0;i<23;i++) {
      const b=document.createElement('button'); b.dataset.insertion=i; b.setAttribute('aria-label','Tile insertion method '+(i+1)); b.setAttribute('aria-pressed',String(i===0));
      const img=document.createElement('img'); img.src='port/resources/'+i+'.bmp'; img.alt=''; b.append(img); b.onclick=()=>this.b_Click(b);
      $('panel2').append(b); if(i===0) this.lastClicked=b;
    }
  }
  b_Click(button) {
    this.lastClicked.setAttribute('aria-pressed','false'); this.insertion=Number(button.dataset.insertion); button.setAttribute('aria-pressed','true'); this.lastClicked=button;
  }
  generateListBox() {
    const list=$('listView1');
    list.replaceChildren(); this.selectedIndex=-1;
    this.focusTile(-1);
    list.scrollTop=0;
    this.bitmaps.forEach((bitmap,index)=>{
      const button=document.createElement('button'), canvas=document.createElement('canvas');
      canvas.width=canvas.height=thumbnailSize;
      canvas.getContext('2d').putImageData(new ImageData(alphabetThumbnail(bitmap,this.thumbnailColors),thumbnailSize,thumbnailSize),0,0);
      button.id='alphabetTile'+index; button.tabIndex=-1;
      button.setAttribute('role','option'); button.setAttribute('aria-selected','false'); button.setAttribute('aria-label',String(index+1));
      button.append(canvas,document.createTextNode(String(index+1)));
      button.onclick=()=>{
        list.focus({preventScroll:true}); this.focusTile(index); this.selectTile(index);
      };
      list.append(button);
    });
    this.listUsedTiles();
  }
  selectTile(index) {
    this.selectedIndex=index;
    Array.from($('listView1').children).forEach((button,i)=>button.setAttribute('aria-selected',String(index===i)));
  }
  focusTile(index, reveal=false) {
    const list=$('listView1');
    list.children[this.focusedTile]?.removeAttribute('data-caret');
    this.focusedTile=index;
    const option=list.children[index];
    if(!option) {list.removeAttribute('aria-activedescendant'); return;}
    list.setAttribute('aria-activedescendant',option.id);
    option.setAttribute('data-caret','');
    if(reveal) option.scrollIntoView({block:'nearest',inline:'nearest',container:'nearest'});
  }
  alphabetKey(event) {
    const {key}=event;
    if(key==='+') {event.preventDefault(); this.button4_Click().catch(e=>message(e.message)); return;}
    if(key==='-') {event.preventDefault(); this.button5_Click(); return;}
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown',' '].includes(key))return;
    event.preventDefault();
    const list=$('listView1'), options=Array.from(list.children), last=options.length-1, current=this.focusedTile;
    if(last<0)return;
    let next;
    if(key==='End') next=last;
    else if(key==='Home'||current<0) next=0;
    else if(key===' ') next=current;
    else {
      const top=options[0].offsetTop, nextRow=options.findIndex(option=>option.offsetTop!==top);
      const columns=nextRow<0?options.length:nextRow, column=current%columns;
      if(key==='ArrowLeft'||key==='ArrowRight') {
        const step=key==='ArrowLeft'?-1:1;
        if(column+step>=0&&column+step<columns) {
          next=current+step;
          // A short final row can have a neighbor only in the preceding row.
          if(next>last)next-=columns;
        }
      } else if(key==='ArrowUp'||key==='ArrowDown') {
        next=current+(key==='ArrowUp'?-columns:columns);
      } else {
        const rowHeight=nextRow<0?options[0].offsetHeight:options[nextRow].offsetTop-top;
        const pageRows=Math.max(1,Math.ceil(list.clientHeight/rowHeight));
        const row=Math.min(Math.floor(last/columns),Math.max(0,Math.floor(current/columns)+(key==='PageUp'?-pageRows:pageRows)));
        next=Math.min(last,row*columns+column);
      }
    }
    if(next===undefined||next<0||next>last)return;
    this.focusTile(next,true);
    this.selectTile(key===' '&&event.ctrlKey&&this.selectedIndex===next?-1:next);
  }
  drawPreview(target,j,i) {
    const bitmap=this.sequence.getNextBitmap(this.coloured,$('comboBox1').selectedIndex,numeric('numericUpDown3'),numeric('numericUpDown4'),$('comboBox2').selectedIndex,j,i);
    if(this.export) drawImage(target,bitmap,j*69,i*69,69,69);
    else {
      const x=numericValue($('numericUpDown1')),y=numericValue($('numericUpDown2'));
      drawImage(target,bitmap,decimalQuotientInt(j*target.width,x),decimalQuotientInt(i*target.height,y),1+decimalQuotientInt(target.width,x),1+decimalQuotientInt(target.height,y));
    }
  }
  async button1_Click() {
    if(this.bitmaps.length===0) { await message('No tiles to draw!'); return; }
    this.coloured=recolor(this.bitmaps,this.foreground,this.background);
    const canvas=$('panel1'), target=this.export ? this.exBit : {width:canvas.width,height:canvas.height,pixels:new Uint8Array(canvas.width*canvas.height*4)};
    for(let p=0;p<target.pixels.length;p+=4) target.pixels.set([240,240,240,255],p);
    try { inserting(numeric('numericUpDown1'),numeric('numericUpDown2'),this.insertion,(j,i)=>this.drawPreview(target,j,i)); }
    finally { if(!this.export) canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(target.pixels),target.width,target.height),0,0); }
    $('toolStripStatusLabel1').textContent=(this.export?'Exported ':'Preview scaled from ')+decimalText(decimalProduct(numericValue($('numericUpDown1')),69),decimalSeparator)+'x'+decimalText(decimalProduct(numericValue($('numericUpDown2')),69),decimalSeparator)+' px';
    this.sequence.reset();
  }
  async color_Click(id,property) {
    const color=await chooseWin32Color(presentColorDialog);
    if(color!==null) { this[property]=pixelColor(color); $(id).style.background=color; }
  }
  async button6_Click(direction) {
    const index=this.selectedIndex;
    if(index<0) return;
    if(direction<0 && index===0) { await message('Selected image is already 1st.'); return; }
    if(direction>0 && index===this.bitmaps.length-1) { await message('Selected image is already last.'); return; }
    const clone=copyTileBitmap(this.bitmaps[index]);
    this.bitmaps[index]=this.bitmaps[index+direction]; this.bitmaps[index+direction]=clone;
    this.generateListBox(); $('listView1').focus(); this.selectTile(index+direction);
  }
  async button4_Click() {
    if(!this.loading) { await message("You can only load 69x69 px monochrome bitmap files!\n(MS Paint can create those)\nThis message won't be shown anymore!"); this.loading=true; }
    const chosen=await this.fileDialog('tile'); if(!chosen) return;
    try {
      const tile=decodeBitmap(chosen.bytes ?? await fetchBytes('app/Tiles/'+chosen.name));
      if(tile.bpp!==1 || tile.width!==69 || tile.height!==69) throw Error();
      tile.tag=chosen.name; this.bitmaps.push(tile); this.generateListBox();
    } catch { await message('Error adding bitmap'); }
  }
  button5_Click() {
    if(this.selectedIndex>=0) {this.bitmaps.splice(this.selectedIndex,1); this.generateListBox();}
  }
  comboBox1_SelectedIndexChanged() {
    const mode=$('comboBox1').selectedIndex;
    if(mode===-1) {this.listUsedTiles(); return;}
    $('comboBox2').hidden=mode!==3; $('numericUpDown3').hidden=mode===2; $('numericUpDown4').hidden=mode!==3; $('label9').hidden=mode!==3;
    for(const id of ['numericUpDown3','numericUpDown4']) if($(id+'Spin')) $(id+'Spin').hidden=$(id).hidden;
    $('label8').textContent=[' + a1 = a2',' * a1 = a2','','x'][mode];
    $('panel2').setAttribute('aria-disabled',String(mode===3));
    $('insertionScrollbar').setAttribute('aria-disabled',String(mode===3));
    for(const button of $('panel2').children) button.disabled=mode===3;
    this.listUsedTiles();
  }
  listUsedTiles() {
    $('label10').hidden=$('comboBox1').selectedIndex===3;
    $('textBox1').value=this.sequence.listUsedTiles(this.bitmaps.length,$('comboBox1').selectedIndex,numeric('numericUpDown3'));
  }
  async exportAsBMPToolStripMenuItem_Click() {
    const chosen=await this.fileDialog('export'); if(!chosen) return;
    $('toolStripStatusLabel1').textContent='Exporting please wait!'; $('form1').inert=true; document.body.style.cursor='wait'; this.export=true;
    const width=69*numeric('numericUpDown1'),height=69*numeric('numericUpDown2');
    this.exBit={width,height,pixels:new Uint8Array(width*height*4)};
    await this.button1_Click(); this.export=false;
    if(chosen.type==='jpg') {
      // The unparameterized GDI+ JPEG save selects the IJG quality-90
      // quantization tables and writes the new bitmap's 96 dpi.
      let bytes;
      try { bytes=encodeJpeg({width,height,data:this.exBit.pixels},90,{dpi:96}); }
      catch { throw Error('A generic error occurred in GDI+.'); }
      download(bytes,chosen.name,'image/jpeg');
    } else download(encodeBitmap(this.exBit),chosen.name,'image/bmp');
    this.exBit=null; $('form1').inert=false; document.body.style.cursor='';
  }
  currentSettings() {
    return {x:numeric('numericUpDown1'),y:numeric('numericUpDown2'),fg:this.foreground,bg:this.background,ins:this.insertion,sel:$('comboBox1').selectedIndex,xPar:numeric('numericUpDown3'),yPar:numeric('numericUpDown4'),sign:$('comboBox2').selectedIndex};
  }
  async saveSettingsToolStripMenuItem_Click() {
    const chosen=await this.fileDialog('save'); if(!chosen) return;
    try {
      const files=new Map([[chosen.name,writeSettings(this.currentSettings(),this.bitmaps)]]);
      for(const bitmap of this.bitmaps) {
        if(bitmap.tag===null) throw Error(); // Image.FromFile in the original load handler never restores Tag.
        const bytes=bitmap.memoryBitmap?saveTilePng(bitmap):saveTileBmp(bitmap);
        files.set('Tiles/'+bitmap.tag,bytes);
      }
      const archive=zipFiles([...files]);
      const encoded=Array.from(files,([name,bytes])=>{
        let binary=''; for(let p=0;p<bytes.length;p+=32768) binary+=String.fromCharCode(...bytes.subarray(p,p+32768));
        return [name,btoa(binary)];
      });
      localStorage.setItem('Astrid/'+chosen.name,JSON.stringify(encoded));
      download(archive,chosen.name+'.zip','application/zip');
      $('toolStripStatusLabel1').textContent=chosen.name+' succesfully saved.';
    } catch { await message('Error saving setting file'); }
  }
  async decodeImage(bytes) {
    if(bytes[0]===0 && bytes[1]===0 && bytes[2]===1 && bytes[3]===0) {
      const frames=(await readWindowsIconFrames(bytes)).map(({width,height,data})=>({width,height,pixels:data}));
      const active=iconFrameForSize(frames,thumbnailSize,thumbnailSize);
      return {...active,bytes,tag:null,iconFrames:frames.length>1?frames:undefined};
    }
    if(bytes[0]===66 && bytes[1]===77) {
      const bitmap=readWindowsBmp(bytes,{rejectZeroMasks:true});
      if(bitmap) return {width:bitmap.width,height:bitmap.height,pixels:bitmap.data,bytes,tag:null};
      try {return decodeBitmap(bytes);} catch { /* Other BMP variants use the browser's image decoder below. */ }
    }
    if(bytes[0]===71 && bytes[1]===73 && bytes[2]===70) {
      // Match Image.FromFile's frame selection and keep the straight RGB
      // that the 24-bit tile clone will retain even at transparent pixels.
      const gif=readWindowsGif(bytes);
      if(gif) return {width:gif.width,height:gif.height,pixels:gif.data,bytes,tag:null};
    }
    if(bytes[0]===137 && bytes[1]===80) {
      // The original Clone(Format24bppRgb) drops alpha but retains straight
      // RGB, even for a fully transparent input pixel. A canvas decode loses
      // that RGB before recolor can clone the tile.
      const buffer=bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:bytes.slice().buffer;
      const pixels=await decodePngAlpha(buffer);
      if(pixels) {
        const info=new DataView(buffer);
        return {width:info.getUint32(16),height:info.getUint32(20),pixels,bytes,tag:null};
      }
    }
    if((bytes[0]===73 && bytes[1]===73 && bytes[2]===42 && bytes[3]===0) ||
       (bytes[0]===77 && bytes[1]===77 && bytes[2]===0 && bytes[3]===42)) {
      // Settings sidecars go through Image.FromFile, unlike the BMP-only
      // Alphabet dialog. Retain the first frame's stored straight RGB.
      const buffer=bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:bytes.slice().buffer;
      const {width,height,data}=normalizeGdiTiffRaster(await decodeTIFF(buffer,{sourceProfile:true,windowsCmyk:true}));
      return {width,height,pixels:new Uint8Array(data.buffer,data.byteOffset,data.byteLength),bytes,tag:null};
    }
    if(bytes[0]===255&&bytes[1]===216){
      // Image.FromFile does not rotate by EXIF or apply the embedded
      // profile. Keep the stored orientation and use the default Windows
      // ink conversion for CMYK and YCCK.
      return decodeJpegTile(bytes);
    }
    const input=new Blob([bytes]);
    const image=await createImageBitmap(input,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),canvas=document.createElement('canvas'); canvas.width=image.width; canvas.height=image.height;
    const context=canvas.getContext('2d'); context.drawImage(image,0,0); const pixels=new Uint8Array(context.getImageData(0,0,image.width,image.height).data); image.close();
    return {width:canvas.width,height:canvas.height,pixels,bytes,tag:null};
  }
  async loadSettingsToolStripMenuItem_Click() {
    const chosen=await this.fileDialog('load'); if(!chosen) return;
    try {
      let files=chosen.files, bytes=chosen.bytes, name=chosen.name;
      if(/\.zip$/i.test(name)) {
        const archive=unzipFiles(bytes), paths=Array.from(archive.keys());
        // A settings save can keep a user-supplied suffix such as .txt.
        // Its ZIP is named after the settings file inside.
        const settingsName=name.slice(0,-4).toUpperCase();
        const entry=paths.find(path=>path.toLowerCase().endsWith('.conf')) ??
          paths.find(path=>path.split('/').at(-1).toUpperCase()===settingsName);
        if(!entry) throw Error();
        bytes=archive.get(entry); name=entry.split('/').at(-1); files=filesBesideSettings(archive,entry);
      }
      if(chosen.url) bytes=await fetchBytes('app/'+chosen.url);
      const settings=readSettings(bytes);
      const assign=(id,value)=>{const input=$(id); if(!Number.isInteger(value)||value<+input.min||value>+input.max) throw Error(); input.astridNumeric.set(parseDecimal(String(value)));};
      assign('numericUpDown1',settings.x); assign('numericUpDown2',settings.y);
      this.foreground=pixelColor(colorCSS(settings.fg)); this.background=pixelColor(colorCSS(settings.bg));
      this.foreground.color=settings.fg; this.background.color=settings.bg;
      $('button2').style.background=colorCSS(settings.fg); $('button3').style.background=colorCSS(settings.bg);
      this.insertion=settings.ins;
      if(!Number.isInteger(settings.sel)||settings.sel< -1||settings.sel>3) throw Error();
      if($('comboBox1').selectedIndex!==settings.sel) { $('comboBox1').selectedIndex=settings.sel; this.comboBox1_SelectedIndexChanged(); }
      const oldParameter=numericValue($('numericUpDown3'));
      assign('numericUpDown3',settings.xPar);
      if(oldParameter.coefficient!==BigInt(settings.xPar)*10n**BigInt(oldParameter.scale)) this.listUsedTiles();
      assign('numericUpDown4',settings.yPar);
      if(!Number.isInteger(settings.sign)||settings.sign< -1||settings.sign>3) throw Error(); $('comboBox2').selectedIndex=settings.sign;
      this.bitmaps=[];
      if(!files && !chosen.url) {
        const saved=localStorage.getItem('Astrid/'+name);
        if(saved) files=new Map(JSON.parse(saved).map(([n,b])=>[n,Uint8Array.from(atob(b),c=>c.charCodeAt(0))]));
      }
      const foldedPaths=new Map(Array.from(files??[],([path,data])=>[path.toUpperCase(),data]));
      for(const tag of settings.bitmaps) {
        const relative='Tiles/'+(tag??''), display='\\Tiles\\'+(tag??''); let data;
        if(chosen.url) {
          const base=chosen.url.slice(0,chosen.url.lastIndexOf('/')+1), url='app/'+base+relative;
          if(this.manifest.files.includes(base+relative)) data=await fetchBytes(url);
        } else data=files?.get(relative)??foldedPaths.get(relative.toUpperCase());
        if(data) this.bitmaps.push(await this.decodeImage(data));
        else await message('File '+display+' not found!');
      }
      this.generateListBox(); this.listUsedTiles();
      this.lastClicked.setAttribute('aria-pressed','false');
      const button=$('panel2').children[this.insertion]; if(!button) throw Error(); this.b_Click(button);
      $('toolStripStatusLabel1').textContent=name+' succesfuly loaded.';
    } catch { await message('Error loading settings file.'); }
  }
  async fileDialog(mode) {
    const dialog=$('fileDialog'), save=mode==='save'||mode==='export';
    $('fileTitle').textContent=save?'Save As':'Open'; $('fileConfirm').textContent=save?'Save':'Open';
    $('openControls').hidden=save; $('saveControls').hidden=!save; $('fileChoices').hidden=save; $('directoryLabel').hidden=mode!=='load';
    $('fileChoices').replaceChildren(); $('openFile').value=''; $('openDirectory').value=''; $('saveName').value='';
    $('openFile').accept=mode==='tile'?'.bmp':'.conf,.zip';
    $('saveType').replaceChildren();
    for(const [value,text] of mode==='export'?[['bmp','Bitmap Image (*.bmp)'],['jpg','Jpeg Image (*.jpg)']]:[['conf','Settings file (*.conf)']]) {
      const option=document.createElement('option'); option.value=value; option.textContent=text; $('saveType').append(option);
    }
    let selected=null, done;
    const result=new Promise(resolve=>done=resolve);
    const finish=value=>{dialog.close(); done(value);};
    const choose=(label,data,image)=>{
      const button=document.createElement('button'); button.setAttribute('aria-selected','false');
      if(image) {const img=document.createElement('img'); img.src=image; img.alt=''; button.append(img);}
      const filename=document.createElement('span'); filename.textContent=label; button.append(filename);
      button.onclick=()=>{for(const b of $('fileChoices').children) b.setAttribute('aria-selected','false'); button.setAttribute('aria-selected','true'); selected=data;};
      button.ondblclick=()=>finish(data); $('fileChoices').append(button);
    };
    if(mode==='tile') for(const name of this.manifest.tiles) choose(name,{name},'app/Tiles/'+name);
    if(mode==='load') {
      for(const url of this.manifest.examples) choose(url,{name:url.split('/').at(-1),url});
      for(let i=0;i<localStorage.length;i++) {
        const key=localStorage.key(i); if(key.startsWith('Astrid/')) {
          const files=new Map(JSON.parse(localStorage.getItem(key)).map(([n,b])=>[n,Uint8Array.from(atob(b),c=>c.charCodeAt(0))]));
          const name=key.slice(7); choose(name,{name,bytes:files.get(name),files});
        }
      }
    }
    $('openFile').onchange=async()=>{
      const file=$('openFile').files[0];
      if(file) try {finish({name:file.name,bytes:new Uint8Array(await file.arrayBuffer())});}
      catch {await message(mode==='tile'?'Error adding bitmap':'Error loading settings file.');}
    };
    $('openDirectory').onchange=async()=>{
      const files=new Map(), configs=[];
      for(const file of $('openDirectory').files) {
        const path=file.webkitRelativePath.split('/').slice(1).join('/'); files.set(path,new Uint8Array(await file.arrayBuffer())); if(path.toLowerCase().endsWith('.conf')) configs.push(path);
      }
      $('fileChoices').replaceChildren();
      const settings=path=>({name:path.split('/').at(-1),bytes:files.get(path),files:filesBesideSettings(files,path)});
      if(configs.length===1) finish(settings(configs[0]));
      else for(const path of configs) choose(path,settings(path));
    };
    $('fileConfirm').onclick=()=>{
      if(save) {
        let name=$('saveName').value.trim(); if(!name) {$('saveName').focus(); return;}
        const type=$('saveType').value; if(!/\.[^./\\]+$/.test(name)) name+='.'+type; finish({name,type});
      } else if(selected) finish(selected);
    };
    $('fileCancel').onclick=()=>finish(null); dialog.oncancel=event=>{event.preventDefault(); finish(null);};
    dialog.showModal(); return result;
  }
  bind() {
    const event=(id,handler)=>$(id).onclick=()=>Promise.resolve().then(handler).catch(error=>message(error.message||'A generic error occurred in GDI+.'));
    $('saveName').onkeydown=event=>{
      if(event.key!=='Enter'||event.isComposing)return;
      event.preventDefault(); $('fileConfirm').click();
    };
    const tabs=['propertiesTab','alphabetTab'];
    const selectTab=index=>{
      tabs.forEach((id,i)=>{
        $(id).setAttribute('aria-selected',String(i===index)); $(id).tabIndex=i===index?0:-1;
        $($(id).getAttribute('aria-controls')).hidden=i!==index;
      });
    };
    tabs.forEach((id,index)=>{
      event(id,()=>selectTab(index));
      $(id).onkeydown=e=>{
        if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) {
          e.preventDefault(); const next=e.key==='Home'?0:e.key==='End'?1:1-index;
          selectTab(next); $(tabs[next]).focus();
        }
      };
    });
    selectTab(0);
    bindInsertionScrollbar($('panel2'),$('insertionScrollbar'));
    event('button1',()=>this.button1_Click()); event('button2',()=>this.color_Click('button2','foreground')); event('button3',()=>this.color_Click('button3','background'));
    event('button4',()=>this.button4_Click()); event('button5',()=>this.button5_Click()); event('button6',()=>this.button6_Click(-1)); event('button7',()=>this.button6_Click(1));
    $('comboBox1').onchange=()=>this.comboBox1_SelectedIndexChanged();
    for(const id of ['numericUpDown1','numericUpDown2','numericUpDown3','numericUpDown4']) {
      new NumericUpDown($(id),id==='numericUpDown3'?()=>this.listUsedTiles():null);
    }
    $('listView1').onfocus=()=>{if(this.focusedTile<0&&this.bitmaps.length)this.focusTile(0);};
    $('listView1').onkeydown=event=>this.alphabetKey(event);
    const menus={exportMenu:()=>this.exportAsBMPToolStripMenuItem_Click(),saveMenu:()=>this.saveSettingsToolStripMenuItem_Click(),loadMenu:()=>this.loadSettingsToolStripMenuItem_Click(),aboutMenu:()=>message('Application was created by Martin Váňa\nas final project for PV097 in fall 2011.'),exitMenu:()=>{$('form1').hidden=true;document.title='';}};
    for(const [id,handler] of Object.entries(menus)) event(id,()=>{for(const menu of document.querySelectorAll('.menu details'))menu.open=false; return handler();});
    for(const menu of document.querySelectorAll('.menu details')) menu.addEventListener('toggle',()=>{if(menu.open)for(const other of document.querySelectorAll('.menu details'))if(other!==menu)other.open=false;});
    document.addEventListener('pointerdown',event=>{if(!event.target.closest('.menu'))for(const menu of document.querySelectorAll('.menu details'))menu.open=false;});
  }
}
const form=new Form1(); window.astrid=form;
form.initialize().catch(error=>message(error.message));
