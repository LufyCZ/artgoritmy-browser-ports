import {bindMenuNavigation} from '../../../../_runtime/win32-menu.mjs';
import {bindCharsetGrid} from './charset.mjs';
import {arial12Masks} from './arial12-gdi-masks.mjs';
import {decodeVclJpeg} from '../../../../_runtime/ijg/DelphiJpegRaster.mjs';
import {encodeDelphiJpeg} from '../../../../_runtime/ijg/DelphiJpeg.mjs';
import {Bitmap,Round,div,clamp,StrToInt,SpinEditValue,encodeBMP,decodeBMP,line} from './primitives.mjs';
import {TForm1,blurKernels,edgeKernels,ExecFilter,ProjectWriteError} from './letterist.mjs';
import {mergeSelection,colorRange,floodFillSteps,polygonSelection,shapeSelection,drawSelectionDraft,freehandPoint,areaZoom,areaZoomScroll,previewSize,DrawSelected,NewTransp,UndoHistory} from './elephant.mjs';
import {controls,windows,get,set,createForm,show,bitmapCanvas,canvasBitmap,message,customDialog,el} from './ui.mjs';
const forms=await fetch('port/forms.json').then(r=>r.json()),manifest=await fetch('port/manifest.json').then(r=>r.json());
let image=null,original=null,filename='',modified=false,settings=null,font={name:'MS Sans Serif',size:8,bold:false,italic:false},zoom=1;
let selections=[],actualSelection=0,selectionMode=1,selectionTool='',selectionStyle=1,filterHistory=null,selectionUndoHistory=null,filterSteps=1,selectionSteps=1,jpegQuality=100;
let colorReference=0,colorPreview=null,colorHSV=false,transpColor=0xff00ff,transpBitmap=null,transpBacking={},settingsSnapshot=null;
const selection=()=>selections[actualSelection];
const checked=(f,n)=>get(f,n).input.checked;
const val=(f,n)=>n.startsWith('SpinEdit')?SpinEditValue(get(f,n).value,Number(get(f,n).min)||0):StrToInt(get(f,n).value);
const index=(f,n)=>get(f,n).selectedIndex;
const run=fn=>async(...args)=>{try{await fn(...args);}catch(error){await message(error.message||String(error));}};
for(const key of Object.keys(forms)){
  if(key==='e2'||key==='d3')continue;
  createForm(key,forms[key],run((event,name)=>key[0]==='d'?dllEvent(key,event,name):hostEvent(key,event,name)),{x:key==='e1'?8:key==='d1'?90:key==='e3'?850:240,y:key==='e1'?8:key==='d1'?72:120});
}
const main=show('e1');main.win.style.zIndex=1;
const menu=el('nav','menubar');main.win.insertBefore(menu,main.client);
const shortcuts=new Map(),menuButtons=[];
const mainMenu=forms.e1.children.find(n=>n.type==='TMainMenu');
function shortcutLabel(code){
  const key=code&255;
  const modifiers=[[16384,'Ctrl'],[32768,'Alt'],[8192,'Shift']]
    .filter(([flag])=>code&flag).map(([,label])=>label);
  return [...modifiers,key>=112&&key<=123?'F'+(key-111):String.fromCharCode(key)].join('+');
}
for(const group of mainMenu.children){
  const label=group.props.Caption;
  const entry=el('details','menu'),heading=el('summary','',label),items=el('div','menuitems');
  heading.setAttribute('role','button');
  // The host's automatic heading hotkeys reserve F for File.
  entry.dataset.mnemonic=group.name==='Filter1'?'l':label[0].toLowerCase();
  entry.append(heading,items);menu.append(entry);
  for(const n of group.children){
    if(n.props.Caption==='-'){items.append(el('hr'));continue;}
    const button=el('button','',n.props.Caption);
    button.disabled=n.props.Enabled===false;
    button.dataset.event=n.props.OnClick;
    button.dataset.name=n.name;
    button.dataset.mnemonic=n.props.Caption[0].toLowerCase();
    button.onclick=run(async()=>{dismissMenu();await hostEvent('e1',n.props.OnClick,n.name);});
    items.append(button);menuButtons.push(button);
    if(n.props.ShortCut){
      if(!shortcuts.has(n.props.ShortCut))shortcuts.set(n.props.ShortCut,button);
      const key=el('span','key',shortcutLabel(n.props.ShortCut));
      key.setAttribute('aria-hidden','true');
      button.append(key);
    }
  }
}
main.win.tabIndex=-1;
main.win.addEventListener('pointerdown',()=>{
  const range=windows.get('e4').win;
  // The modeless Color Range form stays above the document while a
  // reference color is sampled. Later siblings paint above equal layers.
  if(!range.hidden)range.style.zIndex=main.win.style.zIndex;
});
const dismissMenu=bindMenuNavigation(main.win,menu,{
  blocked:()=>document.querySelector('.modalback')||main.win.closest('[inert]'),
  highlightDisabled:true,
});
document.addEventListener('pointerdown',e=>{
  const charset=windows.get('d2');
  if(!charset.win.hidden&&!charset.win.contains(e.target))charset.win.hidden=true;
});
document.addEventListener('keydown',e=>{
  if(wand){
    if(e.key==='Escape'){e.preventDefault();wand.abort();}
    return;
  }
  if(e.defaultPrevented||main.win.hidden||document.querySelector('.modalback')||e.target.matches('input,select,textarea'))return;
  const key=e.key.length===1?e.key.toUpperCase().charCodeAt(0):e.key==='F5'?116:0,code=key+(e.ctrlKey?16384:0)+(e.altKey?32768:0)+(e.shiftKey?8192:0),button=shortcuts.get(code);
  if(button){e.preventDefault();button.click();}
  if(e.key==='Escape'){drag=null;points=[];drawImage();}
});
const viewport=el('div','viewport'),extent=el('div','image-extent'),canvas=el('canvas'),draft=el('canvas','selection-draft');
let previewWidth=0,previewHeight=0,paintedClip=null;
canvas.hidden=draft.hidden=true;draft.setAttribute('aria-hidden','true');
extent.append(canvas);viewport.append(extent);main.client.classList.add('document-client');main.client.append(viewport,draft);
const status=el('div','statusbar','1 plugin loaded into memory.');main.client.append(status);
get('e1','ComboBox').add(new Option('Letterist','Letterist'));get('e1','ComboBox').selectedIndex=0;get('e1','ComboBox').disabled=false;get('e1','ToolButton13').disabled=false;
for(const b of menuButtons)if(b.dataset.event==='ToolButton13Click')b.disabled=false;
function syncEnabled(){
  for(const n of forms.e1.children.find(n=>n.type==='TToolBar').children){const c=get('e1',n.name);if(c?.tagName==='BUTTON'&&n.props.Enabled===false&&n.name!=='ToolButton13')c.disabled=!image;}
  for(const b of menuButtons){if(!['Open1Click','Exit1Click','About1Click','ToolButton13Click'].includes(b.dataset.event))b.disabled=!image;
    if(b.dataset.event==='Undo1Click')b.disabled=!filterHistory?.undoCount;if(b.dataset.event==='Redo1Click')b.disabled=!filterHistory?.redoCount;if(b.dataset.event==='Undo2Click')b.disabled=!selectionUndoHistory?.undoCount;if(b.dataset.event==='Redo2Click')b.disabled=!selectionUndoHistory?.redoCount;
  }
}
function filterSnapshot(){
  const snapshot=image.clone();
  // Restoring an RLE promotion through history uses the 24-bit palette header.
  if(snapshot.bmpRlePalette)snapshot.bmpPaletteDoubleCount=true;
  return snapshot;
}
function rememberFilter(){filterHistory.remember(filterSnapshot());}
function rememberSelection(index=actualSelection){selectionUndoHistory.remember({bitmap:selections[index].clone(),index});}
function fillSelection(value){
  rememberSelection();
  const mask=selection();
  // All and None record undo but leave the sole pixel unchanged on a 1×1 image.
  if(mask.pixels.length>1)mask.pixels.fill(value);
  drawImage();
}
function drawImage(){
  draft.hidden=true;
  if(!image)return;
  previewWidth=Round(image.width*zoom);previewHeight=Round(image.height*zoom);
  extent.style.width=previewWidth+'px';extent.style.height=previewHeight+'px';
  canvas.hidden=false;
  layoutPreview(true);syncEnabled();drawSelectionLayers();
}
function copyScrolledPixels(bitmap,previous,dx,dy){
  const left=Math.max(0,-dx),right=Math.min(bitmap.width,previous.width-dx);
  const top=Math.max(0,-dy),bottom=Math.min(bitmap.height,previous.height-dy);
  if(right<=left)return;
  for(let y=top;y<bottom;y++){
    const source=(y+dy)*previous.width+left+dx;
    bitmap.pixels.set(previous.pixels.subarray(source,source+right-left),y*bitmap.width+left);
  }
}
function layoutPreview(repaint=false,scrolling=false){
  if(!image)return;
  const w=viewport.clientWidth,h=viewport.clientHeight;
  const overX=previewWidth>w,overY=previewHeight>h;
  extent.style.marginLeft=Math.max(0,div(w-previewWidth,2))+'px';
  extent.style.marginTop=Math.max(0,div(h-previewHeight,2))+'px';
  if(zoom<=1||!overX&&!overY){
    canvas.style.clipPath=canvas.style.outlineStyle='';
    if(repaint||paintedClip)bitmapCanvas(DrawSelected(image,selection(),selectionStyle,zoom),canvas);
    paintedClip=null;
    return;
  }
  // Win32 rounds both the viewport origin and its extent to complete
  // source pixels before the stretch. A rounded-down extent leaves a
  // narrow strip of bare workspace at the far edge.
  const left=overX?Math.min(Round(viewport.scrollLeft),previewWidth-w):0;
  const top=overY?Math.min(Round(viewport.scrollTop),previewHeight-h):0;
  if(overX&&viewport.scrollLeft!==left)viewport.scrollLeft=left;
  if(overY&&viewport.scrollTop!==top)viewport.scrollTop=top;
  const sx=Round(left/zoom)*zoom,sy=Round(top/zoom)*zoom;
  const width=overX?Math.min(w,previewWidth-sx,Round(w/zoom)*zoom):previewWidth;
  const height=overY?Math.min(h,previewHeight-sy,Round(h/zoom)*zoom):previewHeight;
  canvas.style.clipPath=`inset(${overY?0:-1}px ${overX?0:-1}px ${overY?0:-1}px ${overX?0:-1}px)`;
  canvas.style.outlineStyle=overX&&overY?'none':'';
  const clip=[sx,sy,width,height].join(',');
  if(repaint||!paintedClip||paintedClip.clip!==clip||paintedClip.left!==left||paintedClip.top!==top){
    const bitmap=DrawSelected(image,selection(),selectionStyle,zoom,{x:sx,y:sy,width,height});
    // VCL scrolls the already painted client pixels and repaints exposed strips.
    // Repaint and selection changes replace the full clip at the snapped origin.
    if(scrolling&&paintedClip)
      copyScrolledPixels(bitmap,paintedClip.bitmap,left-paintedClip.left,top-paintedClip.top);
    bitmapCanvas(bitmap,canvas);
    paintedClip={clip,left,top,bitmap};
  }
}
viewport.addEventListener('scroll',()=>layoutPreview(false,true));
function drawSelectionLayers(){
  if(!image)return;const frame=windows.get('e3');if(frame.win.hidden){frame.win.style.left=Math.max(0,window.innerWidth-parseInt(frame.win.style.width)-8)+'px';frame.win.style.top='5px';show('e3');}
  const size=previewSize(image.width,image.height,100,100),step=size.height+4,left=div(100-size.width,2)+2;
  const scroll=24+selections.length*step>window.innerHeight-45;
  frame.win.style.width=(scroll?130:112)+'px';frame.client.style.width=(scroll?124:106)+'px';frame.client.style.height=Math.min(window.innerHeight-72,24+selections.length*step)+'px';frame.client.style.overflowY='auto';
  frame.client.querySelectorAll('canvas').forEach(e=>e.remove());
  selections.forEach((b,i)=>{const c=bitmapCanvas(b);c.className='layerthumb'+(i===actualSelection?' active':'');c.style.cssText=`position:absolute;left:${left}px;top:${24+i*step}px;width:${size.width}px;height:${size.height}px`;c.setAttribute('aria-label','Selection layer '+(i+1));c.onclick=()=>{actualSelection=i;drawImage();};c.oncontextmenu=e=>{e.preventDefault();selectionLayerMenu(i);};frame.client.append(c);});
}
async function selectionLayerMenu(target){const body=el('div','filelist'),close=customDialog('Select Layers',body);for(const [label,op] of [['Addition','or'],['And','and'],['Avarage','average'],['Subtraction','subtract']]){const b=el('button','',label);b.onclick=run(()=>{rememberSelection(target);const dst=selections[target],src=selection();for(let i=0;i<dst.pixels.length;i++){const a=dst.pixels[i]&255,v=src.pixels[i]&255,n=op==='or'?a|v:op==='and'?a&v:op==='average'?Round((a+v)/2):clamp(a-v);dst.pixels[i]=n*0x10101;}close();drawSelectionLayers();syncEnabled();});body.append(b);}}
function changeZoom(next,area){
  const x=(viewport.scrollLeft+viewport.clientWidth/2-parseInt(extent.style.marginLeft||0))/zoom;
  const y=(viewport.scrollTop+viewport.clientHeight/2-parseInt(extent.style.marginTop||0))/zoom;
  zoom=next;drawImage();
  const w=viewport.clientWidth,h=viewport.clientHeight;
  viewport.scrollLeft=area?areaZoomScroll(area.x,area.width,zoom,image.width,w):Round(x*zoom-w/2);
  viewport.scrollTop=area?areaZoomScroll(area.y,area.height,zoom,image.height,h):Round(y*zoom-h/2);
  layoutPreview();
}
windows.get('d1').client.style.overflow='auto';
function updateDLL(){
  const s=settings;if(!s)return;
  if(!s.layers[s.actual]?.bitmap)throw Error('Access violation');
  const layer=get('d1','ComboBox8');layer.replaceChildren(...s.layers.map(l=>new Option(l.name,l.name)));layer.selectedIndex=s.actual;get('d1','CheckBox5').input.checked=s.layers[s.actual].exclude;
  const b=s.layers[s.actual].bitmap,preview=get('d1','Image2');bitmapCanvas(b,preview);const scale=s.zoom===0?1:s.zoom>0?2*s.zoom:1/Math.abs(2*s.zoom);preview.style.width=Math.trunc(b.width*scale)+'px';preview.style.height=Math.trunc(b.height*scale)+'px';
  if(s.histogramEnabled||histogramRedraw){const hist=new Bitmap(128,101);for(let x=0;x<128;x++){const h=Math.max(s.layers[s.actual].histogram[x*2]&255,s.layers[s.actual].histogram[x*2+1]&255);line(hist,x,100,x,100-h,0);}bitmapCanvas(hist,get('d1','Image1'));histogramRedraw=false;}
}
let histogramRedraw=false;
function resetDLLControls(){
  for(const [n,v] of [['SpinEdit1',0],['TrackBar1',0],['SpinEdit4',50],['TrackBar2',50],['SpinEdit5',50],['TrackBar3',50],['SpinEdit6',20],['TrackBar4',20],['SpinEdit7',10],['Edit1',font.name]])set('d1',n,v);
  for(const [n,v] of [['ComboBox1',0],['ComboBox2',0],['ComboBox3',3],['ComboBox4',0],['ComboBox5',0]])get('d1',n).selectedIndex=v;
  for(const n of ['CheckBox1','CheckBox3'])get('d1',n).input.checked=false;
}
function fontDecoder(){if(font.charset===2)return {decode:bytes=>String.fromCharCode(...Array.from(bytes,b=>0xf000+b))};return new TextDecoder(({0:'windows-1252',238:'windows-1250',204:'windows-1251',161:'windows-1253',162:'windows-1254',177:'windows-1255',178:'windows-1256',186:'windows-1257',163:'windows-1258',222:'windows-874',128:'shift_jis',134:'gbk',136:'big5',129:'euc-kr'})[font.charset]??'windows-1250');}
function measuredGlyphs(){
  if(font.name.toLowerCase()!=='arial'||font.size!==12||font.charset!==0||
     font.italic||font.underline||font.strikeout)return null;
  const mask=atob(font.bold?arial12Masks.bold:arial12Masks.regular);
  const side=24,pixels=side*side,stride=pixels/8;
  return Array.from({length:256},(_,code)=>{
    const bitmap=new Bitmap(side,side);
    // The native matrix allocates byte 255 without drawing it.
    if(code===255)return bitmap;
    for(let i=0;i<pixels;i++){
      if(mask.charCodeAt(code*stride+(i>>3))&(1<<(i&7)))bitmap.pixels[i]=0;
    }
    return bitmap;
  });
}
async function generateGlyphs(){
  const native=measuredGlyphs();
  if(native){
    await settings.LETTERIST_CREATE_MATRIX(native);
    return;
  }
  const size=Math.max(1,font.size*2),pixels=Math.max(1,Math.round(font.size*96/72)),glyphs=[];
  const cssFont=px=>`${font.italic?'italic ':''}${font.bold?'bold ':''}${px}px "${font.name}",Arial,sans-serif`;
  // Delphi draws at the top of GDI's text cell, not at the top of its em box.
  // Derive an integer cell ascent from the browser's resolved font. Measuring
  // at a larger size avoids first rounding the fractional font metric at the
  // drawing size. Windows hinting and substituted faces can still vary.
  const metricsCtx=document.createElement('canvas').getContext('2d');
  metricsCtx.font=cssFont(1024);
  const ascent=Math.ceil(metricsCtx.measureText('M').fontBoundingBoxAscent*pixels/1024);
  const measured=Number.isFinite(ascent),decoder=fontDecoder();
  for(let i=0;i<256;i++){
    const c=document.createElement('canvas');c.width=size;c.height=size;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='white';ctx.fillRect(0,0,size,size);ctx.fillStyle='black';
    ctx.font=cssFont(pixels);ctx.textBaseline=measured?'alphabetic':'top';
    if(i>0){
      const text=decoder.decode(Uint8Array.of(i));
      ctx.fillText(text,0,measured?ascent:0);
      const metrics=ctx.measureText(text),thickness=Math.max(1,Round(font.size/12));
      if(font.underline)ctx.fillRect(0,Round(font.size*96/72),metrics.width,thickness);
      if(font.strikeout)ctx.fillRect(0,Round(font.size*96/144),metrics.width,thickness);
    }
    glyphs.push(canvasBitmap(c));
  }
  await settings.LETTERIST_CREATE_MATRIX(glyphs);
}
async function initializeSettings(){settings=new TForm1(image);settings.runSteps=processSteps;font={name:'MS Sans Serif',size:8,bold:false,italic:false};resetDLLControls();await generateGlyphs();updateDLL();}
async function processSteps(steps){
  const desktop=document.querySelector('#desktop'),gauge=get('d1','Gauge1');desktop.inert=true;document.body.style.cursor='wait';let painted=0,result;
  try {do {result=steps.next();if(!result.done){const [value,max]=result.value;gauge.max=Math.max(1,max);gauge.value=value;gauge.setAttribute('aria-valuetext',max?Math.trunc(value*100/max)+' %':'0 %');if(performance.now()-painted>16){await new Promise(requestAnimationFrame);painted=performance.now();}}}while(!result.done);return result.value;}
  finally {desktop.inert=false;document.body.style.cursor='';}
}
const imageChooser=document.querySelector('#image-file');
let approvedBrowse=false;
async function confirmWarning(text){
  return await message(text,['Yes','No'],'Warning',{cancel:'No'})==='Yes';
}
async function confirmOpen(){
  return !modified||await confirmWarning('Image not saved. Abandon changes ?');
}
async function loadImage(bytes,name,approved=false){
  if(!approved&&!await confirmOpen())return;
  let decoded;
  if(/\.bmp$/i.test(name))decoded=decodeBMP(bytes);
  else if(/\.jpe?g$/i.test(name)){
    // Elephant draws the VCL JPEG into a new 24-bit bitmap, which preserves
    // the decoded colours but not the original DIB palette or padding.
    try {
      const {width,height,pixels}=await decodeVclJpeg(bytes,{borlandFloatIdct:true});
      decoded=new Bitmap(width,height);decoded.pixels.set(pixels);
    } catch {
      await message(name+' is not valid 24-bit bitmap file.',['OK'],'Error');
      return;
    }
  }else throw Error('Unknown picture file extension ('+name.slice(name.lastIndexOf('.'))+')');
  image=decoded;original=image.clone();filename=name;modified=false;zoom=1;selections=[new Bitmap(image.width,image.height)];actualSelection=0;selectionTool='';filterHistory=new UndoHistory(filterSteps,()=>new Bitmap(image.width,image.height));selectionUndoHistory=new UndoHistory(selectionSteps,()=>({bitmap:new Bitmap(image.width,image.height),index:0}));
  if(settings&&await message('New image was loaded. Do you wish to abandon current Letterist project?',['Yes','No'],'Confirm')==='Yes'){await initializeSettings();windows.get('d1').win.hidden=true;}
  main.title.textContent='Elephant 1.1  '+name;status.textContent='Open file - '+name;drawImage();
}
async function openDialog(){
  // The host asks before choosing a file, but does not commit abandonment
  // until a replacement is actually loaded.
  approvedBrowse=false;
  if(!await confirmOpen())return;
  const body=el('div','filelist'),close=customDialog('Open',body);
  for(const name of manifest){const b=el('button','',name);b.onclick=run(async()=>{close();const r=await fetch('app/Images/'+name);if(!r.ok)throw Error('File not found');await loadImage(new Uint8Array(await r.arrayBuffer()),name,true);});body.append(b);}
  const browse=el('button','','Open...');browse.onclick=()=>{close();approvedBrowse=true;imageChooser.click();};
  const cancel=el('button','','Cancel');cancel.onclick=close;body.append(browse,cancel);
}
async function downloadBitmap(bitmap,name,type){
  if(type==='bmp')download(encodeBMP(bitmap),name,'image/bmp');
  else{
    const {width,height,pixels}=bitmap;
    const data=new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength);
    download(encodeDelphiJpeg({width,height,data},jpegQuality),name,'image/jpeg');
  }
}
function download(bytes,name,type){const blob=bytes instanceof Blob?bytes:new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
// The main form and Transparency each own a different TSaveDialog.
const saveAsStates={host:{stem:'',extension:'',format:'bmp'},transparency:{stem:'',extension:'',format:'bmp'}};
function saveAs(bitmap=image,{fromTransparency=false}={}){
  const state=fromTransparency?saveAsStates.transparency:saveAsStates.host;
  const body=el('div','savedialog'),name=el('input'),formats=el('select'),row=el('div','modalbuttons'),close=customDialog('Save As',body);
  name.type='text';name.setAttribute('aria-label','File name');name.value=state.stem;
  for(const [text,v]of [['Bitmaps (*.bmp)','bmp'],['JPEG (*.jpg)','jpg'],['All Formats','all']])formats.add(new Option(text,v));
  formats.value=state.format;formats.setAttribute('aria-label','Save as type');
  let edited=false;name.oninput=()=>{edited=true;};
  const save=el('button','','Save'),cancel=el('button','','Cancel');cancel.onclick=close;
  save.onclick=run(async()=>{
    if(!name.value.trim())return;
    // Windows shows the basename without the previously accepted extension.
    const entered=name.value+(edited?'':state.extension);
    const stem=entered.replace(/\.[^./\\]*$/,'');
    const type=formats.value==='all'?((fromTransparency?/\.jpe?g$/i.test(filename):/\.jpg$/i.test(entered))?'jpg':'bmp'):formats.value;
    const n=stem+'.'+type;
    Object.assign(state,{stem,extension:'.'+type,format:formats.value});
    close();
    if(n===filename&&(fromTransparency||modified)&&!await confirmWarning('Overwrite existing image ?'))return;
    await downloadBitmap(bitmap,n,type);
    if(!fromTransparency)modified=false;
  });
  row.append(save,cancel);body.append(name,formats,row);name.focus();name.select();
}
async function reloadImage(){
  // Reload replaces the working bitmap only. The native command redraws
  // either way and leaves selections, settings, undo and the dirty flag alone.
  if(modified&&await confirmWarning('Image not saved. Abandon changes ?'))image=original.clone();
  drawImage();
}
async function exitEditor(){
  if(modified&&!await confirmWarning('Image not saved. Exit anyway ?'))return;
  modified=false;
  for(const {win} of windows.values())win.hidden=true;
}
async function hostEvent(form,event,name){
  if(form==='e1'){
    const mapping={Open1Click:openDialog,SaveAs1Click:()=>saveAs(),Save1Click:async()=>{if(modified&&await confirmWarning('Overwrite existing image ?')){await downloadBitmap(image,filename,/\.jpe?g$/i.test(filename)?'jpg':'bmp');modified=false;}},Exit1Click:exitEditor,About1Click:()=>show('e10'),ComboBoxChange:()=>{},ToolButton13Click:()=>{set('e5','Label2','Letterist');set('e5','Label4','Jan Soukal');set('e5','Label6','3');show('e5');},ToolButton12Click:async()=>{if(!settings)await initializeSettings();show('d1');updateDLL();},
      ToolButton8Click:async()=>{rememberFilter();await message('ExecFilter: begin');if(!settings){await message('You must use settings before applying filter.');}else if(settings.layers.length<3){await message('Not enough layers in filter to perform composition');}else await ExecFilter(image,selection(),settings);modified=true;syncEnabled();},
      All1Click:()=>fillSelection(0xffffff),None1Click:()=>fillSelection(0),Inverse1Click:()=>{rememberSelection();for(let i=0;i<selection().pixels.length;i++)selection().pixels[i]^=0xffffff;drawImage();},
      ToolButton15Click:()=>changeZoom(Math.min(8,zoom*2)),ToolButton16Click:()=>changeZoom(Math.max(.25,zoom/2)),ToolButton18Click:()=>changeZoom(1),ToolButton17Click:()=>{selectionTool='zoom';updateToolButtons();},ToolButton22Click:drawImage,
      ToolButton1Click:()=>chooseTool('rectangle'),ToolButton2Click:()=>chooseTool('ellipse'),ToolButton3Click:()=>chooseTool('polygon'),ToolButton19Click:()=>chooseTool('freehand'),ToolButton20Click:()=>chooseTool('wand'),
      ToolButton4Click:()=>{selectionMode=1;updateToolButtons();},ToolButton5Click:()=>{selectionMode=2;updateToolButtons();},ToolButton6Click:()=>{selectionMode=3;updateToolButtons();},
      Undo1Click:()=>{const b=filterHistory.undo(filterSnapshot);if(b){image=b;modified=true;syncEnabled();}},Redo1Click:()=>{const b=filterHistory.redo(filterSnapshot);if(b){image=b;modified=true;syncEnabled();}},
      Undo2Click:()=>selectionHistory(false),Redo2Click:()=>selectionHistory(true),
      ColorRange1Click:()=>openColorRange(),Settings1Click:()=>openSettings(),ToolButton27Click:()=>openTransparency(),Reload1Click:reloadImage
    };if(mapping[event])return mapping[event]();
  }
  if(form==='e3'){
    if(event==='Button1Click'&&selections.length<100){selections.push(new Bitmap(image.width,image.height,0));drawSelectionLayers();}
    if(event==='Button2Click'&&selections.length>1){selectionUndoHistory.deleteSelection(actualSelection);selections.splice(actualSelection,1);actualSelection=Math.max(0,actualSelection-1);drawImage();}
  }
  if(form==='e7'){
    if(event==='RadioButton1Click')selectionStyle=1;if(event==='RadioButton2Click')selectionStyle=2;
    if(event==='TrackBar1Change'){filterSteps=val(form,name);set(form,'Label1',filterSteps);}if(event==='TrackBar2Change'){selectionSteps=val(form,name);set(form,'Label2',selectionSteps);}if(event==='TrackBar3Change'){jpegQuality=val(form,name)*5;set(form,'Label3',jpegQuality);}
    if(['BitBtn1Click','BitBtn2Click','Close'].includes(event)){if(event!=='BitBtn1Click')[filterSteps,selectionSteps,selectionStyle]=settingsSnapshot;else{filterHistory.resize(filterSteps,()=>new Bitmap(image.width,image.height));selectionUndoHistory.resize(selectionSteps,()=>({bitmap:new Bitmap(image.width,image.height),index:0}));}windows.get(form).win.hidden=true;drawImage();}
  }
  if(['e6','e8'].includes(form)){if(event==='ScrAllChange')set('e6','Label2',get('e6','ScrAll').value);drawDiagram(form);}
  if(form==='e4')await colorRangeEvent(event,name);
  if(form==='e9')await transparencyEvent(event,name);
}
function selectionHistory(redo){const h=selectionUndoHistory,old=h[redo?'redo':'undo'](snapshot=>{if(!selections[snapshot.index])throw Error('Access violation');return {bitmap:selections[snapshot.index].clone(),index:snapshot.index};});if(old)selections[old.index]=old.bitmap;syncEnabled();}
function chooseTool(tool){selectionTool=tool;if(tool==='wand'){windows.get('e8').win.hidden=true;show('e6');drawDiagram('e6');}else{windows.get('e6').win.hidden=true;show('e8');drawDiagram('e8');}updateToolButtons();}
function updateToolButtons(){for(const [n,t]of [[1,'rectangle'],[2,'ellipse'],[3,'polygon'],[19,'freehand'],[20,'wand'],[17,'zoom']])get('e1','ToolButton'+n).classList.toggle('down',selectionTool===t);for(let i=1;i<=3;i++)get('e1','ToolButton'+(i+3)).classList.toggle('down',selectionMode===i);}
function openSettings(){settingsSnapshot=[filterSteps,selectionSteps,selectionStyle];set('e7','TrackBar1',filterSteps);set('e7','TrackBar2',selectionSteps);set('e7','TrackBar3',jpegQuality/5);set('e7','Label1',filterSteps);set('e7','Label2',selectionSteps);set('e7','Label3',jpegQuality);get('e7','RadioButton1').input.checked=selectionStyle===1;get('e7','RadioButton2').input.checked=selectionStyle===2;show('e7');}
async function dllEvent(form,event,name){
  if(form==='d2')return;
  if(!settings)return;
  const actions={Button1Click:'FILTER_TRESHOLDING',Button16Click:'FILTER_INVERT',Button15Click:'FILTER_LIGHTEN',Button2Click:'FILTER_DARKEN'};
  if(actions[event]){const source=settings.actual,dest=settings.ADD_LAYER_SELECTION(await message('Chose Yes if you wish to apply changes to new layer',['Yes','No'])==='Yes');await settings[actions[event]](source,dest);await settings.finish(dest);}
  else if(event==='Button12Click'||event==='Button3Click'){
    const k=(event==='Button12Click'?blurKernels:edgeKernels)[index('d1',event==='Button12Click'?'ComboBox5':'ComboBox1')];if(!k)return;
    const source=settings.actual,dest=settings.ADD_LAYER_SELECTION(await message('Chose Yes if you wish to apply changes to new layer',['Yes','No'])==='Yes');await settings.FILTER_LINEAR(source,dest,...k);
  }else if(event==='Button6Click'){
    settings.mode=index('d1','ComboBox4');if(settings.mode<0)return;
    const source=settings.actual,dest=settings.ADD_LAYER_SELECTION(await message('Chose Yes if you wish to apply changes to new layer',['Yes','No'])==='Yes');settings.random=checked('d1','CheckBox3');await settings[settings.mode===0?'LETTERIST_BPO_FILTER':'LETTERIST_BnW_FILTER'](source,dest);
  }else if(event==='Button8Click'){settings.LAYER_CLONE();await settings.PANELS_ChangeActualLayer(settings.actual);}
  else if(event==='Button10Click')await settings.LAYER_DELETE();
  else if(event==='Button7Click')await settings.LAYER_TO_ALL_SET(checked('d1','CheckBox5'));
  else if(event==='ComboBox8Select')await settings.PANELS_ChangeActualLayer(index('d1','ComboBox8'));
  else if(event==='CheckBox5Click')settings.layers[settings.actual].exclude=checked('d1','CheckBox5');
  else if(event==='Button19Click'||event==='Button22Click'){settings.zoom+=event==='Button19Click'?1:-1;await settings.PANELS_ChangeActualLayer(settings.actual);}
  else if(event==='Button9Click'){settings.histogramEnabled=true;await settings.PANELS_ChangeActualLayer(settings.actual);histogramRedraw=true;settings.histogramEnabled=false;get('d1','CheckBox1').input.checked=false;}
  else if(event==='Button4Click'){drawCharset();show('d2');activeCharsetGrid.focus();}
  else if(event==='Button5Click')return fontDialog();
  else if(event==='Button14Click'||event==='Close'){windows.get('d1').win.hidden=true;windows.get('d2').win.hidden=true;}
  else if(event==='Button11Click')return document.querySelector('#project-file').click();
  else if(event==='Button13Click')return saveProject();
  else if(/^(SpinEdit[1456]|TrackBar[1234])Change$/.test(event)){
    const pairs={SpinEdit1:['TrackBar1','threshold',-1,255],TrackBar1:['SpinEdit1','threshold',-1,255],SpinEdit4:['TrackBar2','lowest',0,100],TrackBar2:['SpinEdit4','lowest',0,100],SpinEdit5:['TrackBar3','automatic',0,100],TrackBar3:['SpinEdit5','automatic',0,100],SpinEdit6:['TrackBar4','grid',1,200],TrackBar4:['SpinEdit6','grid',1,200]};
    const [other,field,min,max]=pairs[name],parsed=val('d1',name);
    const value=Math.max(min,Math.min(max,parsed));
    settings[field]=value;
    if(value!==parsed)set('d1',name,value);
    set('d1',other,value);
    return;
  }
  settings.histogramEnabled=checked('d1','CheckBox1');settings.light=val('d1','SpinEdit7');updateDLL();
}
let projectSaveName='';
function saveProject(){
  const form=el('form','savedialog'),name=el('input'),format=el('select'),row=el('div','modalbuttons');
  const save=el('button','','Save'),cancel=el('button','','Cancel');
  const desktop=document.querySelector('#desktop'),focused=document.activeElement;
  const close=customDialog('Save As',form);
  form.parentElement.setAttribute('aria-modal','true');
  desktop.inert=true;
  const dismiss=()=>{
    close();
    desktop.inert=false;
    focused?.focus();
  };
  name.type='text';
  name.value=projectSaveName.replace(/\.lts$/i,'');
  name.setAttribute('aria-label','File name');
  format.add(new Option('Letterist project','lts'));
  format.setAttribute('aria-label','Save as type');
  save.type='submit';
  cancel.type='button';
  cancel.onclick=dismiss;
  form.onkeydown=event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      dismiss();
    }
  };
  form.onsubmit=run(async event=>{
    event.preventDefault();
    const entered=name.value.trim();
    if(!entered)return;
    const extension=projectSaveName.match(/\.lts$/i)?.[0]??'.lts';
    const selectedName=/\.lts$/i.test(entered)?entered:entered+extension;
    projectSaveName=selectedName;
    dismiss();
    let bytes;
    try {
      bytes=await settings.PANELS_SAVE_PROJECT();
    }catch(error){
      if(error instanceof ProjectWriteError)download(error.partialProject,selectedName,'application/octet-stream');
      throw error;
    }
    download(bytes,selectedName,'application/octet-stream');
  });
  row.append(save,cancel);
  form.append(name,format,row);
  name.focus();
  name.select();
}
function fontDialog(){
  const body=el('div','savedialog'),family=el('input'),size=el('input'),script=el('select'),sample=el('canvas'),row=el('div','modalbuttons'),close=customDialog('Font',body),effects={};
  family.value=font.name;family.setAttribute('aria-label','Font');size.type='number';size.value=font.size;size.min=1;size.setAttribute('aria-label','Size');script.setAttribute('aria-label','Script');
  for(const [label,value] of [['Default',1],['Western',0],['Central European',238],['Cyrillic',204],['Greek',161],['Turkish',162],['Hebrew',177],['Arabic',178],['Baltic',186],['Vietnamese',163],['Thai',222],['Japanese',128],['Chinese GB2312',134],['Chinese Big5',136],['Korean',129],['Symbol',2]])script.add(new Option(label,value));script.value=font.charset??1;
  body.append(family,size);for(const key of ['bold','italic','strikeout','underline']){const label=el('label','',key[0].toUpperCase()+key.slice(1)),input=el('input');input.type='checkbox';input.checked=font[key]??false;input.setAttribute('aria-label',label.textContent);effects[key]=input;label.prepend(input);body.append(label);}
  const preview=()=>{sample.width=260;sample.height=60;const ctx=sample.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,260,60);ctx.fillStyle='black';ctx.font=`${effects.italic.checked?'italic ':''}${effects.bold.checked?'bold ':''}${Math.max(1,Number(size.value))*96/72}px "${family.value}",sans-serif`;ctx.fillText('AaBbYyZz',6,35);const width=ctx.measureText('AaBbYyZz').width;if(effects.underline.checked)ctx.fillRect(6,37,width,1);if(effects.strikeout.checked)ctx.fillRect(6,30,width,1);};
  body.oninput=preview;const ok=el('button','','OK'),cancel=el('button','','Cancel');ok.onclick=run(async()=>{font={name:family.value,size:StrToInt(size.value),charset:Number(script.value),...Object.fromEntries(Object.entries(effects).map(([key,input])=>[key,input.checked]))};await generateGlyphs();set('d1','Edit1',font.name);close();});cancel.onclick=close;row.append(ok,cancel);body.append(sample,script,row);preview();
}
let activeCharsetGrid=get('d2','StringGrid1');
const charsetButtons=['Complete character set','Selected character set'].map((label,side)=>{
  const grid=get('d2','StringGrid'+(side+1));
  grid.addEventListener('focus',()=>{activeCharsetGrid=grid;});
  return bindCharsetGrid(grid,label,inside=>{
    for(let i=0;i<256;i++)if(inside(i))settings.selected[i]=side===0?1:0;
    drawCharset();
  });
});
function drawCharset(){
  const decoder=fontDecoder();
  for(const [side,buttons] of charsetButtons.entries()){
    buttons.forEach((button,index)=>{
      button.textContent=side===0||settings.selected[index]?decoder.decode(Uint8Array.of(index)):'';
    });
  }
}
get('d1','CheckBox1').input.addEventListener('change',()=>settings.histogramEnabled=checked('d1','CheckBox1'));
get('d1','SpinEdit7').addEventListener('change',run(()=>settings.light=val('d1','SpinEdit7')));
const brushPreview=get('d1','Image2');
brushPreview.onpointerdown=e=>brushPreview.setPointerCapture(e.pointerId);
brushPreview.oncontextmenu=e=>e.preventDefault();
brushPreview.onpointermove=run(e=>{
  // Pointer Events can report another mouse button's press or release as a move.
  if(!(e.buttons&1)||e.button!==-1)return;
  const {left,top}=brushPreview.getBoundingClientRect();
  settings.FILTER_DRAW(Math.floor(e.clientX-left),Math.floor(e.clientY-top),index('d1','ComboBox3'),index('d1','ComboBox2'));
  bitmapCanvas(settings.layers[settings.actual].bitmap,brushPreview);
});
brushPreview.onmouseup=run(async()=>{
  const layer=settings.actual;
  await settings.ADD_CreateARRAY_fromBITMAP(layer);
  await settings.PANELS_HistogramCOMPUTE_fromBITMAP(layer);
  updateDLL();
});
imageChooser.addEventListener('cancel',()=>{approvedBrowse=false;});
imageChooser.onchange=run(async e=>{
  const approved=approvedBrowse;approvedBrowse=false;
  try{const f=e.target.files[0];if(f)await loadImage(new Uint8Array(await f.arrayBuffer()),f.name,approved);}
  finally{e.target.value='';}
});
document.querySelector('#project-file').onchange=run(async e=>{try{const f=e.target.files[0];if(f){await settings.PANELS_LOAD_PROJECT(new Uint8Array(await f.arrayBuffer()));updateDLL();}}finally{e.target.value='';}});
function drawDiagram(form){
  const frame=windows.get(form),top=form==='e6'?39:form==='e4'?148:1,height=55;let c=frame.client.querySelector('.diagram');if(!c){c=el('canvas','diagram');c.style.cssText=`left:0;top:${top}px;width:197px;height:55px`;frame.client.append(c);}
  const b=new Bitmap(197,height),smooth=val(form,'Smooth');b.rectangle(0,0,197,1,0);b.rectangle(0,54,197,55,0);
  for(let y=1;y<54;y+=3){b.set(20,y,0xa02005);b.set(177,y,0xa02005);}
  line(b,1,10,196,10,0xf04010);line(b,1,45,196,45,0xf04010);
  const inner=Round(157*smooth/100);line(b,20,10,20+inner,10,0);line(b,20+inner,10,177,45,0);bitmapCanvas(b,c);
}
function openColorRange(){
  const f=show('e4');colorReference=0;colorHSV=!get('e4','TabSheet2').hidden;colorPreview=new Bitmap(image.width,image.height,0);
  for(const n of ['ScrAll','ScrR','ScrG','ScrB']){get('e4',n).max=255;set('e4',n,0);}for(const n of ['ScrHAll','ScrH','ScrS','ScrV'])set('e4',n,0);
  let preview=f.client.querySelector('.color-preview');if(!preview){preview=el('canvas','color-preview');preview.style.cssText='position:absolute;border:1px solid black;image-rendering:pixelated';preview.setAttribute('aria-label','Color range preview');f.client.append(preview);}
  let color=f.client.querySelector('.color-swatch');if(!color){color=el('input','color-swatch');color.type='color';color.setAttribute('aria-label','Selected color');color.style.cssText='position:absolute;left:30px;top:230px;width:140px;height:40px';color.oninput=()=>{const n=parseInt(color.value.slice(1),16);colorReference=(n>>>16&255)|(n>>>8&255)<<8|(n&255)<<16;refreshColorRange();};f.client.append(color);}color.value='#000000';
  const min=previewSize(image.width,image.height,300,300);f.win.style.minWidth=(min.width+208)+'px';f.client.style.minHeight=Math.max(300,min.height)+'px';
  bitmapCanvas(colorPreview,preview);layoutColorRange();drawDiagram('e4');
}
function layoutColorRange(){
  const f=windows.get('e4'),preview=f.client.querySelector('.color-preview');if(!image||!preview)return;
  const w=f.client.clientWidth,h=f.client.clientHeight,size=previewSize(image.width,image.height,w-204,h-4);
  preview.style.left=(201+div(w-204-size.width,2))+'px';preview.style.top=(2+div(h-4-size.height,2))+'px';preview.style.width=size.width+'px';preview.style.height=size.height+'px';
  for(const n of ['OK','Cancel'])get('e4',n).style.top=(h-25)+'px';
}
function refreshColorRange(hsv=colorHSV){
  const rgb=[colorReference&255,colorReference>>>8&255,colorReference>>>16&255];
  ['ScrR','ScrG','ScrB'].forEach((n,i)=>get('e4',n).max=Math.max(rgb[i],255-rgb[i]));get('e4','ScrAll').max=Math.max(...rgb.map(v=>Math.max(v,255-v)));get('e4','ScrH').max=360;get('e4','ScrHAll').max=360;get('e4','ScrS').max=get('e4','ScrV').max=100;
  const tolerances=(hsv?['ScrH','ScrS','ScrV']:['ScrR','ScrG','ScrB']).map(n=>val('e4',n));colorPreview=colorRange(image,colorReference,tolerances,val('e4','Smooth'),hsv);bitmapCanvas(colorPreview,windows.get('e4').client.querySelector('.color-preview'));
  const c=colorReference;windows.get('e4').client.querySelector('.color-swatch').value='#'+[c&255,c>>>8&255,c>>>16&255].map(n=>n.toString(16).padStart(2,'0')).join('');drawDiagram('e4');
}
async function colorRangeEvent(event,name){
  if(event==='OKClick'){rememberSelection();mergeSelection(selection(),colorPreview,selectionMode);windows.get('e4').win.hidden=true;drawImage();}
  else if(event==='CancelClick'||event==='Close')windows.get('e4').win.hidden=true;
  else {if(event==='TabChange'){colorHSV=name==='TabSheet2';return;}if(event==='ScrAllChange')for(const n of ['ScrR','ScrG','ScrB'])set('e4',n,val('e4','ScrAll'));if(event==='ScrHAllChange'){set('e4','ScrH',val('e4','ScrHAll'));for(const n of ['ScrS','ScrV'])set('e4',n,Round(val('e4','ScrHAll')*100/360));}refreshColorRange();}
}
function openTransparency(){
  const f=show('e9');transpColor=0xff00ff;get('e9','CheckBox1').input.checked=false;transpBitmap=original.clone();transpBacking={};
  if(!f.client.querySelector('.transp-source')){
    for(const cls of ['transp-source','transp-preview']){const preview=el('canvas',cls);preview.style.cssText='position:absolute;border:1px solid black;image-rendering:pixelated';preview.setAttribute('aria-label',cls==='transp-source'?'Current image':'Transparency preview');f.client.append(preview);}
    const paintSurface=target=>target===f.client||target.matches?.('.transp-source,.transp-preview');
    const hit=e=>{
      const bounds=f.client.getBoundingClientRect(),g=transparencyGeometry(f);
      const x=Math.floor(e.clientX-bounds.left),y=Math.floor(e.clientY-bounds.top);
      // FormMouseDown (00484da4) bounds X and the top edge, but the
      // intended Y upper bound instead compares the pane's own origin.
      return {x,y,g,source:x>g.x&&x<g.x+g.width+2&&y>g.y+33};
    };
    f.client.addEventListener('pointerdown',e=>{
      if(!paintSurface(e.target))return;
      const {x,y,g,source}=hit(e);
      if(source)transpColor=image.get(Math.min(image.width-1,Math.max(0,Round((x-g.x-1)*image.width/g.width))),
        Math.min(image.height-1,Math.max(0,Round((y-g.y-34)*image.height/g.height))));
      refreshTransparency();
    });
    f.client.addEventListener('pointermove',e=>{f.client.style.cursor=paintSurface(e.target)&&hit(e).source?'crosshair':'';});
    f.client.addEventListener('contextmenu',e=>{if(paintSurface(e.target))e.preventDefault();});
    const swatch=el('input','transp-color');swatch.type='color';swatch.setAttribute('aria-label','Mask color');swatch.style.cssText='position:absolute;left:445px;top:4px;width:50px;height:22px';swatch.oninput=()=>{const n=parseInt(swatch.value.slice(1),16);transpColor=(n>>>16&255)|(n>>>8&255)<<8|(n&255)<<16;refreshTransparency();};f.client.append(swatch);
  }
  const min=previewSize(image.width,image.height,300,300);f.win.style.minWidth=Math.max(578,min.width*2+15)+'px';f.client.style.minHeight=(min.height+34)+'px';
  bitmapCanvas(image,f.client.querySelector('.transp-source'));bitmapCanvas(transpBitmap,f.client.querySelector('.transp-preview'));f.client.querySelector('.transp-color').value='#ff00ff';layoutTransparency();
}
function transparencyGeometry(f){
  const w=f.client.clientWidth,h=f.client.clientHeight,size=previewSize(image.width,image.height,div(w-7,2),h-34);
  return {...size,x:div(w-7-2*size.width,2),y:div(h-34-size.height,2)};
}
function layoutTransparency(){
  const f=windows.get('e9');if(!image||!f.client.querySelector('.transp-source'))return;
  const {x,y,width,height}=transparencyGeometry(f);
  for(const [i,cls] of ['transp-source','transp-preview'].entries()){const c=f.client.querySelector('.'+cls);c.style.left=(x+i*(width+4))+'px';c.style.top=(y+33)+'px';c.style.width=(width+2)+'px';c.style.height=(height+2)+'px';}
  get('e9','BitBtn1').style.left=(f.client.clientWidth-68)+'px';
}
function refreshTransparency(){transpBitmap=NewTransp(original,image,val('e9','TrackBar1'),checked('e9','CheckBox1'),transpColor,transpBacking);set('e9','Label1',val('e9','TrackBar1')+' %');bitmapCanvas(transpBitmap,windows.get('e9').client.querySelector('.transp-preview'));windows.get('e9').client.querySelector('.transp-color').value='#'+[transpColor&255,transpColor>>>8&255,transpColor>>>16&255].map(n=>n.toString(16).padStart(2,'0')).join('');}
async function transparencyEvent(event){
  // The transparency dialog resolves All Formats from the loaded image.
  if(event==='Button1Click')saveAs(transpBitmap,{fromTransparency:true});
  else if(['TrackBar1Change','CheckBox1Click'].includes(event))refreshTransparency();
}
let drag=null,points=[],wand=null;
function documentOffset(){
  return {x:(parseInt(extent.style.marginLeft)||0)-viewport.scrollLeft,
          y:(parseInt(extent.style.marginTop)||0)-viewport.scrollTop};
}
function screenPoint(e){
  const bounds=viewport.getBoundingClientRect(),offset=documentOffset();
  return {x:Round(e.clientX-bounds.x-offset.x),y:Round(e.clientY-bounds.y-offset.y)};
}
function applySelection(mask){rememberSelection();mergeSelection(selection(),mask,selectionMode);drawImage();}
async function applyWand(x,y) {
  const source=image,layer=selection();
  const steps=floodFillSteps(source,x,y,val('e6','ScrAll'),val('e6','Smooth'));
  let step=steps.next();
  if(!step.done){
    const desktop=document.querySelector('#desktop');
    wand=new AbortController();
    desktop.inert=true;
    document.body.style.cursor='wait';
    try {
      do {
        await new Promise(resolve=>setTimeout(resolve,0));
        if(wand.signal.aborted||source!==image||layer!==selection())return;
        step=steps.next();
      } while(!step.done);
    } finally {
      wand=null;
      desktop.inert=false;
      document.body.style.cursor='';
    }
  }
  applySelection(step.value);
}
function finishPolygon(){if(points.length>2)applySelection(polygonSelection(image.width,image.height,points,val('e8','Smooth'),zoom));points=[];drawImage();}
function selectionPreview(p){
  const width=viewport.clientWidth,height=viewport.clientHeight;
  if(!width||!height)return;
  const {x,y}=documentOffset();
  const translate=pt=>pt&&{x:pt.x+x,y:pt.y+y};
  const mask=new Bitmap(width,height,0);
  drawSelectionDraft(mask,selectionTool,translate(drag),translate(p),points.map(translate));
  draft.width=width;draft.height=height;
  draft.style.left=viewport.offsetLeft+'px';draft.style.top=viewport.offsetTop+'px';
  const context=draft.getContext('2d'),pixels=context.createImageData(width,height);
  // Opaque white inverts the underlying viewport through difference blending.
  // Transparent pixels leave both the image and the surrounding pane alone.
  const rgba=new Uint32Array(pixels.data.buffer);
  for(let i=0;i<rgba.length;i++)if(mask.pixels[i])rgba[i]=0xffffffff;
  context.putImageData(pixels,0,0);draft.hidden=false;
}
viewport.oncontextmenu=e=>{e.preventDefault();if(windows.get('e4').win.hidden&&selectionTool==='polygon'){points=[];drawImage();}};
viewport.onpointerdown=run(async e=>{
  if(!image)return;const screen=screenPoint(e),p={x:Round(screen.x/zoom),y:Round(screen.y/zoom)};
  const inside=screen.x>=0&&screen.y>=0&&screen.x<previewWidth&&screen.y<previewHeight;
  // The document sampler always runs the RGB selection pass, regardless
  // of the tab displayed in the Color Range window.
  if(!windows.get('e4').win.hidden){if(inside){colorReference=image.get(p.x,p.y);refreshColorRange(false);}return;}
  if(e.button!==0)return;
  if(selectionTool==='wand'){if(!wand)await applyWand(p.x,p.y);return;}
  if(selectionTool==='polygon'){points.push(screen);if(points.length>2&&Math.abs(screen.x-points[0].x)<6&&Math.abs(screen.y-points[0].y)<6){points.pop();finishPolygon();}return;}
  if(!selectionTool)return;drag=screen;if(selectionTool==='freehand')points=[screen];viewport.setPointerCapture(e.pointerId);
});
viewport.onpointermove=run(e=>{if(!drag&&!(selectionTool==='polygon'&&points.length))return;const p=screenPoint(e);if(selectionTool==='freehand')freehandPoint(points,p,zoom);selectionPreview(p);});
viewport.onpointerup=run(e=>{if(!drag)return;const p=screenPoint(e),start=drag;drag=null;
  if(selectionTool==='zoom'){
    const a={x:Round(start.x/zoom),y:Round(start.y/zoom)},b={x:Round((p.x+1)/zoom),y:Round((p.y+1)/zoom)};
    const area={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y)};
    points=[];changeZoom(areaZoom(area.width,area.height,viewport.clientWidth,viewport.clientHeight),area);return;
  }
  if(selectionTool==='freehand'){rememberSelection();if(points.length>1&&Math.abs(p.x-points[0].x)<21&&Math.abs(p.y-points[0].y)<21){points.pop();mergeSelection(selection(),polygonSelection(image.width,image.height,points,val('e8','Smooth'),zoom,true),selectionMode);}points=[];drawImage();return;}
  applySelection(shapeSelection(image.width,image.height,selectionTool,start,p,val('e8','Smooth'),zoom));
});
viewport.onpointercancel=()=>{drag=null;points=[];draft.hidden=true;};
new ResizeObserver(()=>{if(image)drawImage();}).observe(viewport);
new ResizeObserver(layoutColorRange).observe(windows.get('e4').client);
new ResizeObserver(layoutTransparency).observe(windows.get('e9').client);
window.addEventListener('beforeunload',e=>{if(modified){e.preventDefault();e.returnValue='';}});
syncEnabled();updateToolButtons();
