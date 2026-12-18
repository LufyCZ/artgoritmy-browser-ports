import {RenderWidget} from './RenderWidget.js';
import {bindSliderWheel} from './wheel.js';
import {bindSliderPointer} from './slider.js';
import {bindQtComboBox} from './combobox.js';
import {bindMenuBar} from './menubar.js';
import {screenshotBlob} from './screenshot.js';
import {decodePNG} from './image.js';
import {hasWindowsSaveSuffix} from '../../../../_runtime/windows-save-filename.mjs';
const $=id=>document.getElementById(id);
let rwidget,ui,manifest,objMode=false,closed=false,pendingImages=0,screenshots=Promise.resolve();
let menuBar;
const widgets={},actions={};
function message(title,text) {$('message-title').textContent=title;$('message-text').textContent=text;if(!$('message').open)$('message').showModal();}
function fatal(error) {rwidget?.setAnimationMode(false);closed=true;message('An Error occurred.',error.message);}
window.addEventListener('error',e=>{e.preventDefault();fatal(e.error||new Error(e.message));});
window.addEventListener('unhandledrejection',e=>{e.preventDefault();fatal(e.reason instanceof Error?e.reason:new Error(String(e.reason)));});
$('message').addEventListener('close',()=>{
  if(closed)$('window').hidden=true;
  else if($('save').open)$('filename').focus();
});
const value=id=>widgets[id].type==='checkbox'||widgets[id].type==='radio'?widgets[id].checked:Number(widgets[id].value);
const accessibleNames={hsScale:'Scale',hsSamples:'Samples',hsDepth:'Darken depth',hsWireBrightness:'Wireframe brightness',hsNoiseSize:'Noise size',hsHeight:'Relief Height',hsUVNoiseSize:'UV Noise size',hsRandAlpha:'Strength',hsObjScale:'Object Scale',hsObjAmount:'Amount',hsObjAlpha:'Object alpha',hsObjWireAlpha:'Wireframe alpha',hsObjWireWidth:'Width',hsObjWireBrightness:'Wireframe brightness',cObjTypes:'Object type',cObjGradients:'Color Gradient',cObjWireGradients:'Wireframe Color Gradient',cHeightmaps:'Heightmap'};
function buildWidget(spec,parent,radioGroup='') {
  const {name,class:kind,geometry:g}=spec;let el,input;
  if(kind==='QGroupBox') {
    el=document.createElement('section');const title=document.createElement('div');title.className='group-title'+(spec.alignment?' center':'');
    const body=document.createElement('fieldset');body.className='group-content';body.setAttribute('aria-label',spec.title);
    if(spec.checkable) {
      const label=document.createElement('label');input=document.createElement('input');input.type='checkbox';input.checked=spec.checked??true;input.id=name;widgets[name]=input;
      label.append(input,document.createTextNode(spec.title));title.append(label);body.disabled=!input.checked;input.addEventListener('change',()=>body.disabled=!input.checked);
    } else title.textContent=spec.title;
    el.append(body,title);for(const child of spec.children)buildWidget(child,body,name);
  } else if(kind==='QSlider') {
    el=document.createElement('div');input=document.createElement('input');input.type='range';input.min=spec.minimum??0;input.max=spec.maximum??99;input.step=1;
    input.value=Math.min(Number(input.max),Math.max(Number(input.min),spec.value??0));input.dataset.pageStep=spec.pageStep??10;
    bindSliderWheel(input,Number(input.dataset.pageStep));
    input.addEventListener('keydown',e=>{if(e.key==='PageUp'||e.key==='PageDown'){e.preventDefault();input.value=Number(input.value)+(e.key==='PageUp'?1:-1)*Number(input.dataset.pageStep);input.dispatchEvent(new Event('input'));}});
    bindSliderPointer(input,Number(input.dataset.pageStep));
    if(spec.tickPosition==='QSlider::TicksBelow') {
      const ticks=document.createElement('datalist');ticks.id=name+'-ticks';input.setAttribute('list',ticks.id);
      for(let n=Number(input.min);n<=Number(input.max);n++)ticks.append(new Option('',String(n)));el.append(ticks);
    }
    input.setAttribute('aria-label',accessibleNames[name]||name);el.append(input);
  } else if(kind==='QCheckBox'||kind==='QRadioButton') {
    el=document.createElement('label');el.className=kind==='QCheckBox'?'qt-check':'qt-radio';input=document.createElement('input');input.type=kind==='QCheckBox'?'checkbox':'radio';input.checked=spec.checked??false;
    if(input.type==='radio')input.name=radioGroup;el.append(input,document.createTextNode(spec.text));
  } else if(kind==='QLabel') {el=document.createElement('div');el.className='label';el.textContent=spec.text;}
  else if(kind==='QComboBox') {el=document.createElement('div');input=document.createElement('select');input.setAttribute('aria-label',accessibleNames[name]||name);el.append(input);}
  else return;
  if(input) {input.id=name;widgets[name]=input;}
  if(kind==='QComboBox')bindQtComboBox(input);
  el.classList.add('widget');el.dataset.widget=name;
  Object.assign(el.style,{left:g.x+'px',top:g.y+'px',width:g.width+'px',height:g.height+'px'});parent.append(el);
}
function buildMenu(spec,parent) {
  const details=document.createElement('details');details.className=parent===$('menubar')?'menu':'submenu';const summary=document.createElement('summary');summary.textContent=spec.title.replaceAll('&','');details.append(summary);
  details.dataset.mnemonic=spec.title.match(/&(.)/)?.[1].toLowerCase()||'';
  const popup=document.createElement('div');popup.className=parent===$('menubar')?'menu-popup':'submenu-popup';details.append(popup);
  for(const name of spec.actions) {
    if(name==='separator') {popup.append(document.createElement('hr'));continue;}
    const submenu=spec.children.find(c=>c.name===name);if(submenu){buildMenu(submenu,popup);continue;}
    const action=actions[name],button=document.createElement('button');button.type='button';button.id=name;
    button.dataset.mnemonic=action.text.match(/&(.)/)?.[1].toLowerCase()||'';
    const mark=document.createElement('span');mark.className='mark';const label=document.createElement('span');label.textContent=action.text.replaceAll('&','');button.append(mark,label);
    if(action.shortcut){const key=document.createElement('kbd');key.textContent=action.shortcut;button.append(key);}
    action.checked=action.checked??false;action.button=button;action.mark=mark;
    if(action.checkable){button.setAttribute('role','menuitemcheckbox');refreshAction(action);}
    button.addEventListener('click',()=>{if(closed)return;menuBar.close();if(action.checkable){action.checked=!action.checked;refreshAction(action);}trigger(name);});popup.append(button);
  }
  parent.append(details);
}
function refreshAction(a) {a.mark.textContent=a.checked?'✓':'';a.button.setAttribute('aria-checked',String(a.checked));}
async function image(path,kind) {
  try {
    const response=await fetch('app/'+path);if(!response.ok)throw new Error();
    if(path.toLowerCase().endsWith('.png'))return await decodePNG(await response.arrayBuffer());
    const blob=await response.blob(),url=URL.createObjectURL(blob);
    try {
      const im=new Image();im.src=url;await im.decode();const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);return ctx.getImageData(0,0,im.width,im.height);
    }finally{URL.revokeObjectURL(url);}
  }catch {throw new Error('Could not load '+kind+': "'+path+'"');}
}
function setUVMode() {rwidget.setUVMode(!value('gbUVMode')?0:value('rbRandom')?1:value('rbNoise')?2:3);}
function setReliefMode() {rwidget.setReliefMode(!value('gbRelief')?0:value('rbNoiseRelief')?1:2);}
function syncAnimation() {
  const active=!closed&&!pendingImages&&!$('save').open&&actions.action_Animation.checked;
  if(active!==rwidget.animMode)rwidget.setAnimationMode(active);
}
function resize() {
  if(closed)return;const rect=$('view').getBoundingClientRect();rwidget.resizeGL(Math.max(1,Math.floor(rect.width)),Math.max(1,Math.floor(rect.height)));rwidget.update();
}
function bind() {
  const setters={cbObjRotate:'setObjRotate',gbObjWire:'setObjWire',cbObjTransp:'setObjTransp',hsObjScale:'setObjScale',cbAsFeedback:'setObjAsFeedback',hsObjAmount:'setObjAmount',hsObjWireBrightness:'setObjWireBrightness',cbObjAligned:'setObjAligned',rbObjWireGradient:'setObjWireGradient',hsObjWireWidth:'setObjWireWidth',hsObjAlpha:'setObjAlpha',hsObjWireAlpha:'setObjWireAlpha',cbTransp:'setTransp',cbPlaneWire:'setPlaneWire',hsHeight:'setReliefHeight',hsScale:'setScale',hsWireBrightness:'setWireBrightness',hsDepth:'setDepth',cbPlaneQuadratic:'setPlaneQuadratic',hsRandAlpha:'setUVAlpha',hsSamples:'setSamples',hsNoiseSize:'setNoiseSize',hsUVNoiseSize:'setUVNoiseSize'};
  for(const [id,method]of Object.entries(setters))widgets[id].addEventListener(widgets[id].type==='range'?'input':'change',()=>{if(!closed)rwidget[method](value(id));});
  widgets.rbObjWireGray.addEventListener('change',()=>rwidget.setObjWireGradient(false));
  for(const id of ['gbUVMode','rbRandom','rbNoise','rbDet'])widgets[id].addEventListener(id==='gbUVMode'?'change':'click',setUVMode);
  for(const id of ['gbRelief','rbNoiseRelief','rbHeightmap'])widgets[id].addEventListener(id==='gbRelief'?'change':'click',setReliefMode);
  widgets.cObjTypes.addEventListener('change',()=>rwidget.setObjType(value('cObjTypes')));
  for(const id of ['rbHeightmap','rbNoiseRelief'])widgets[id].addEventListener('change',()=>widgets.cHeightmaps.disabled=!value('rbHeightmap'));
  for(const id of ['rbObjWireGradient','rbObjWireGray'])widgets[id].addEventListener('change',()=>widgets.cObjWireGradients.disabled=!value('rbObjWireGradient'));
  // Qt's activated(int) signals load images in event order, before rendering the next event.
  let loads=Promise.resolve();
  for(const id of ['cObjGradients','cObjWireGradients','cHeightmaps'])widgets[id].addEventListener('change',()=>{
    const index=widgets[id].selectedIndex;
    pendingImages++;syncAnimation();
    loads=loads.then(async()=>{
      if(id==='cHeightmaps')rwidget.setHeightmapImage(await image('heightmaps/'+manifest.heightmaps[index],'heightmap'));
      else rwidget[id==='cObjGradients'?'setObjGradientImage':'setObjWireGradientImage'](await image('gradients/'+manifest.gradients[index],'gradient'));
    }).catch(fatal).finally(()=>{pendingImages--;syncAnimation();});
  });
  // The constructor initializes these explicitly; alpha sliders/UV strength are deliberately omitted.
  for(const id of ['hsObjScale','cbObjRotate','cbObjTransp','rbObjWireGradient','gbObjWire','cbAsFeedback','hsObjAmount','hsObjWireBrightness','cbObjAligned','hsObjWireWidth','hsScale','hsSamples','hsHeight','hsWireBrightness','cbPlaneWire','cbTransp','hsDepth','cbPlaneQuadratic','hsNoiseSize'])rwidget[setters[id]](value(id));
  rwidget.setUVNoiseSize(value('hsNoiseSize'));rwidget.setObjMode(false);rwidget.setObjType(0);
  rwidget.setDebugMode(actions.action_Debug_Text.checked);rwidget.setClearBuffer(actions.actionClear_Buffer.checked);
  rwidget.setAlphaChannel(actions.actionAlphaChannel.checked);rwidget.setMultisampling(actions.action_Multisampling.checked);rwidget.setQuadraticSize(actions.actionQuadratic_Size.checked);
  setUVMode();setReliefMode();rwidget.setFeedbackMode(0);
  widgets.cHeightmaps.disabled=!value('rbHeightmap');widgets.cObjWireGradients.disabled=!value('rbObjWireGradient');
}
const about='QTfeedback is released under GNU/GPL License v2.1,\nbut you can do what you want with your images created by QTfeedback.\nYou can look for updates on:\nhttps://sourceforge.net/projects/qtfeedback/files/\n\nFor further informations read the README.txt.\n\nIf you have found bugs, you can use the bug tracker\nhttps://sourceforge.net/projects/qtfeedback\nor you can just leave me a message:\nwmatthias (at) users.sourceforge.net\n\nNoise algorithm is done by libnoise library:\nhttp://libnoise.sourceforge.net\n\nHave fun...';
function trigger(name) {
  const methods={action_Debug_Text:'setDebugMode',actionQuadratic_Size:'setQuadraticSize',actionClear_Buffer:'setClearBuffer',actionAlphaChannel:'setAlphaChannel',action_Multisampling:'setMultisampling'};
  if(methods[name]){rwidget[methods[name]](actions[name].checked);return;}
  switch(name) {
    case 'action_Exit':rwidget.setAnimationMode(false);closed=true;$('window').hidden=true;break;
    case 'action_Reset_View':rwidget.resetView();break;
    case 'actionSimple':rwidget.setFeedbackMode(0);break;
    case 'actionMode_1':rwidget.setFeedbackMode(1);break;
    case 'actionMode_2':rwidget.setFeedbackMode(2);break;
    case 'action_About':message('QTfeedback v1.3',about);break;
    case 'action_Animation':syncAnimation();break;
    case 'action_Quick_Screenshot': {
      const snapshot=rwidget.gl.grabFrameBuffer();
      screenshots=screenshots.then(()=>quickScreenshot(snapshot)).catch(fatal);break;
    }
    case 'action_Save_Screenshot':$('filename').value='';$('save').showModal();syncAnimation();$('filename').focus();break;
  }
}
function screenshotSuffix(filename) {
  const dot=filename.lastIndexOf('.');
  return dot<0?'':filename.slice(dot).toLowerCase();
}
async function downloadScreenshot(filename,quality,persist=false,pixels=rwidget.gl.grabFrameBuffer()) {
  // grabFrameBuffer(false) returns opaque RGB, including when AlphaChannel is selected.
  const blob=screenshotBlob(pixels,screenshotSuffix(filename),quality);
  if(!blob)return;
  if(persist)await storeScreenshot(filename,blob);
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function database() {return new Promise((resolve,reject)=>{const request=indexedDB.open('QTfeedback-screenshots',1);request.onupgradeneeded=()=>request.result.createObjectStore('screenshots');request.onerror=()=>reject(request.error);request.onsuccess=()=>resolve(request.result);});}
async function storeScreenshot(filename,blob) {
  const db=await database();try {await new Promise((resolve,reject)=>{const t=db.transaction('screenshots','readwrite');t.objectStore('screenshots').put(blob,filename);t.oncomplete=resolve;t.onerror=()=>reject(t.error);});}finally{db.close();}
}
async function screenshotExists(filename) {
  if(manifest.screenshots.includes(filename))return true;
  const db=await database();try{return await new Promise((resolve,reject)=>{const q=db.transaction('screenshots').objectStore('screenshots').count(filename);q.onsuccess=()=>resolve(q.result>0);q.onerror=()=>reject(q.error);});}finally{db.close();}
}
async function quickScreenshot(snapshot) {
  while(await screenshotExists(rwidget.screenshotCounter+'.jpg'))rwidget.screenshotCounter++;
  const name=rwidget.screenshotCounter+'.jpg';await downloadScreenshot(name,80,true,snapshot);rwidget.screenshotText=name+' saved.';rwidget.screenshotCounter++;
}
$('save-form').addEventListener('submit',e=>{
  e.preventDefault();
  const edit=$('filename'),draft=edit.value.trim();
  const quoted=draft.startsWith('"')&&draft.endsWith('"');
  const path=quoted?draft.slice(1,-1):draft;
  const name=path.split(/[\\/]/).at(-1);
  if(!name)return;
  if(/[<>:"|]/.test(name)){
    edit.value=name;
    message('Save Image ...',name+'\nThe file name is not valid.');
    return;
  }
  if(/[?*]/.test(name)){
    edit.value=path===name?name:'';
    edit.focus();
    return;
  }
  const suffix=screenshotSuffix(name);
  const filename=quoted||suffix==='.xpm'||hasWindowsSaveSuffix(suffix)?name:name+'.png';
  $('save').close();
  downloadScreenshot(filename,85).catch(fatal);
});
$('save').addEventListener('close',syncAnimation);
$('save-cancel').addEventListener('click',()=>$('save').close());
document.addEventListener('keydown',e=>{
  if(closed||$('message').open||$('save').open)return;
  if(menuBar?.handleKey(e)){e.preventDefault();return;}
  for(const action of Object.values(actions))if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&action.shortcut===(e.key==='Escape'?'Esc':e.key)){e.preventDefault();action.button.click();return;}
  if(e.key==='Shift') {
    objMode=!objMode;rwidget.setObjMode(objMode);
    $('status').textContent=objMode?(value('hsObjAmount')>1?'ObjectMode: Use Mouse Buttons to rotate, move or spread out...':'ObjectMode: Use Mid Mouse Button or M + LeftMouseButton to move...'):'Use Shift-Key to switch in Object Mode. Use M + Left Mouse Button to move.';
  }
  if(e.key.toUpperCase()==='M')rwidget.setMidKey(true);
});
document.addEventListener('keyup',()=>rwidget?.setMidKey(false));
try {
  const responses=await Promise.all([fetch('port/ui.json'),fetch('port/manifest.json')]);[ui,manifest]=await Promise.all(responses.map(r=>r.json()));
  for(const a of ui.children.filter(c=>c.class===undefined))actions[a.name]=a;
  const menubar=ui.children.find(c=>c.name==='menubar');for(const menu of menubar.children)buildMenu(menu,$('menubar'));
  menuBar=bindMenuBar($('menubar'));
  for(const [dock,target]of [['dwSettings','feedback'],['dockWidget','objects']]) {
    const content=ui.children.find(c=>c.name===dock).children[0],group=content.children[0];const host=document.createElement('div');host.style.cssText='position:absolute;inset:21px 0 0';$(target).append(host);buildWidget(group,host);
  }
  for(const [id,list]of [['cObjTypes',['Quad','Disk']],['cObjGradients',manifest.gradients],['cObjWireGradients',manifest.gradients],['cHeightmaps',manifest.heightmaps]])for(const [i,text]of list.entries())widgets[id].add(new Option(text,String(i)));
  if(!manifest.gradients.length)throw new Error('No Gradients in gradients/ found.');if(!manifest.heightmaps.length)throw new Error('No Heightmaps in heightmaps/ found.');
  rwidget=new RenderWidget($('render'));rwidget.onError=fatal;
  rwidget.setHeightmapImage(await image('heightmaps/'+manifest.heightmaps[0],'heightmap'));
  const gradient=await image('gradients/'+manifest.gradients[0],'gradient');rwidget.setObjGradientImage(gradient);rwidget.setObjWireGradientImage(gradient);
  bind();resize();new ResizeObserver(resize).observe($('view'));rwidget.start();
  window.qtfeedback={rwidget,widgets,actions,manifest,trigger,downloadScreenshot};document.documentElement.dataset.ready='true';
}catch(error){fatal(error);}
