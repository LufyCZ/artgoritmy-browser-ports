import {el,button,dialog,message,download} from './widgets.mjs';
import {GraphicsView} from './graphicsview.mjs';
import {RenderWidget} from './renderwidget.mjs';
import {ObjectInspector} from './objectinspector.mjs';
import {DockLayout} from './docking.mjs';
import {bindDockMenu} from './dockmenu.mjs';
import {MenuNavigation} from './menunavigation.mjs';
import {SceneConfigDialog} from './sceneconfigdialog.mjs';
import {showPrintPreview} from './printpreview.mjs';
import {renderScene} from '../qt/raster.mjs';
import {wheelAngle} from '../qt/wheel.mjs';
import {encodeImage,formats,exportFilterSuffixes,resolveWindowsExportName} from '../qt/imagewriter.mjs';
import {resolveWindowsSaveFilename} from '../../../../../_runtime/windows-save-filename.mjs';
const clipboardKey='Pollock2/clipboard';
export class MainWindow {
  constructor(c,metadata,manifest,tr=s=>s){
    this.c=c;this.metadata=metadata;this.manifest=manifest;this.tr=(s,ctx='MainWindow',...args)=>{let text=tr(s,ctx);args.forEach((a,i)=>text=text.replaceAll('%'+(i+1),a));return text;};this.pendingLang=localStorage.getItem('Pollock2/lang')||'';this.actions=new Map();this.view=new GraphicsView(c);this.view.onError=e=>this.error(e);this.renderWidget=new RenderWidget(c,this.tr,e=>this.error(e));this.inspector=new ObjectInspector(c,this.tr);this.sceneDialog=new SceneConfigDialog(c,this.tr,e=>this.error(e));this.statusBar=el('footer',{class:'status-bar'});this.titleBar=el('div',{class:'window-title'});this.menuBar=el('nav',{class:'menu-bar','aria-label':'Menu'});this.toolbar=el('div',{class:'toolbar'});this.root=el('main',{class:'mainwindow'},this.titleBar,this.menuBar,this.toolbar,el('div',{class:'workspace'},this.inspector.element,this.view.element),this.renderWidget.element,this.statusBar);document.body.replaceChildren(this.root);this.buildMenus();this.buildToolbar();this.docks=new DockLayout(this.root,this.root.querySelector('.workspace'),this.toolbar,{layers:this.inspector.element,render:this.renderWidget.element},this.tr);
    bindDockMenu(this.root,{createToggle:(...args)=>this.createPanelToggle(...args),closeMainMenu:()=>this.closeMenus(),
      activeTab:()=>this.docks.activeTab(),focusTarget:this.view.element,label:this.tr('Window')});
    for(const signal of ['action','changed','curvesAdded','curveAboutToRemove','curvesAboutToRemove','activeLayerChanged','layerAdded','layerAboutToRemove','layerNameChanged','layerZLevelChanged'])c.on(signal,()=>this.update());c.d.undoStack.on('changed',()=>{this.update();this.updateUndoView();});c.d.scene.on('selectionChanged',()=>this.update());this.setupKeys();this.openSettings();c.create();this.update();this.view.schedule();window.addEventListener('pagehide',()=>this.saveSettings());window.addEventListener('beforeunload',e=>{this.saveSettings();if(c.isModified()){e.preventDefault();e.returnValue='';}});
  }
  async error(e){await message('Pollock image generator',String(e.message||e));}
  actionButton(name,toolbar=false){const a=this.metadata.actions[name];if(!a)return null;const b=button(this.tr(a.text),()=>{if(!this.actionDisabled(b))this.invoke(name);});b.classList.toggle('menu-command',!toolbar);b.dataset.action=name;b.title=this.tr(a.text)+(a.shortcut?` (${a.shortcut})`:'');if(toolbar){
    // Clicking a zoom tool should leave arrow-key nudging on the canvas.
    // The toolbar button remains focusable by keyboard.
    if(name.startsWith('actionZoom'))b.addEventListener('mousedown',event=>{
      if(event.button===0&&document.activeElement===this.view.element)event.preventDefault();
    });
    b.setAttribute('aria-label',this.tr(a.text));b.textContent='';if(a.icon&&a.icon!=='close.png')b.append(el('img',{src:'app/src/images/'+a.icon,alt:''}));}else {if(a.checkable)b.prepend(el('span',{class:'checkmark','aria-hidden':'true',text:a.checked?'✓':''}));b.append(el('span',{class:'shortcut',text:a.shortcut||''}));}if(!this.actions.has(name))this.actions.set(name,[]);this.actions.get(name).push(b);return b;}
  buildMenus(){
    const byName=new Map(this.metadata.menus.map(m=>[m.name,m]));
    const menu=m=>{
      const details=el('details',{class:'menu'},el('summary',{text:this.tr(m.title)})),list=el('div',{class:'menu-items'});
      const sync=[];
      for(const entry of m.entries){
        if(entry==='-')list.append(el('hr'));
        else if(entry==='menuLangs')list.append(menu(byName.get('menuLangs')));
        else if(this.metadata.actions[entry])list.append(this.actionButton(entry));
        else{
          const toggle=this.createPanelToggle(entry,()=>this.closeMenus());
          if(!toggle)continue;
          list.append(toggle.row);sync.push(toggle.refresh);
        }
      }
      if(sync.length)details.addEventListener('toggle',()=>{if(details.open)for(const refresh of sync)refresh();});
      details.append(list);return details;
    };
    for(const name of ['menuFile','menuEdit','menuZoom','menuRender','menuScene','menuMode','menuWindow','menuHelp'])this.menuBar.append(menu(byName.get(name)));
    this.menuNavigation=new MenuNavigation(this.menuBar,this.view.element);
  }
  toggleTarget(name){return {objectInspectorDock:['Layers',this.inspector.element],renderWidgetDock:['Rendering',this.renderWidget.element],mainToolBar:['ToolBar',this.toolbar]}[name]||[];}
  createPanelToggle(name,close,context=false){
    const [label,target]=this.toggleTarget(name);
    if(!target)return null;
    const mark=el('span',{class:'checkmark','aria-hidden':'true'});
    const row=button(this.tr(label),()=>{target.hidden=!target.hidden;refresh();close();});
    if(context)row.setAttribute('role','menuitemcheckbox');
    const refresh=()=>{
      row.setAttribute(context?'aria-checked':'aria-pressed',String(!target.hidden));
      mark.textContent=target.hidden?'':'✓';
    };
    row.prepend(mark);
    return {row,refresh};
  }
  closeMenus(){this.menuNavigation.close();}
  actionDisabled(button){return button?.disabled||button?.getAttribute('aria-disabled')==='true';}
  buildToolbar(){for(const name of ['actionOpen','actionSave','-','actionUndo','actionRedo','-','actionCut','actionCopy','actionPaste','actionDelete','-','actionRender','actionCurveColor','-','actionZoomIn','actionZoomOut','actionZoomBestFit','-','actionPanningMode','actionSelectionMode'])this.toolbar.append(name==='-'?el('span',{class:'separator'}):this.actionButton(name,true));}
  async invoke(name){this.closeMenus();try{await this[name]?.();}catch(e){this.error(e);}this.update();}
  update(){const c=this.c,selection=c.d.scene.selectedItems().length>0,stack=c.d.undoStack;for(const [name,buttons]of this.actions){for(const b of buttons){const disabled=name==='actionUndo'?!stack.canUndo():name==='actionRedo'?!stack.canRedo():name==='actionSave'?!c.isModified():['actionCut','actionCopy','actionDelete'].includes(name)?!selection:false;if(b.classList.contains('menu-command'))b.setAttribute('aria-disabled',String(disabled));else b.disabled=disabled;if(['actionPanningMode','actionSelectionMode'].includes(name)){const checked=this.view.mode===(name==='actionSelectionMode'?1:0);b.classList.toggle('checked',checked);const mark=b.querySelector('.checkmark');if(mark)mark.textContent=checked?'✓':'';}if(name==='actionStatusBar'||name==='actionFullScreen'){const checked=name==='actionStatusBar'?!this.statusBar.hidden:!!document.fullscreenElement;const mark=b.querySelector('.checkmark');if(mark)mark.textContent=checked?'✓':'';if(name==='actionStatusBar')b.setAttribute('aria-pressed',String(checked));}if(name==='actionUndo'||name==='actionRedo'){const prefix=name==='actionUndo'?'Undo':'Redo',text=name==='actionUndo'?stack.undoText():stack.redoText(),label=text?this.tr(prefix+' (%1)','MainWindow',text):this.tr(prefix);b.title=label;if(!b.querySelector('img')){b.textContent=label;b.append(el('span',{class:'shortcut',text:this.metadata.actions[name].shortcut}));}}}}
    const title=this.tr('%1 [*] - Pollock image generator','MainWindow',c.filename()).replace('[*]',c.isModified()?'*':'');document.title=title;this.titleBar.textContent=title;this.view.schedule();}
  async handleUnsavedChanges(){
    if(!this.c.isModified())return true;
    const save=this.tr('Save'),cancel=this.tr('Cancel'),discard=this.tr('Discard');
    const prompt=dialog(this.tr('Unsaved Changes'),
      el('div',{html:this.tr('<h3>The picture has been modified.</h3>Do you want to save your changes?')}),
      [save,cancel,discard]);
    prompt.footer.firstElementChild.focus();
    const result=await prompt.promise;
    if(result===save){
      if(this.c.isNew())await this.actionSaveAs();
      else await this.saveFile(this.c.filename(),{fromUnsavedPrompt:true});
      return true;
    }
    return result===discard;
  }
  async actionNew(){if(await this.handleUnsavedChanges())this.c.create();}
  async actionOpen(){if(!await this.handleUnsavedChanges())return;await this.openFileDialog();}
  async openFileDialog(){
    const input=el('input',{type:'file',accept:'.pim','aria-label':this.tr('Open')});
    this.fileInput=input;
    const list=el('div',{class:'file-list'}),name=el('input',{value:'','aria-label':'File name:'});
    let selected=null,resolved;
    const open=this.tr('Open'),cancel=this.tr('Cancel');
    for(const bundled of this.manifest.projects){
      const filename=bundled.split('/').at(-1);
      const select=()=>{selected={bundled};name.value=filename;};
      const b=button(filename,select);
      b.ondblclick=()=>{select();d.finish(open);};
      list.append(b);
    }
    let saved={};
    try{saved=JSON.parse(localStorage.getItem('Pollock2/files')||'{}');}catch{}
    for(const stored of Object.keys(saved))list.append(button(stored,()=>{selected={stored};name.value=stored;}));
    const filenameFor=entry=>entry?.file?.name??entry?.stored??entry?.bundled?.split('/').at(-1);
    const canFinish=choice=>{
      if(choice!==open)return true;
      if(filenameFor(selected)===name.value){resolved=selected;return true;}
      const filename=name.value.toLowerCase(),stored=Object.keys(saved).find(key=>key.toLowerCase()===filename),
        bundled=this.manifest.projects.find(p=>p.split('/').at(-1).toLowerCase()===filename);
      resolved=stored?{stored}:bundled?{bundled}:null;
      if(resolved)return true;
      if(!name.value){name.focus();return false;}
      const warning=dialog(open,el('div',{},
        el('div',{text:name.value}),
        el('div',{text:this.tr('File not found.')}),
        el('div',{text:this.tr('Check the file name and try again.')})
      ),[this.tr('OK')]);
      warning.footer.firstElementChild.focus();
      warning.promise.then(()=>{name.focus();name.select();});
      return false;
    };
    const d=dialog(open,el('div',{class:'file-dialog'},list,input,el('label',{},'File name:',name),
      el('div',{text:this.tr('Pollock Image (*.pim)')})),[open,cancel],true,canFinish);
    input.onchange=()=>{selected={file:input.files[0]};name.value=input.files[0]?.name||'';};
    name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();d.finish(open);}};
    if(await d.promise!==open)return;

    let bytes,filename;
    try{
      if(resolved.bundled){
        const response=await fetch('app/'+resolved.bundled);
        if(!response.ok)throw Error('File open failed');
        bytes=new Uint8Array(await response.arrayBuffer());filename=resolved.bundled.split('/').at(-1);
      }else if(resolved.stored){
        bytes=Uint8Array.from(atob(saved[resolved.stored]),s=>s.charCodeAt(0));filename=resolved.stored;
      }else{
        bytes=new Uint8Array(await resolved.file.arrayBuffer());filename=resolved.file.name;
      }
      if(!this.c.load(bytes,filename))throw Error('Invalid Pollock Image');
      this.status(this.tr('File %1 successfully opened','MainWindow',filename));
    }catch{await this.openError(filename||name.value);}
  }
  async openError(filename=this.c.filename()){await message(this.tr('Open File Error'),this.tr('Cannot open file <i>%1</i>.<br>File is not valid Pollock Image file or has been corrupted.'));this.status(this.tr('Open file %1 failed','MainWindow',filename));}
  async actionSave(){if(this.c.isNew())return this.actionSaveAs();return this.saveFile(this.c.filename());}
  async actionSaveAs(){
    let draft='';
    for(;;){
      draft=await this.filenameDialog(this.tr('Export'),this.tr('Pollock Image (*.pim)'),draft);
      const picker=resolveWindowsSaveFilename(draft,'.pim',['.pim']);
      if(!picker)return false;
      // The Windows chooser checks the selected name before Pollock appends
      // its lowercase project suffix.
      const filename=picker.endsWith('.pim')?picker:picker+'.pim';
      let existing,output=filename;
      try{
        const files=JSON.parse(localStorage.getItem('Pollock2/files')||'{}');
        const names=Object.keys(files);
        const find=name=>names.find(key=>key.toLowerCase()===name.toLowerCase());
        existing=find(picker);
        output=find(filename)??filename;
      }catch{}
      if(!existing)return this.saveFile(output);
      const yes=this.tr('Yes'),no=this.tr('No');
      const confirmation=dialog(this.tr('Confirm Save As'),el('div',{},
        el('div',{text:this.tr('%1 already exists.','MainWindow',existing)}),
        el('div',{text:this.tr('Do you want to replace it?')})
      ),[yes,no]);
      confirmation.footer.lastElementChild.focus();
      if(await confirmation.promise===yes)return this.saveFile(output);
    }
  }
  async filenameDialog(title,filter,initial=''){const input=el('input',{value:initial,'aria-label':'File name:'}),save=this.tr('Save');const d=dialog(title,el('div',{class:'file-dialog'},el('label',{},'File name:',input),el('div',{text:filter})),[save,this.tr('Cancel')]);input.focus();if(initial)input.select();input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();d.finish(save);}};return await d.promise===save?input.value:'';}
  async saveFile(filename,{fromUnsavedPrompt=false}={}){
    const previous={filename:this.c.d.filename,isNew:this.c.d.isNew,saveIndex:this.c.d.saveIndex};
    try{
      const files=JSON.parse(localStorage.getItem('Pollock2/files')||'{}'),bytes=this.c.save(filename);
      let text='';
      for(const byte of bytes)text+=String.fromCharCode(byte);
      files[filename]=btoa(text);
      localStorage.setItem('Pollock2/files',JSON.stringify(files));
      download(bytes,filename);
      if(!fromUnsavedPrompt)this.status(this.tr('File %1 saved successfully.','MainWindow',filename));
      return true;
    }catch{
      Object.assign(this.c.d,previous);
      this.c.emit('changed');
      if(fromUnsavedPrompt){
        const warning=dialog(this.tr('Save File Error'),
          el('div',{text:this.tr('Cannot save file: %1','MainWindow',filename)}),[this.tr('OK')]);
        warning.footer.firstElementChild.focus();
        await warning.promise;
      }else{
        await message(this.tr('Save failed'),this.tr('Save file <i>%1</i> failed','MainWindow',filename));
        this.status(this.tr('Save failed'));
      }
      return false;
    }
  }
  async actionExport(){let filename;for(;;){const requested=await this.filenameDialog(this.tr('Export'),this.tr('Images (')+exportFilterSuffixes.map(ext=>'*.'+ext).join(' ')+')'),resolved=resolveWindowsExportName(requested);if(!resolved)return;({filename}=resolved);const {extension}=resolved;if(formats.includes(extension.toLowerCase()))break;await message(this.tr('Export error'),this.tr('<h3>Unsupported format %1</h3>Please select one of: <br><tt>%2</tt>','MainWindow',extension,formats.map(f=>f.toUpperCase()).join(' ')));}
    try{const scene=this.c.d.scene,r=scene.rect;if(r.width<=0||r.height<=0)throw Error('Image save failed');const pixels=renderScene(scene,r.width,r.height,{scale:1,x:-r.x,y:-r.y},true),format=filename.split('.').at(-1).toLowerCase(),bytes=await encodeImage(pixels,r.width,r.height,format,filename);if(!bytes)throw Error('Image save failed');download(bytes,filename,format==='png'?'image/png':'application/octet-stream');await message(this.tr('Export'),this.tr('Image <i>%1</i> saved.','MainWindow',filename));this.status(this.tr('File %1 exported.','MainWindow',filename));}catch(e){await message(this.tr('Export'),this.tr('Image <i>%1</i> save failed.','MainWindow',filename));this.status(this.tr('Export failed.'));}}
  actionPrint(){return showPrintPreview(this.root,this.c.d.scene,this.tr);}
  async actionQuit(){if(await this.handleUnsavedChanges()){this.saveSettings();this.root.hidden=true;document.title='Pollock-Image-Generator';}}
  actionUndo(){this.c.d.undoStack.undo();}actionRedo(){this.c.d.undoStack.redo();}
  actionUndoStack(){
    if(this.undoDialog?.element.isConnected){
      this.undoList.focus();
      return;
    }
    const title=this.tr('Undo stack');
    this.undoList=el('div',{
      class:'undo-list',role:'listbox','aria-label':title,tabIndex:0,
      onkeydown:event=>this.navigateUndoView(event)
    });
    let wheelRemainder=0;
    this.undoList.addEventListener('wheel',event=>{
      event.preventDefault();
      const {deltaMode,deltaX,deltaY,wheelDeltaY}=event;
      if(!deltaY||Math.abs(deltaX)>Math.abs(deltaY))return;
      const scroll=this.undoList;
      const rowHeight=scroll.firstElementChild.offsetHeight;
      const pageRows=Math.floor(scroll.clientHeight/rowHeight);
      const byPage=event.shiftKey||event.ctrlKey;
      const rows=wheelAngle(deltaMode,deltaY,wheelDeltaY)/120*(byPage?pageRows:3);
      if(byPage||Math.sign(rows)!==Math.sign(wheelRemainder))wheelRemainder=0;
      const total=rows+wheelRemainder;
      const whole=Math.trunc(total);
      wheelRemainder=byPage?0:total-whole;
      if(!whole)return;
      const before=scroll.scrollTop;
      const change=Math.min(pageRows,Math.max(-pageRows,whole));
      scroll.scrollTop=(Math.round(before/rowHeight)+change)*rowHeight;
      if(scroll.scrollTop===before)wheelRemainder=0;
    },{passive:false});
    this.undoDialog=dialog(title,this.undoList,[],false);
    this.updateUndoView();
    this.undoList.focus();
  }
  navigateUndoView(event){
    if(event.key==='Escape'){
      event.preventDefault();
      return;
    }
    const stack=this.c.d.undoStack;
    const rowHeight=this.undoList.firstElementChild.offsetHeight;
    const pageStep=Math.max(1,Math.floor(this.undoList.clientHeight/rowHeight)-1);
    const targets={
      ArrowUp:stack.index-1,ArrowDown:stack.index+1,
      Home:0,End:stack.commands.length,
      PageUp:stack.index-pageStep,PageDown:stack.index+pageStep
    };
    if(!Object.hasOwn(targets,event.key))return;
    event.preventDefault();
    stack.setIndex(targets[event.key]);
  }
  updateUndoView(){
    if(!this.undoList?.isConnected)return;
    const scroll=this.undoList;
    const previousOffset=scroll.scrollTop;
    const stack=this.c.d.undoStack;
    const labels=[this.tr('<empty>','QUndoModel'),...stack.commands.map(command=>command.text)];
    const options=labels.map((text,index)=>el('button',{
      type:'button',id:`undo-state-${index}`,role:'option',tabIndex:-1,
      text,class:index===stack.index?'selected':'','aria-selected':String(index===stack.index),
      onclick:()=>{
        this.undoList.focus();
        stack.setIndex(index);
      }
    }));
    scroll.replaceChildren(...options);
    const selected=options[stack.index];
    scroll.setAttribute('aria-activedescendant',selected.id);
    const rowHeight=selected.offsetHeight;
    const pageRows=Math.floor(scroll.clientHeight/rowHeight);
    // Include the partial row as trailing space so the final scrollbar
    // position also lines up with a full row, as in QListView.
    scroll.style.paddingBottom=`${scroll.clientHeight%rowHeight}px`;
    const top=Math.round(previousOffset/rowHeight);
    scroll.scrollTop=Math.min(stack.index,Math.max(top,stack.index-pageRows+1))*rowHeight;
  }
  actionCut(){this.actionCopy();this.actionDelete();}
  actionCopy(){
    this.c.copy();
    // Share only Pollock's binary records, within the browser origin.
    try{
      let binary='';
      for(const byte of this.c.clipboard)binary+=String.fromCharCode(byte);
      localStorage.setItem(clipboardKey,btoa(binary));
    }catch{
      // Keep the controller's local copy if browser storage is blocked or full.
      try{localStorage.removeItem(clipboardKey);}catch{}
    }
  }
  actionPaste(){
    let clipboard=this.c.clipboard;
    try{
      const payload=localStorage.getItem(clipboardKey);
      if(payload!==null)clipboard=Uint8Array.from(atob(payload),char=>char.charCodeAt(0));
    }catch{}
    this.c.paste(this.view.lastPos,clipboard);
  }
  actionDelete(){this.c.remove();}
  actionSelectAll(){for(const c of this.c.d.scene.curves)if(c.selectable)c.selected=true;this.c.d.scene.emit('selectionChanged');}
  actionZoomIn(){this.view.zoomIn();}actionZoomOut(){this.view.zoomOut();}actionZoomBestFit(){this.view.zoomReset();}
  actionRender(){this.renderWidget.render();}actionCurveColor(){return this.renderWidget.colorDialog();}actionSceneConfigure(){return this.sceneDialog.show();}
  actionPanningMode(){this.view.setMode(0);}actionSelectionMode(){this.view.setMode(1);}
  async actionFullScreen(){if(document.fullscreenElement)await document.exitFullscreen();else await this.root.requestFullscreen();}
  actionStatusBar(){this.statusBar.hidden=!this.statusBar.hidden;}
  actionHelp(){const help=el('iframe',{src:'app/help/index.html',title:this.tr('Help'),class:'help-frame'});dialog(this.tr('Help'),help,[],false);}
  actionEnglish(){return this.actionLang('en_us');}actionCzech(){return this.actionLang('cs_cz');}
  async actionLang(lang){this.pendingLang=lang;await message(this.tr('Language change'),this.tr('Language change will take affect<br>after application restart.'));}
  actionAbout(){return message(this.tr('About'),this.tr('<h3>Pollock style image generator</h3>Application for generating pollock style paintings <br>using randomly rendered bezier curves.<br>For more informace see help.<br><br>Term project for VIN subject on FIT VUTBR<br><b>Author:</b> Petr Pehal<br><b>Date:</b> %1','MainWindow','2012-05-27'));}
  async actionAboutQt(){const r=await fetch('port/qt/about.json');if(!r.ok)throw Error('Cannot open About Qt');const a=await r.json();return message(this.tr('About Qt'),this.tr(a.header,'QMessageBox')+this.tr(a.body,'QMessageBox'));}
  status(text){this.statusBar.textContent=text;clearTimeout(this.statusTimer);this.statusTimer=setTimeout(()=>this.statusBar.textContent='',5000);}
  openSettings(){
    let s={};try{s=JSON.parse(localStorage.getItem('Pollock2/window')||'{}');}catch{}
    this.toolbar.hidden=s.toolbar===false;this.inspector.element.hidden=s.layers!==true;
    // Qt reopens Rendering on startup. If floating, it moves it back next
    // to the lower-left of the canvas instead of reusing its saved rectangle.
    if(s.docks)this.docks.restore(s.docks,{resetFloating:'render'});else if(s.docked)this.docks.dock('render','bottom');
    this.renderWidget.element.hidden=false;
    this.renderWidget.setControlPointsVisible(localStorage.getItem('Pollock2/controlpoints')==='true');
    this.docks.restoreRenderingWidth();
  }
  saveSettings(){
    localStorage.setItem('Pollock2/lang',this.pendingLang);
    localStorage.setItem('Pollock2/window',JSON.stringify({toolbar:!this.toolbar.hidden,layers:!this.inspector.element.hidden,docks:this.docks.state()}));
    // QWidget::isVisible() also requires the parent dock to be visible.
    localStorage.setItem('Pollock2/controlpoints',String(!this.renderWidget.element.hidden&&this.renderWidget.isControlPointsVisible()));
  }
  setupKeys(){document.addEventListener('keydown',e=>{
    // A modeless Scene dialog does not own shortcuts when the main window has focus.
    if(document.querySelector('dialog:modal')||e.target.closest?.('dialog[open]'))return;
    const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
    const inEditor=['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName);
    // Qt permits these drawing commands while the Rendering fields have focus
    // and leaves editing shortcuts to the individual fields.
    const renderSpin=e.target.matches?.('.render-panel input[type=number]');
    const renderColor=e.target===this.renderWidget.brushEditor.colorEditor;
    const renderLayer=e.target===this.renderWidget.layerComboBox;
    const renderOrSaveEditor=renderSpin||renderLayer;
    const chooserShortcut=key==='t'&&!e.shiftKey&&(renderOrSaveEditor||renderColor);
    const renderOrSaveShortcut=renderOrSaveEditor&&(key==='s'||(key==='r'&&!e.shiftKey));
    const renderingShortcut=ctrl&&!e.altKey&&(chooserShortcut||renderOrSaveShortcut);
    if(inEditor&&!renderingShortcut)return;
    let action=null;
    if(ctrl){
      action=({
        n:'actionNew',o:'actionOpen',s:e.shiftKey?'actionSaveAs':'actionSave',
        e:'actionExport',p:'actionPrint',q:'actionQuit',z:'actionUndo',y:'actionRedo',
        x:'actionCut',c:'actionCopy',v:'actionPaste',a:'actionSelectAll',
        r:'actionRender',t:'actionCurveColor','1':'actionPanningMode','2':'actionSelectionMode',
        '+':'actionZoomIn','=':'actionZoomIn','-':'actionZoomOut',f11:e.shiftKey?'actionFullScreen':null
      })[key];
    }else if(key==='delete')action='actionDelete';
    else if(key==='f1')action='actionHelp';
    if(action){
      e.preventDefault();
      const buttons=this.actions.get(action);
      if(!this.actionDisabled(buttons?.[0]))this.invoke(action);
    }
  });}
}
