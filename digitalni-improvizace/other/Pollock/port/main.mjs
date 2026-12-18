import { readIni,writeIni,cssColor,rgbToColor,spinValue,extended as x,divide,roundExtended } from './Delphi.mjs';
import { TForm2,pointNames,shapeNames } from './Unit2.mjs';
import { TForm3 } from './Unit3.mjs';
import { TForm1,sizes } from './Unit1.mjs';
import { Bitmap,encodeBMP,decodeBMP } from './GDI.mjs';
import {pollockSaveTarget} from './save-name.mjs';
import {bindRangeTrackPaging} from '../../../../_runtime/swing-track.mjs';

const $=id=>document.getElementById(id);
function message(error,title='Error') {
  $('messageTitle').textContent=title;$('messageText').textContent=error.message??String(error);
  if(!$('messageDialog').open)$('messageDialog').showModal();
}
const guarded=fn=>async event=>{try{await fn(event);}catch(e){message(e);}};
let ini,form1,form2,form3,rendered,zIndex=10,filesDB,manifest;
const temporaryFiles=new Map(), dialogNames={openPPG:'',savePPG:'',saveBMP:'',image:''};
let fileAction,fileBusy=false;

function showForm(id,visible=true) {
  if(id==='Form2'&&visible&&$(id).hidden) {
    form2.FormShow(ini);updatePoints();
  }
  $(id).hidden=!visible;
  const menu=id==='Form2'?$('showPoints'):$('showCanvas');
  menu.setAttribute('aria-pressed',String(visible));menu.textContent=(visible?'✓ ':'')+(id==='Form2'?'Panel s nastavením bodů':'Panel s nastavením plátna');
  if(visible)$(id).style.zIndex=++zIndex;
}
function drawDisplay() {
  if(!rendered)return;
  const canvas=$('PaintBox1'),box=$('ScrollBox1');
  const width=form1.stretch?box.clientWidth:form1.width,height=form1.stretch?box.clientHeight:form1.height;
  if(!width||!height)return;
  canvas.width=width;canvas.height=height;
  const target=form1.stretch?rendered.stretch(width,height):rendered;
  canvas.getContext('2d').putImageData(new ImageData(target.data,width,height),0,0);
}
function render() {
  rendered=form1.render();drawDisplay();
  $('statusSize').textContent='Rozměry: '+form1.sizeText;$('statusCount').textContent='Počet křivek: '+form3.strokes.length;
}
function updatePalette() {
  $('Panel_Color').value=cssColor(form3.colors[0]);
  for(let i=1;i<=5;i++)$('ColorPanel'+i).style.background=cssColor(form3.colors[i]);
}
function updateCanvasControls() {
  $('ComboBox1').value=form1.sizeText;$('Background_Color').value=cssColor(form1.backgroundColor);
  document.querySelector(`input[name=background][value="${form1.backgroundMode}"]`).checked=true;
  $('CheckBox_Roztahnout').checked=form1.stretch;
}
function updatePoints() {
  form2.update();
  form2.shapes.forEach(([left,top,width,height],i)=>{
    const shape=$(shapeNames[i]);Object.assign(shape.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    ['x','y','Dx','Dy'].forEach((name,j)=>{
      $(pointNames[i]+'_'+name).textContent=name+': '+(form2.rand[i][j]?'???':form2.points[i][j]);
      $(`CheckBox_${pointNames[i]}_${['X','Y','DX','DY'][j]}`).checked=form2.rand[i][j];
    });
  });
  const image=new Bitmap(218,218),scale=4000/220;
  const right=109+roundExtended(divide(x(form1.width),x(scale))),bottom=109+roundExtended(divide(x(form1.height),x(scale)));
  image.rectangle(109,109,right,bottom,0xff0000,0xffffff);
  const ctx=$('Image1').getContext('2d');ctx.putImageData(new ImageData(image.data,218,218),0,0);
  ctx.font='11px "MS Sans Serif",Tahoma,Arial,sans-serif';ctx.fillStyle='blue';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('plátno',(109+right)/2,(109+bottom)/2);
  image.data.set(ctx.getImageData(0,0,218,218).data);
  image.polyBezier(form2.shapes.flatMap(([l,t,w,h])=>[l+Math.trunc(w/2),t+Math.trunc(h/2)]),1,0);
  ctx.putImageData(new ImageData(image.data,218,218),0,0);
  const outlines=new Bitmap(220,220);
  outlines.data.fill(0);
  for(const [left,top,width,height] of form2.shapes)
    outlines.dottedRectangle(left,top,left+width,top+height,0);
  $('PointOutlines').getContext('2d').putImageData(new ImageData(outlines.data,220,220),0,0);
}
function makePoints() {
  const titles=['Start bod','Control bod1','Control bod2','Stop bod'];
  pointNames.forEach((name,i)=>{
    const group=document.createElement('fieldset');group.className='point-group';group.style.top=(4+56*i)+'px';
    const legend=document.createElement('legend');legend.textContent=titles[i];group.append(legend);
    ['x','y','Dx','Dy'].forEach((key,j)=>{
      const label=document.createElement('span');label.id=name+'_'+key;label.className='point-value';
      Object.assign(label.style,{left:(j<2?2:110)+'px',top:(j%2?25:7)+'px'});group.append(label);
      const checkLabel=document.createElement('label');checkLabel.className='point-rand';
      Object.assign(checkLabel.style,{left:(j<2?50:154)+'px',top:(j%2?23:5)+'px'});
      const input=document.createElement('input');input.type='checkbox';input.checked=form2.rand[i][j];input.id=`CheckBox_${name}_${['X','Y','DX','DY'][j]}`;
      input.setAttribute('aria-label',`${titles[i]} ${key} Rand`);input.onchange=()=>{form2.rand[i][j]=input.checked;updatePoints();};
      checkLabel.append(input,'Rand');group.append(checkLabel);
    });
    const divider=document.createElement('hr');Object.assign(divider.style,{left:'101px',top:'2px',height:'35px',width:'2px'});group.append(divider);$('pointGroups').append(group);
    const shape=document.createElement('div');shape.className='point-shape';shape.id=shapeNames[i];shape.setAttribute('aria-label',titles[i]);
    shape.oncontextmenu=e=>e.preventDefault();
    const label=document.createElement('span');label.textContent=['start','cb1','cb2','stop'][i];shape.append(label);$('shapes').append(shape);
    let drag;
    shape.onpointerdown=e=>{
      const r=shape.getBoundingClientRect();
      drag={x:Math.trunc(e.clientX-r.left),y:Math.trunc(e.clientY-r.top),mode:shape.style.cursor};
      shape.setPointerCapture(e.pointerId);e.preventDefault();
    };
    shape.onpointermove=e=>{
      const r=shape.getBoundingClientRect(),x=Math.trunc(e.clientX-r.left),y=Math.trunc(e.clientY-r.top),s=form2.shapes[i];
      if(!drag){shape.style.cursor=x>=s[2]-2?(y>=s[3]-2?'nwse-resize':'ew-resize'):(y>=s[3]-2?'ns-resize':'move');return;}
      if(drag.mode.includes('resize')) {
        if(drag.mode!=='ns-resize') {const w=s[2]+x-drag.x;if(s[0]+w<=220)s[2]=Math.max(0,w);drag.x=x;}
        if(drag.mode!=='ew-resize') {const h=s[3]+y-drag.y;if(s[1]+h<=220)s[3]=Math.max(0,h);drag.y=y;}
      } else {
        const left=s[0]+x-drag.x,top=s[1]+y-drag.y;
        if(left>=0&&left+s[2]<220)s[0]=left;if(top>=0&&top+s[3]<220)s[1]=top;
      }
      updatePoints();
    };
    shape.onpointerup=shape.onpointercancel=()=>{drag=undefined;shape.style.cursor='default';};
  });
  // VCL streams the handles in this order; the last overlapping shape
  // receives the drag. The form's coefficient reads use Bézier order.
  for(const i of [1,2,0,3])$('shapes').append($(shapeNames[i]));
}
function setupWindows() {
  document.querySelectorAll('.window>.titlebar').forEach(header=>{
    const win=header.parentElement;let drag;
    win.addEventListener('pointerdown',()=>{if(win.classList.contains('floating'))win.style.zIndex=++zIndex;});
    header.onpointerdown=e=>{
      if(e.target.closest('button')||win.tagName==='DIALOG')return;
      const rect=win.getBoundingClientRect();drag={x:e.clientX-rect.left,y:e.clientY-rect.top};header.setPointerCapture(e.pointerId);
    };
    header.onpointermove=e=>{if(drag){win.style.left=(e.clientX-drag.x)+'px';win.style.top=(e.clientY-drag.y)+'px';}};
    header.onpointerup=header.onpointercancel=()=>{drag=undefined;};
  });
  $('Form2').querySelector('.close').onclick=()=>showForm('Form2',false);
  $('Form4').querySelector('.close').onclick=()=>showForm('Form4',false);
  // TForm3.FormCloseQuery always returns false.
  $('Form3').querySelector('.close').onclick=()=>{};
  $('Form5').querySelector('.close').onclick=()=>$('Form5').close();
  $('showPoints').onclick=()=>showForm('Form2');$('showCanvas').onclick=()=>showForm('Form4');
  $('about').onclick=()=>$('Form5').showModal();
  document.querySelectorAll('.menu button').forEach(button=>button.addEventListener('click',()=>button.closest('details').open=false));
  document.querySelectorAll('.menubar details').forEach(details=>details.addEventListener('toggle',()=>{
    if(details.open)document.querySelectorAll('.menubar details').forEach(other=>{if(other!==details)other.open=false;});
  }));
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.menubar'))document.querySelectorAll('.menubar details').forEach(d=>d.open=false);});
}
function setupControls() {
  for(let i=1;i<=5;i++) {
      const button=document.createElement('button');button.id='ColorPanel'+i;button.className='control';button.title='Kliknutím se nastaví aktuální barva';
    button.setAttribute('aria-label','Barva '+i);Object.assign(button.style,{left:(56+24*i)+'px',top:'4px',width:'17px',height:'17px'});
    button.onclick=()=>{form3.Panel1Click(i);updatePalette();};$('palette').append(button);
  }
  $('Panel_Color').onchange=()=>{form3.Panel_ColorClick(rgbToColor(parseInt($('Panel_Color').value.slice(1),16)));updatePalette();};
  const countSlider=$('TrackBar_Pocet'),widthSlider=$('TrackBar_sirka');
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const bindNumber=(id,key)=>{
    const input=$(id),min=Number(input.getAttribute('aria-valuemin')),max=Number(input.getAttribute('aria-valuemax'));
    const wrapper=document.createElement('span');
    wrapper.className='control spin-field';
    wrapper.style.cssText=input.style.cssText;
    input.classList.remove('control');input.removeAttribute('style');
    input.replaceWith(wrapper);wrapper.append(input);
    input.value=String(form3[key]);

    function setCaption(text){
      if(input.value!==text){input.value=text;input.setSelectionRange(0,0);}
    }
    function changed(){
      let value=spinValue(input.value,min);
      if(key==='count') {
        const position=clamp(value,Number(countSlider.min),Number(countSlider.max));
        if(Number(countSlider.value)!==position) {
          countSlider.value=position;
          setCaption(String(position));
          value=position;
        }
      }
      form3[key]=value;
      input.setAttribute('aria-valuenow',String(clamp(value,min,max)));
    }
    const step=increment=>{
      setCaption(String(clamp((spinValue(input.value,min)+increment)|0,min,max)));
      changed();
    };
    function replaceSelection(text){
      let left=input.selectionStart,right=input.selectionEnd;
      if(key==='count'&&left!==right){
        // Native EDIT notifies the linked slider once for the selection
        // deletion and again for the inserted text. The first notification
        // can rewrite the draft and send the caret back to the beginning.
        input.setRangeText('',left,right,'end');
        changed();
        left=input.selectionStart;right=input.selectionEnd;
      }
      input.setRangeText(text,left,right,'end');
      changed();
    }
    input.onbeforeinput=e=>{
      if(e.inputType!=='insertText'||e.data===null)return;
      if(!/^[0-9.+-]+$/.test(e.data)){e.preventDefault();return;}
      if(key==='count'&&input.selectionStart!==input.selectionEnd){
        e.preventDefault();replaceSelection(e.data);
      }
    };
    input.onpaste=e=>{
      const text=e.clipboardData?.getData('text/plain');
      if(text===undefined)return;
      e.preventDefault();replaceSelection(text.split(/\r?\n|\r/,1)[0]);
    };
    input.onkeydown=e=>{
      const move=e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0;
      if(move){e.preventDefault();step(move);}
    };
    input.oninput=changed;
    input.onblur=()=>{
      const value=spinValue(input.value,min),bounded=clamp(value,min,max);
      if(bounded!==value){setCaption(String(bounded));changed();}
    };
    const arrows=document.createElement('span');arrows.className='spin-arrows';wrapper.append(arrows);
    const label=input.getAttribute('aria-label')||input.labels[0]?.textContent||id;
    for(const [move,labelPrefix] of [[1,'Zvýšit'],[-1,'Snížit']]){
      const button=document.createElement('button');button.type='button';button.tabIndex=-1;
      button.setAttribute('aria-label',labelPrefix+' '+label);arrows.append(button);
      button.onpointerdown=e=>{
        if(e.button!==0)return;
        e.preventDefault();
        input.focus();
        button.setPointerCapture(e.pointerId);
        let repeat=0;
        const stop=()=>{clearTimeout(delay);clearInterval(repeat);};
        const delay=setTimeout(()=>{step(move);repeat=setInterval(()=>step(move),100);},400);
        button.onpointerup=button.onpointercancel=button.onlostpointercapture=stop;
      };
      button.onclick=()=>{input.focus();step(move);};
    }
    input.setAttribute('aria-valuenow',String(clamp(form3[key],min,max)));
    return value=>{setCaption(String(value));changed();};
  };
  countSlider.value=clamp(form3.count,Number(countSlider.min),Number(countSlider.max));
  const setCount=bindNumber('SpinEdit_Pocet','count');
  bindNumber('SpinEdit_minWidth','minWidth');bindNumber('SpinEdit_maxWidth','maxWidth');
  countSlider.oninput=()=>setCount(Number(countSlider.value));
  widthSlider.value=form3.position;widthSlider.oninput=()=>form3.position=Number(widthSlider.value);
  const pageStep=2;
  for(const slider of [countSlider,widthSlider]){
    bindRangeTrackPaging(slider,{trackStep:pageStep});
    const move=delta=>{
      slider.value=Number(slider.value)+delta;
      slider.oninput();
    };
    slider.onkeydown=e=>{
      const moves={PageDown:pageStep,PageUp:-pageStep,ArrowDown:1,ArrowUp:-1};
      if(!(e.key in moves))return;
      e.preventDefault();
      move(moves[e.key]);
    };
    let wheelDelta=0;
    slider.addEventListener('wheel',e=>{
      if(!e.deltaY||document.activeElement!==slider||slider.disabled||e.altKey||e.ctrlKey||
        e.metaKey||e.shiftKey||e.buttons)return;
      e.preventDefault();
      const units=e.deltaMode===WheelEvent.DOM_DELTA_LINE?40:e.deltaMode===WheelEvent.DOM_DELTA_PAGE?120:1;
      wheelDelta+=e.deltaY*units;
      const notches=Math.trunc(wheelDelta/120);
      wheelDelta-=notches*120;
      if(notches)move(notches);
    },{passive:false});
  }
  $('Button_Kresli').onclick=guarded(()=>{form3.Button_KresliClick(Math.trunc(performance.now()*1000)>>>0);render();});
  $('Button_Smazat').onclick=()=>{form3.Button_SmazatClick();render();};$('Button_Zpet').onclick=()=>{form3.Button_ZpetClick();render();};
  $('ComboBox1').oninput=guarded(()=>{form1.sizeText=$('ComboBox1').value;form1.sizeIndex=sizes.indexOf(form1.sizeText);form1.resize();render();updatePoints();});
  $('Background_Color').onchange=guarded(()=>{form1.backgroundColor=rgbToColor(parseInt($('Background_Color').value.slice(1),16));form1.resize();render();});
  $('CheckBox_Roztahnout').onchange=()=>{form1.stretch=$('CheckBox_Roztahnout').checked;drawDisplay();};
  document.querySelectorAll('input[name=background]').forEach(input=>input.onchange=()=>{form1.backgroundMode=Number(input.value);render();});
  updatePalette();updateCanvasControls();
}
function requestDB(mode,action) {
  return new Promise((resolve,reject)=>{
    const tx=filesDB.transaction('files',mode),request=action(tx.objectStore('files'));
    let result;request.onsuccess=()=>result=request.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
const fileKey=name=>name.replaceAll('\\','/').toLowerCase();
async function getFiles() {
  const saved=await requestDB('readonly',store=>store.getAll());
  const entries=new Map();
  for(const image of manifest.img){
    const name='img/'+image;
    entries.set(fileKey(name),{name,bundled:true});
  }
  for(const file of saved)entries.set(fileKey(file.name),file);
  for(const [key,file] of temporaryFiles){
    entries.set(key,{...file,name:entries.get(key)?.name??file.name});
  }
  return entries;
}
async function openDialog(action) {
  if(fileBusy||$('fileDialog').open)return;
  if(action==='savePPG'&&!form3.strokes.length){message('Nebyla vygenerována žádná křivka. Není co ukládat.','Information');return;}
  fileAction=action;const saving=action.startsWith('save');
  $('fileTitle').textContent=saving?'Uložit jako':'Otevřít';$('fileOK').textContent=saving?'Uložit':'Otevřít';
  $('fileBrowse').hidden=saving;
  $('fileName').value=action==='openPPG'?dialogNames[action].replace(/\.ppg$/i,''):dialogNames[action];
  $('fileList').replaceChildren();
  const types=action==='image'?['Všechny obrázky (*.bmp;*.ico;*.emf;*.wmf)','Bitmapy (*.bmp)','Ikony (*.ico)','Rozšířené metasoubory (*.emf)','Metasoubory (*.wmf)']:action==='saveBMP'?['*.bmp']:action==='savePPG'?['*.ppg']:['Projekt *.ppg'];
  $('fileType').replaceChildren(...types.map(text=>new Option(text,text)));
  $('fileType').onchange=guarded(updateFileList);
  $('fileDialog').showModal();
  await updateFileList();
}
let fileListRevision = 0;
async function updateFileList() {
  const revision=++fileListRevision;
  const action=fileAction;
  const type=$('fileType').selectedIndex;
  $('fileList').replaceChildren();
  const files=await getFiles();
  if(revision!==fileListRevision||!$('fileDialog').open)return;
  for(const {name} of files.values()) {
    if(action.includes('PPG')&&!name.toLowerCase().endsWith('.ppg'))continue;
    if(action==='saveBMP'&&!name.toLowerCase().endsWith('.bmp'))continue;
    if(action==='image') {
      const extensions=[['bmp','ico','emf','wmf'],['bmp'],['ico'],['emf'],['wmf']][type];
      if(!extensions.includes(name.split('.').pop().toLowerCase()))continue;
    }
    const button=document.createElement('button');button.type='button';button.textContent=name;
    button.onclick=()=>$('fileName').value=name;button.ondblclick=guarded(()=>processFile(name));$('fileList').append(button);
  }
}
function confirmSave(name) {
  const dialog=$('overwriteDialog');
  $('overwriteName').textContent=name;
  dialog.returnValue='no';
  return new Promise(resolve=>{
    const listeners=new AbortController();
    const options={signal:listeners.signal};
    const finish=accepted=>{
      listeners.abort();
      resolve(accepted);
    };
    // Resolve the decision during the form or Escape event. The close
    // event can arrive after focus has already returned to the picker.
    dialog.addEventListener('submit',event=>finish(event.submitter?.value==='yes'),options);
    dialog.addEventListener('cancel',()=>finish(false),options);
    dialog.addEventListener('close',()=>finish(dialog.returnValue==='yes'),options);
    dialog.showModal();
  });
}
async function processFile(name,upload) {
  if(!name||fileBusy||!$('fileDialog').open)return;
  const action=fileAction;
  if(upload&&action.startsWith('save'))return;
  // The desktop handles one picker operation through confirmation and
  // I/O before accepting another submission.
  fileBusy=true;
  try{await completeFile(action,name,upload);}
  finally{fileBusy=false;}
}
async function completeFile(action,name,upload) {
  if(action.startsWith('save')) {
    const target=pollockSaveTarget(name,action==='saveBMP'?'.bmp':'.ppg');
    if(!target)return;
    const entries=await getFiles();
    const key=fileKey(target.output);
    const staged=temporaryFiles.get(key);
    const replacing=entries.get(fileKey(target.picker));
    if(replacing&&!await confirmSave(replacing.name))return;
    const filename=entries.get(key)?.name??target.output;
    const bytes=action==='saveBMP'?encodeBMP(form1.render(true),32):new TextEncoder().encode(form1.Uloitprojekt1Click());
    await requestDB('readwrite',store=>store.put({name:filename,bytes}));
    // Discard the old staged copy only after the replacement is stored.
    if(staged&&temporaryFiles.get(key)===staged)temporaryFiles.delete(key);
    const url=URL.createObjectURL(new Blob([bytes],{type:action==='saveBMP'?'image/bmp':'text/plain'}));
    const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    dialogNames[action]=target.stem;$('fileDialog').close();return;
  }
  const project=action==='openPPG';
  if(project&&!upload){
    name=name.trim();
    if(name.length>1&&name.startsWith('"')&&name.endsWith('"'))name=name.slice(1,-1);
    name=name.replace(/[. ]+$/,'');
    if(!name)return;
  }
  if(!project)dialogNames[action]=name;
  let bytes,filename=name;
  if(upload){
    bytes=new Uint8Array(await upload.arrayBuffer());
    temporaryFiles.set(fileKey(name),{name,bytes});
  }else{
    const entries=await getFiles();
    const file=entries.get(fileKey(name));
    if(file){
      filename=file.name;
      if(file.bundled){
        const response=await fetch('app/'+filename);
        if(response.ok)bytes=new Uint8Array(await response.arrayBuffer());
        else if(!project)throw new Error(`Cannot open file "${name}"`);
      }else bytes=file.bytes;
    }
    if(!bytes&&!project)throw new Error(`Cannot open file "${name}". The system cannot find the file specified`);
  }
  if(project)dialogNames[action]=filename;
  $('fileDialog').close();
  if(action==='image') {
    form1.backgroundImage=decodeBMP(bytes);form1.backgroundMode=1;
  } else {
    if(!bytes){message('I/O error 103.','pollock');return;}
    try{form1.Nastprojekt1Click(new TextDecoder('windows-1250').decode(bytes));}
    finally{updateCanvasControls();render();}
  }
  updateCanvasControls();render();
}
async function setupFiles() {
  const request=indexedDB.open('Pseudo Pollock generator v1.1',1);
  filesDB=await new Promise((resolve,reject)=>{
    request.onupgradeneeded=()=>request.result.createObjectStore('files',{keyPath:'name'});
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  for(const id of ['savePPG','saveBMP','openPPG'])$(id).onclick=guarded(()=>openDialog(id));
  $('Button_Obr').onclick=guarded(()=>openDialog('image'));
  $('fileForm').onsubmit=guarded(e=>{e.preventDefault();return processFile($('fileName').value);});
  $('fileBrowse').onclick=()=>{
    if(fileBusy)return;
    $('userFile').accept=fileAction==='image'?'.bmp,.ico,.emf,.wmf':'.ppg';
    $('userFile').value='';$('userFile').click();
  };
  $('userFile').onchange=guarded(()=>{
    const file=$('userFile').files[0];
    if(file)return processFile(file.name,file);
  });
  const dialog=$('fileDialog');
  $('fileCancel').onclick=dialog.querySelector('.close').onclick=()=>{if(!fileBusy)dialog.close();};
  dialog.addEventListener('cancel',event=>{if(fileBusy)event.preventDefault();});
}
function saveConfig() {
  form1.save(ini);form2.save(ini);form3.save(ini);localStorage.setItem('Pollock/config.ini',writeIni(ini));
}
try {
  const response=await fetch('app/config.ini');if(!response.ok)throw new Error('Cannot open file "config.ini"');
  const bundled=new TextDecoder('windows-1250').decode(await response.arrayBuffer());
  ini=readIni(localStorage.getItem('Pollock/config.ini')??bundled);
  manifest=await (await fetch('port/manifest.json')).json();
  const decimal=new Intl.NumberFormat(navigator.language).formatToParts(1.1).find(part=>part.type==='decimal')?.value??'.';
  form2=new TForm2(ini);form3=new TForm3(ini,form2);form1=new TForm1(ini,form3,decimal);
  setupWindows();makePoints();setupControls();await setupFiles();updatePoints();render();
  new ResizeObserver(drawDisplay).observe($('ScrollBox1'));window.addEventListener('pagehide',saveConfig);
  window.pollock={form1,form2,form3,render,saveConfig};
} catch(error) { message(error); }
