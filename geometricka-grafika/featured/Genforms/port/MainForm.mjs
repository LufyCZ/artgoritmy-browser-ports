import {MethodLinear} from './MethodLinear.mjs';
import {MethodQuadratic} from './MethodQuadratic.mjs';
import {MethodFibo} from './MethodFibo.mjs';
import {Order} from './Order.mjs';
import {QuadTree} from './QuadTree.mjs';
import {FillLine,point,addToFillOrder} from './FillLine.mjs';
import {Raster} from './Raster.mjs';
import {encodeMemoryBmpPNG} from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import {Alphabet} from './Alphabet.mjs';
import {ProjectFile} from './ProjectFile.mjs';
import {FormAlphabet} from './FormAlphabet.mjs';
import {bindWinFormsCombo} from '../../../../_runtime/winforms-combo.mjs';
import {bindUpDown} from '../../../../_runtime/winforms-updown.mjs';
import {bindPreviewScrollbars} from './PreviewScrollbars.mjs';
const $=id=>document.getElementById(id);
const nullReference=()=>new Error('Object reference not set to an instance of an object.');
export async function message(text,title='',buttons=['OK'],{escape=buttons.at(-1)}={}) {
  const dialog=$('message');
  $('messageTitle').textContent=title; $('messageText').textContent=text;
  $('messageButtons').replaceChildren();
  for(const label of buttons) {const button=document.createElement('button'); button.value=label; button.textContent=label; $('messageButtons').append(button);}
  dialog.returnValue='';
  dialog.oncancel=event=>{
    event.preventDefault();
    if(escape!==null)dialog.close(escape);
  };
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true}));
}
// WinForms UI events report unhandled exceptions in an error dialog.
export const guard=fn=>async(...args)=>{try {await fn(...args);} catch(e) {await message(e.message,'Chyba');}};
function download(blob,name) {
  const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export class MainForm {
  constructor(store) {
    this.store=store; this.q=null; this.g=null; this.cX=0; this.cY=0; this.size=0; this.fillOrder=[];
    this.methods=[new MethodLinear(),new MethodQuadratic(),new MethodFibo()]; this.orders=Order.all(); this.alphabets=[];
    this.overlay=JSON.parse(localStorage.getItem('Genforms.alphabets') ?? '{}');
    this.formAlphabet=new FormAlphabet(store,message,guard);
    this.rendering=Promise.resolve(); this.working=0;
  }
  get mode() {return Number(document.querySelector('[name=previewMode]:checked').value);}
  get selectedMethod() {return $('listBoxChooseMethod').selectedIndex;}
  get selectedAlphabet() {return $('listBoxAlphabets').selectedIndex;}
  async Form1_Load(manifest) {
    this.sizePicker=bindWinFormsCombo($('sizeofsquare'),$('sizeArrow'),$('square-sizes'),
      ['32','64','128','256','512','1024','2048'],{
        initial:2,autocomplete:true,onSelect:index=>{$('maxDepthPreview').textContent=5+index;},
      });
    this.orderPicker=bindWinFormsCombo($('treePass1'),$('orderArrow'),$('tree-orders'),
      this.orders.map(o=>o.toString()),{onSelect:guard(()=>this.mode===3?this.drawResult():null)});
    $('listBoxChooseMethod').replaceChildren(...this.methods.map(m=>new Option(m.toString()))); $('listBoxChooseMethod').selectedIndex=-1;
    const paths=manifest.files.filter(f=>/^Alphabets\/[^/]+\.xml$/i.test(f));
    for(const path of Object.keys(this.overlay)) if(!paths.includes(path)) paths.push(path);
    // The Windows runner enumerates these filenames in case-insensitive
    // filesystem order on startup. A new item still appends during the session.
    paths.sort((a,b)=>{const u=a.toUpperCase(),v=b.toUpperCase();return u<v?-1:u>v?1:0;});
    for(const path of paths) {
      if(this.overlay[path]===null) continue;
      const xml=this.overlay[path] ?? await (await fetch('app/'+path)).text();
      const a=Alphabet.Load(xml,this.store); if(!a) throw nullReference();
      a.FilePath=path; this.alphabets.push(a);
    }
    this.refreshAlphabets(); this.bind();
  }
  refreshAlphabets(selected=-1) {
    $('listBoxAlphabets').replaceChildren(...this.alphabets.map(a=>new Option(a.Name))); $('listBoxAlphabets').selectedIndex=selected;
    $('buttonEditAlphabet').disabled=$('buttonDeleteAlphabet').disabled=selected<0;
  }
  persistAlphabet(path,a) {
    if(path===null) throw new Error('Value cannot be null.\nParameter name: path');
    if(/[<>:"|?*]/.test(path)) throw new Error('Illegal characters in path.');
    this.overlay[path]=a?.Save() ?? null;
    localStorage.setItem('Genforms.alphabets',JSON.stringify(this.overlay));
  }
  bind() {
    $('buttonGenerate').onclick=guard(()=>this.buttonGenerate_Click());
    this.gridEdits=['countX','countY'].map(id=>bindUpDown($(id).parentElement,1,100,1));
    for(const radio of document.querySelectorAll('[name=previewMode]')) radio.onchange=guard(()=>this.previewMode_CheckedChanged());
    const preview=$('previewBox'), panel=$('panel1'), pressed=new Set();
    bindPreviewScrollbars(panel,preview);
    panel.addEventListener('wheel',event=>{
      if(event.deltaX || !event.deltaY || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey)return;
      if(panel.scrollHeight>panel.clientHeight || panel.scrollWidth<=panel.clientWidth)return;
      // WinForms uses the horizontal scrollbar when it has no vertical one.
      event.preventDefault();
      const unit=event.deltaMode===1?40:event.deltaMode===2?panel.clientWidth:1;
      panel.scrollLeft+=event.deltaY*unit;
    },{passive:false});
    preview.oncontextmenu=e=>e.preventDefault();
    preview.addEventListener('mousedown',e=>{
      if(e.button===0||e.button===2)pressed.add(e.button);
    });
    // WinForms dispatches MouseClick only when the preview owned the
    // press and the release still hits it. Clearing on a window release
    // also covers a drag that ends outside the canvas.
    window.addEventListener('mouseup',guard(e=>{
      if(pressed.delete(e.button)&&e.target===preview)return this.previewBox_MouseClick(e);
    }));
    window.addEventListener('blur',()=>pressed.clear());
    $('listBoxAlphabets').onchange=guard(async()=>{this.refreshAlphabetButtons();if(this.mode===3) await this.drawResult();});
    $('listBoxChooseMethod').onchange=guard(()=>this.listBoxChooseMethod_SelectedIndexChanged());
    this.methodEdits=['methodNumOne','methodNumTwo'].map((id,n)=>bindUpDown($(id).parentElement,0,100,n,{onValue:guard(async decimal=>{
      const value=BigInt(Math.trunc(decimal)), m=this.methods[this.selectedMethod]; if(!m) return;
      m[this.selectedMethod===2 ? (n?'Second':'First') : (n?'Step':'Number')]=value;
      if(this.mode===3) await this.drawResult();
    })}));
    $('buttonNewAlphabet').onclick=guard(async()=>{
      const a=await this.formAlphabet.show(); if(!a) return;
      this.alphabets.push(a); this.refreshAlphabets(this.selectedAlphabet);
      this.persistAlphabet('Alphabets/'+a.Name+'.xml',a);
    });
    $('buttonEditAlphabet').onclick=guard(async()=>{
      const index=this.selectedAlphabet, old=this.alphabets[index], a=await this.formAlphabet.show(old ?? null); if(!a) return;
      if(index<0) throw new Error('InvalidArgument=Value of \'-1\' is not valid for \'index\'.');
      this.alphabets[index]=a; this.refreshAlphabets(index);
      // Replacing the selected WinForms item raises SelectedIndexChanged.
      if(this.mode===3) await this.drawResult();
      this.persistAlphabet(old.FilePath,a);
    });
    $('buttonDeleteAlphabet').onclick=guard(async()=>{
      const i=this.selectedAlphabet; if(i<0) return;
      if(await message('Opravdu chcete odstranit tuto abecedu?','Odstranit?',['OK','Zrušit'])!=='OK') return;
      this.persistAlphabet(this.alphabets[i].FilePath,null); this.alphabets.splice(i,1); this.refreshAlphabets();
      if(this.mode===3) await this.drawResult();
    });
    for(const button of document.querySelectorAll('[data-action]')) button.onclick=guard(async()=>{
      document.querySelectorAll('nav details').forEach(d=>d.open=false); await this.action(button.dataset.action);
    });
    document.addEventListener('pointerdown',event=>{
      for(const menu of document.querySelectorAll('nav details[open]')) {
        if(!menu.contains(event.target)) menu.open=false;
      }
    },true);
    document.addEventListener('keydown',guard(async e=>{
      if(!e.ctrlKey || document.querySelector('dialog[open]')) return;
      const action={n:'new',o:'open',s:'save',e:'export',p:'print',q:'exit'}[e.key.toLowerCase()];
      if(action) {e.preventDefault(); await this.action(action);}
    }));
    $('browseProject').onclick=()=>{$('projectFile').value='';$('projectFile').click();};
    $('projectFile').onchange=guard(async()=>{
      const file=$('projectFile').files[0]; if(!file) return;
      $('fileDialog').close(); this.fileResolve(null); await this.openProject(await file.arrayBuffer());
    });
    $('fileOK').onclick=()=>{
      if(this.fileMode==='open') {const path=$('bundledProject').value;if(path) this.finishFile({path});}
      else {
        const draft=$('saveName').value.trimEnd();
        if(!draft)return;
        const type=$('saveType').value;
        const extension=type==='jpg'?'jpeg':type;
        // The single project filter requires .xml. The image chooser
        // preserves an explicit suffix even if a different filter is picked.
        const hasExtension=this.fileMode==='save'?/\.xml$/i.test(draft):/\.[^/]+$/.test(draft);
        this.finishFile({name:hasExtension?draft:`${draft}.${extension}`});
      }
    };
    $('saveName').addEventListener('keydown',event=>{
      if(event.key!=='Enter' || event.isComposing)return;
      event.preventDefault();
      $('fileOK').click();
    });
    $('fileCancel').onclick=()=>this.finishFile(null);
    $('fileDialog').addEventListener('cancel',()=>this.fileResolve(null));
  }
  refreshAlphabetButtons() {$('buttonEditAlphabet').disabled=$('buttonDeleteAlphabet').disabled=this.selectedAlphabet<0;}
  createGraphics() {
    this.g=new Raster(Math.imul(this.cX,this.size),Math.imul(this.cY,this.size)); this.g.clear();
  }
  present(resize=false) {
    const canvas=$('previewBox');
    if(!this.g) {canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);return;}
    if(resize) {canvas.width=this.g.width;canvas.height=this.g.height;}
    const ctx=canvas.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray(this.g.data),this.g.width,this.g.height),0,0);
  }
  async buttonGenerate_Click() {
    if(this.q && await message('Vytvoření nové mřížky zruší stávající, opravdu zrušit?','Opravdu vygenerovat?',['OK','Zrušit'])!=='OK') return;
    this.sizePicker.validate();
    const index=this.sizePicker.index;
    this.size=2**(5+index);this.cX=this.gridEdits[0].integer();this.cY=this.gridEdits[1].integer();
    this.createGraphics();this.q=[];
    for(let i=0;i<this.cX;i++) for(let j=0;j<this.cY;j++) {
      const tree=new QuadTree({X:i*this.size,Y:j*this.size,Width:this.size,Height:this.size});
      this.q.push(tree); tree.drawPreview(this.g);
    }
    this.fillOrder.length=0;this.present(true);
  }
  drawQuadTreePreview(recursive=true) {if(this.q) for(const tree of this.q) tree.drawPreview(this.g,recursive);}
  async previewBox_MouseClick(e) {
    // WinForms dispatches MouseDoubleClick, not this MouseClick handler,
    // for the second release of a double-click pair.
    if(!this.q || ![0,2].includes(e.button) || this.working || e.detail > 0 && e.detail % 2 === 0) return;
    const rect=$('previewBox').getBoundingClientRect(), p=point(Math.trunc(e.clientX-rect.left),Math.trunc(e.clientY-rect.top));
    if(this.mode===1) {
      for(const tree of this.q) if(e.button===0?tree.split(p):tree.remove(p)) {tree.drawPreview(this.g);this.present();return;}
    }
    if(this.mode!==2) return;
    if(e.button===2 && this.fillOrder.length) this.fillOrder.pop();
    else if(e.button===0) addToFillOrder(this.fillOrder,point(Math.trunc(p.X/this.size),Math.trunc(p.Y/this.size)));
    this.drawFillOrder();
  }
  drawFillOrder() {
    this.drawQuadTreePreview();
    if(this.fillOrder.length===1 && this.fillOrder[0].IsEmpty) return;
    for(const line of this.fillOrder) if(!line.Real) line.draw(this.g,this.size);
    for(const line of this.fillOrder) if(line.Real) line.draw(this.g,this.size);
    this.present();
  }
  async previewMode_CheckedChanged() {
    $('progressBarResult').hidden=true;
    if(this.mode===1) {this.drawQuadTreePreview();this.present();}
    if(this.mode===2) {this.drawFillOrder();this.present();}
    if(this.mode===3) await this.drawResult();
  }
  drawResult() {
    const task=this.rendering.catch(()=>{}).then(()=>this.drawResultNow()); this.rendering=task; return task;
  }
  async drawResultNow() {
    if(!this.q) return;
    this.working++;
    try {
      this.g.clear();
      if(!this.alphabets.length) {this.present();return;}
      // WinForms default selection synchronously fires a nested result draw.
      // Both draws paint the same bitmap, so partially transparent tiles can
      // composite more than once on the first visit to Result.
      if(this.selectedAlphabet<0) {
        $('listBoxAlphabets').selectedIndex=0;
        await this.drawResultNow();
        this.refreshAlphabetButtons();
      }
      const a=this.alphabets[this.selectedAlphabet];
      let m;
      if(this.selectedMethod<0) {
        $('listBoxChooseMethod').selectedIndex=0;
        await this.drawResultNow();
        this.updateMethodFields();
        m=new MethodLinear();
      } else m=new [MethodLinear,MethodQuadratic,MethodFibo][this.selectedMethod](this.methods[this.selectedMethod]);
      const order=this.orders[this.orderPicker.index];
      const progress=$('progressBarResult');
      const draw=async tree=>{
        if(!tree) throw new Error('Index was outside the bounds of the array.');
        if(!order) throw nullReference();
        await tree.draw(this.g,order.Ord,m,a,{step:()=>{progress.value=Math.min(progress.max,progress.value+10);}});
      };
      if(!this.fillOrder.length) {
        if(this.cX===1 && this.cY===1) {progress.hidden=false;progress.value=0;progress.max=this.q[0].Count;await draw(this.q[0]);progress.hidden=true;}
        this.present();return;
      }
      if(this.fillOrder.length===1 && this.fillOrder[0].End.X===0 && this.fillOrder[0].End.Y===0) {this.present();return;}
      progress.hidden=false;progress.value=0;progress.max=this.q.reduce((n,q)=>n+q.Count,0);
      for(let j=0;j<this.fillOrder.length;j++) {
        const line=this.fillOrder[j];
        if(line.Real) {
          const points=await this.getPoints(line), limit=points.length-(this.fillOrder[j+1]?.Real?1:0);
          for(let k=0;k<limit;k++) await draw(this.q[points[k].X*this.cY+points[k].Y]);
        } else if(j+1>=this.fillOrder.length) await draw(this.q[line.End.X*this.cY+line.End.Y]);
      }
      this.present();progress.hidden=true;
    } finally {this.working--;this.present();}
  }
  getPoints(line) {
    const x=Math.abs(line.End.X-line.Start.X),y=Math.abs(line.End.Y-line.Start.Y);
    if(x===0 || y===0 || x===y) return line.getPoints();
    // The original never terminates for this malformed/incomplete diagonal; isolate its loop from browser chrome.
    const worker=new Worker(new URL('./PathWorker.mjs',import.meta.url),{type:'module'});
    return new Promise((resolve,reject)=>{
      worker.onmessage=e=>{worker.terminate();resolve(e.data);};
      worker.onerror=e=>{e.preventDefault();worker.terminate();reject(new Error('Out of memory.'));};
      worker.postMessage(line);
    });
  }
  async listBoxChooseMethod_SelectedIndexChanged() {if(this.mode===3) await this.drawResult();this.updateMethodFields();}
  updateMethodFields() {
    const i=this.selectedMethod,m=this.methods[i];$('methodFields').hidden=!m;if(!m)return;
    $('labelOne').textContent=i===2?'První:':'Počátek:';$('labelTwo').textContent=i===2?'Druhý:':'Krok:';
    const values=i===2?[m.First,m.Second]:[m.Number,m.Step];
    for(let n=0;n<2;n++) {
      if(values[n]<0n || values[n]>100n) throw new Error("Value of '"+values[n]+"' is not valid for 'Value'. 'Value' should be between 'Minimum' and 'Maximum'.\nParameter name: Value");
      this.methodEdits[n].set(Number(values[n]));
    }
  }
  async newProject() {
    if(this.q && await message('Chcete uložit stávající projekt před vytvořením nového?','Uložit stávající?',['Ano','Ne'],{escape:null})==='Ano') await this.saveProject();
    this.q=null;this.g=null;this.fillOrder=[];this.sizePicker.select(2);
    this.cX=this.cY=this.size=0;this.gridEdits.forEach(edit=>edit.set(1));$('previewMode1').checked=true;this.present();
  }
  async openProject(source) {
    const p=ProjectFile.Load(source); if(!p) throw nullReference();
    this.cX=p.CX;
    if(p.CX<1 || p.CX>100) throw new Error("Value of '"+p.CX+"' is not valid for 'Value'. 'Value' should be between 'Minimum' and 'Maximum'.\nParameter name: Value");
    this.gridEdits[0].set(p.CX); this.cY=p.CY;
    if(p.CY<1 || p.CY>100) throw new Error("Value of '"+p.CY+"' is not valid for 'Value'. 'Value' should be between 'Minimum' and 'Maximum'.\nParameter name: Value");
    this.gridEdits[1].set(p.CY);this.fillOrder=p.FillOrder;
    if(p.Q) {this.q=p.Q;for(const q of this.q) {if(!q)throw nullReference();q.updateParent();}}
    this.size=p.Size;
    if(p.MethodSettings.length<6) throw new Error('Index was outside the bounds of the array.');
    [this.methods[0].Number,this.methods[0].Step,this.methods[1].Number,this.methods[1].Step,this.methods[2].First,this.methods[2].Second]=p.MethodSettings;
    this.methods[0].Step=BigInt.asUintN(32,this.methods[0].Step);this.methods[1].Step=BigInt.asUintN(32,this.methods[1].Step);
    const changed=this.selectedMethod!==p.SelectedMethod;
    if(p.SelectedMethod < -1 || p.SelectedMethod>2) throw new Error('Invalid SelectedIndex.');
    $('listBoxChooseMethod').selectedIndex=p.SelectedMethod;
    if(changed) await this.listBoxChooseMethod_SelectedIndexChanged();
    this.createGraphics();this.present(true);$('previewMode2').checked=true;this.drawFillOrder();this.present();
  }
  fileDialog(mode) {
    this.fileMode=mode;$('openFields').hidden=mode!=='open';$('saveFields').hidden=mode==='open';
    // hidden must win over the dialog's grid display rule.
    $('openFields').style.display=mode==='open'?'grid':'none';$('saveFields').style.display=mode==='open'?'none':'grid';
    $('fileDialogTitle').textContent=mode==='open'?'Otevřít projekt...':mode==='save'?'Uložit projekt...':'Export stávající zobrazení...';
    $('saveName').value='';
    $('saveType').replaceChildren(...(mode==='export'?[['Bitmap','bmp'],['JPEG','jpg'],['PNG','png']]:[['Soubor projektu','xml']]).map(([name,value])=>new Option(name,value)));
    $('bundledProject').replaceChildren(...this.manifest.files.filter(f=>f.startsWith('img/') && f.endsWith('.xml')).map(f=>new Option(f,f)));
    $('bundledProject').selectedIndex=-1;$('fileDialog').showModal();return new Promise(resolve=>this.fileResolve=resolve);
  }
  finishFile(result) {$('fileDialog').close();this.fileResolve(result);}
  async saveProject() {
    const file=await this.fileDialog('save');if(!file)return;
    const p=new ProjectFile();p.CX=this.cX;p.CY=this.cY;p.FillOrder=this.fillOrder;p.Q=this.q;p.Size=this.size;
    p.MethodSettings=[this.methods[0].Number,this.methods[0].Step,this.methods[1].Number,this.methods[1].Step,this.methods[2].First,this.methods[2].Second];p.SelectedMethod=this.selectedMethod;
    download(new Blob([p.Save()],{type:'application/xml'}),file.name);
  }
  async action(action) {
    if(action==='new') return this.newProject();
    if(action==='open') {const file=await this.fileDialog('open');if(file) await this.openProject(await (await fetch('app/'+file.path)).arrayBuffer());}
    if(action==='save') return this.saveProject();
    if(action==='export') {
      const file=await this.fileDialog('export');if(!file)return;if(!this.g)throw nullReference();
      // Image.Save(path) on this MemoryBmp chooses PNG regardless of the dialog filter.
      let blob;
      try { blob=encodeMemoryBmpPNG(this.g,{reduceWindow:true}); }
      catch { throw new Error('A generic error occurred in GDI+.'); }
      download(blob,file.name);
    }
    if(action==='print' && this.g) window.print();
    if(action==='about') await message('Autor: Jiří Ondruška\nKontakt: ondruska.jiri@volny.cz\nVerze: 1.0 (14.5.2011)\n\nProgram vytvořen jako projekt do předmětu Výtvarná informatika (FIT VUTBR).','O programu');
    // Konec has no Click handler; the manual lookup is for an absent root manual.pdf.
  }
}
