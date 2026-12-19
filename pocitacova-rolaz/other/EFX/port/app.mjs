import {EfxImage,BitmapStreamError} from './image.mjs';
import {decodePicture,encodePicture,pictureAccept,pictureFormats,pictureType} from './picture-file.mjs';
import {ImageClipboard} from './clipboard.mjs';
import {createFilterGrid} from './filter-grid.mjs';
import {decodeFilterPreset,encodeFilterPreset,parseFilterInteger} from './filter-preset.mjs';
import {decodeProfilePreset,encodeProfilePreset,readFirstProfileSection,updateProfilePreset,writeProfileSection} from './profile-preset.mjs';
import {DelphiRandom,StrToInt,div,matrixNumber} from './numeric.mjs';
import {applyEffect} from './effects.mjs';
import {createGenerator} from './generators.mjs';
import {showGenerator,closeGenerator,setGeneratorVisibility} from './generator-form.mjs';
import {combine,combineMasked} from './combine.mjs';
import {showHelp} from './help.mjs';
import {newCommand,commandIteration,encodeGST,decodeGST,CommandPresetError} from './command.mjs';
import {configureCommandKeys} from './command-keys.mjs';
import {bindPictureViewport} from './picture-viewport.mjs';
import {hasWindowsSaveSuffix,resolveWindowsSaveFilename,windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';
import {el,caption,dialog,message,menu,renderForm,setValue,value,checked,enabled,draggable} from './ui.mjs';
const resources=await fetch(new URL('./resources.json',import.meta.url)).then(r=>r.json());
resources.recovered=await fetch(new URL('./recovered.json',import.meta.url)).then(r=>r.json());
const {forms,operations}=resources,desktop=document.querySelector('#desktop'),rng=new DelphiRandom();rng.Randomize();
const statusHint=document.querySelector('#hint'),statusPosition=document.querySelector('#position'),toolbar=document.querySelector('#toolbar');
let statusPicture=null;
const docs=[],clipboard=new ImageClipboard();let active=null,maximized=null,serial=0,documentId=0,commandImageOrder=0,z=5,command=null,dropPreview=null;
const pictureHandles=new WeakMap();
let releasedDragWithRightHeld=false;
const settings={barAction:0,fixed:true,overrideSingularities:true};
const getNode=(root,name)=>root.name===name?root:root.children.map(c=>getNode(c,name)).find(Boolean);
const transformMenu=getNode(forms.TMDICHILD,'TransformSubMenu');
const transformPopup=getNode(forms.TMDICHILD,'PopupMenu1');
const transformGroups=new Set([...transformMenu.children,...transformPopup.children]);
const safe=fn=>(...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>message(e.message));
function inherit(base,extension){
  const out=structuredClone(base);Object.assign(out.props,extension.props);out.name=extension.name;out.type=extension.type;
  for(const child of extension.children){const old=out.children.find(c=>c.name===child.name);if(old)Object.assign(old.props,child.props);else out.children.push(structuredClone(child));}return out;
}
const xyForm=inherit(forms.TXVALFORM,forms.TXYVALFORM),xyzForm=inherit(xyForm,forms.TXYZVALFORM);
const parameterFocus=new Map();
async function parameters(title,params,{commitOnCancel=false,linkOnCheck=false}={}){
  return new Promise(resolve=>{
    const def=structuredClone(params.length===3?xyzForm:params.length===2?xyForm:forms.TXVALFORM);
    const d=dialog(title,def.props.ClientWidth??178,def.props.ClientHeight);let finished=false,controls,lastEdited=params.length-1;
    let activeControl=null;
    const finish=v=>{
      if(finished)return;
      finished=true;
      if(activeControl)parameterFocus.set(def.type,activeControl);
      d.close();resolve(v);
    };
    const sliderValues=()=>params.map((_,i)=>Number(value(controls,'TrackBar'+(i+1))));
    const linkValues=(i,number)=>{
      let changed=false;
      for(let j=0;j<params.length;j++)if(j!==i){
        const v=Math.max(params[j].min,Math.min(params[j].max,number));
        changed ||= value(controls,'Edit'+(j+1))!==String(v);
        setValue(controls,'Edit'+(j+1),v);setValue(controls,'TrackBar'+(j+1),v);
      }
      return changed;
    };
    const cancel=()=>finish(commitOnCancel?sliderValues():null);
    const close=d.box.querySelector('.titlebar button');
    close.tabIndex=-1;
    close.onclick=cancel;
    controls=renderForm(def,d.body,safe((node,event)=>{
      const name=node.name;
      if(event==='click'&&node.props.Kind==='bkCancel')return cancel();
      if(event==='click'&&node.props.Kind==='bkOK')return finish(sliderValues());
      if(linkOnCheck&&name==='CheckBoxSame'&&event==='click'&&checked(controls,name)){
        // A changed peer's valid edit re-enables OK. The source text is left alone.
        if(linkValues(lastEdited,sliderValues()[lastEdited]))enabled(controls,'BitBtnOK',true);
        return;
      }
      let m=name.match(/^(TrackBar|Edit)(\d)$/);if(!m||event!=='change')return;
      const i=Number(m[2])-1;if(i>=params.length)return;
      lastEdited=i;
      let parsed;
      try{parsed=StrToInt(value(controls,name));}
      catch{enabled(controls,'BitBtnOK',false);return;}
      const number=Math.max(params[i].min,Math.min(params[i].max,parsed));
      if(m[1]==='TrackBar'){
        const edit=controls.get('Edit'+(i+1)).querySelector('input');
        edit.value=number;
        edit.setSelectionRange(0,0);
      }
      setValue(controls,'TrackBar'+(i+1),number);
      if(checked(controls,'CheckBoxSame'))linkValues(i,number);
      // Delphi enables OK from the last edited control, not a validation pass over every edit.
      enabled(controls,'BitBtnOK',parsed===number);
    }));
    for(const [i,p]of params.entries()){
      const n=i+1,range=controls.get('TrackBar'+n).querySelector('input');range.min=p.min;range.max=p.max;range.value=p.value;
      setValue(controls,'Edit'+n,p.value);setValue(controls,'Label'+(i*3+1),p.min);setValue(controls,'Label'+(i*3+2),p.max);setValue(controls,'Label'+(i*3+3),p.label);
      controls.get('Edit'+n).querySelector('input').setSelectionRange(0,0);
      const {PageSize=1,LineSize=1}=controls.get('TrackBar'+n)._node.props;
      const move=next=>{
        const before=range.valueAsNumber;
        range.value=Math.max(p.min,Math.min(p.max,next));
        if(range.valueAsNumber!==before)range.dispatchEvent(new Event('input',{bubbles:true}));
      };
      range.addEventListener('keydown',event=>{
        if(event.altKey||event.ctrlKey||event.metaKey)return;
        const delta={ArrowLeft:-LineSize,ArrowUp:-LineSize,ArrowRight:LineSize,ArrowDown:LineSize,
          PageUp:-PageSize,PageDown:PageSize}[event.key];
        if(delta===undefined&&event.key!=='Home'&&event.key!=='End')return;
        event.preventDefault();
        move(event.key==='Home'?p.min:event.key==='End'?p.max:range.valueAsNumber+delta);
      });
      range.classList.add('parameter-track');
      // The Windows thumb travels between centers inset 12px and 15px.
      // Keep the grab offset from the integral center through the drag.
      const thumbHalf=6,first=12,lastInset=15;
      const cursor=event=>{
        const box=range.getBoundingClientRect();
        return {x:Math.round(event.clientX-box.left),width:box.width,
          inside:event.clientY>=box.top&&event.clientY<box.bottom};
      };
      const travel=width=>Math.max(1,width-first-lastInset);
      const thumbCenter=width=>first+Math.round(
        (range.valueAsNumber-p.min)*travel(width)/(p.max-p.min||1));
      const railSide=({x,width,inside})=>{
        if(!inside||x<0||x>=width)return 0;
        const offset=x-thumbCenter(width);
        return Math.abs(offset)>thumbHalf?Math.sign(offset):0;
      };
      let held=null,repeater;
      const stop=()=>{held=null;clearInterval(repeater);};
      const pageStep=()=>move(range.valueAsNumber+held.direction*PageSize);
      range.addEventListener('pointerdown',event=>{
        if(event.button!==0||held)return;
        event.preventDefault();
        range.focus();
        range.setPointerCapture(event.pointerId);
        const point=cursor(event),direction=railSide(point);
        held={id:event.pointerId,point,direction,grab:point.x-thumbCenter(point.width)};
        if(!direction)return;
        pageStep();
        repeater=setInterval(()=>{
          if(!range.isConnected){stop();return;}
          if(railSide(held.point)===held.direction)pageStep();
        },500);
      });
      range.addEventListener('pointermove',event=>{
        if(held?.id!==event.pointerId)return;
        const point=cursor(event);
        if(held.direction){
          const wasOnRail=railSide(held.point)===held.direction;
          held.point=point;
          // Returning to the original side pages immediately, without resetting the timer.
          if(!wasOnRail&&railSide(point)===held.direction)pageStep();
        }else if(point.x!==held.point.x){
          held.point=point;
          move(p.min+Math.round((point.x-held.grab-first)*(p.max-p.min)/travel(point.width)));
        }
      });
      for(const type of ['pointerup','pointercancel','lostpointercapture'])
        range.addEventListener(type,event=>{if(held?.id===event.pointerId)stop();});
    }
    const tabOrder=def.children.filter(n=>Number.isInteger(n.props.TabOrder)&&n.props.TabStop!==false)
      .sort((a,b)=>a.props.TabOrder-b.props.TabOrder).flatMap(n=>{
        const host=controls.get(n.name),control=host?.querySelector('input,button');
        return control&&!host.hidden?[{name:n.name,control}]:[];
      });
    const focus=(entry,select=true)=>{
      entry.control.focus();
      if(entry.control.type==='text'){
        if(select)entry.control.select();
        else entry.control.setSelectionRange(0,0);
      }
    };
    d.box.addEventListener('focusin',event=>{
      const entry=tabOrder.find(item=>item.control===event.target);
      if(entry)activeControl=entry.name;
    });
    d.box.addEventListener('keydown',event=>{
      if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.key==='Escape'){
        event.preventDefault();event.stopPropagation();cancel();
      }else if(event.key==='Enter'&&!event.target.closest('button')){
        event.preventDefault();event.stopPropagation();
        controls.get('BitBtnOK').querySelector('button').click();
      }else if(event.key==='Tab'){
        const available=tabOrder.filter(item=>!item.control.disabled);
        if(!available.length)return;
        const current=available.findIndex(item=>item.control===event.target);
        const next=current<0?(event.shiftKey?available.length-1:0):
          (current+(event.shiftKey?-1:1)+available.length)%available.length;
        event.preventDefault();event.stopPropagation();
        focus(available[next]);
      }
    });
    const previous=tabOrder.find(item=>item.name===parameterFocus.get(def.type)&&!item.control.disabled);
    focus(previous??tabOrder.find(item=>item.name==='Edit1'),!previous);
  });
}
const numeric=(min,max,value,label)=>({min,max,value,label});
let filterDraft={size:3,coefficient:'1',bias:'0',cells:Array(9).fill('0'),cell:[0,0],focus:'EditCoef'};
const matrixState=Array(12).fill(0),matrixText=Array(12).fill('');
const matrixFileCells=[0,1,2,4,5,6,8,9,10,3,7,11];
const matrixSection='Color transformation matrix';
const matrixFileKey=i=>`H${div(i,4)+1}-${i%4+1}`;
let matrixFocus='Edit1';
const decimalSeparator=new Intl.NumberFormat(navigator.language).formatToParts(1.5)
  .find(part=>part.type==='decimal')?.value??'.';
function editMatrixCell(i,text){
  matrixText[i]=text;
  // Blank or malformed drafts leave the last numeric coefficient in use.
  const parsed=matrixNumber(text,decimalSeparator);
  if(parsed!==undefined)matrixState[i]=parsed;
}
function download(bytes,name,type='application/octet-stream'){
  const blob=new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=el('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const presetSaveNames=new Map();
const openedPresets=new Map();
async function saveStoredPreset(dialogName,contents,previous=presetSaveNames.get(dialogName)??''){
  const {Title,Filter}=getNode(forms.TDM,dialogName).props;
  const suffix=Filter.split('|')[1].slice(1);
  const previousSuffix=windowsFileExtension(previous);
  const matching=previousSuffix===suffix;
  const initial=matching||previousSuffix==='.txt'||hasWindowsSaveSuffix(previousSuffix)
    ?previous.slice(0,-previousSuffix.length):previous;
  const defaultSuffix=matching?previous.slice(-suffix.length):suffix;
  const target=await filename(Title,initial,{fileKeys:true,chooseName:async(draft,input)=>{
    const picker=resolveWindowsSaveFilename(draft,defaultSuffix,[suffix,'.txt']);
    if(!picker)return null;
    const key='EFX:'+picker;
    const existing=Object.keys(localStorage).find(name=>name.toLowerCase()===key.toLowerCase());
    const opened=openedPresets.get(picker.toLowerCase());
    const output=opened?.name??existing?.slice(4)??picker;
    if((existing||opened)&&await message(output+' already exists.\nDo you want to replace it?',
      'Confirm Save As',['Yes','No'],{defaultChoice:'No',escapeChoice:'No'})!=='Yes'){
      input.value=picker;
      input.select();
      return null;
    }
    return {output,key:existing??'EFX:'+output,opened};
  }});
  if(!target)return null;
  let {bytes,text}=contents();
  if(target.opened){
    text=updateProfilePreset(target.opened.text,text);
    bytes=encodeProfilePreset(text);
    target.opened.text=text;
  }
  download(bytes,target.output);
  localStorage.setItem(target.key,text);
  presetSaveNames.set(dialogName,target.output);
  return target.output;
}
async function chooseSettings(accept){
  return new Promise(resolve=>{
    const input=document.querySelector('#open-settings');input.accept=accept;input.value='';input.onchange=()=>resolve(input.files[0]??null);input.oncancel=()=>resolve(null);input.click();
  });
}
const presetLoadNames=new Map();
async function chooseStoredSettings(dialogName,label){
  const {Title,Filter}=getNode(forms.TDM,dialogName).props;
  const [filterLabel,filterPattern]=Filter.split('|');
  const suffix=filterPattern.slice(1).toLowerCase();
  const prefix='EFX:';
  const remember=dialogName!=='OpenGenDialog';
  const acceptName=name=>{
    if(remember)presetLoadNames.set(dialogName,name);
  };
  const saved=Object.keys(localStorage)
    .filter(key=>key.startsWith(prefix))
    .map(key=>key.slice(prefix.length))
    .sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'}));
  const readFile=async()=>{
    const file=await chooseSettings('');
    if(!file)return null;
    const text=decodeProfilePreset(await file.arrayBuffer());
    acceptName(file.name);
    const preset={name:file.name,text};
    openedPresets.set(file.name.toLowerCase(),preset);
    return preset;
  };
  if(!saved.length)return readFile();
  const choice=await new Promise(resolve=>{
    const d=dialog(Title,360,228);
    const list=el('select',{size:'6','aria-label':label,
      style:{position:'absolute',inset:'12px 12px auto',width:'336px',height:'114px'}});
    const typed=el('input',{type:'text','aria-label':'File name',
      style:{position:'absolute',inset:'132px 12px auto',width:'336px'}});
    const format=el('select',{'aria-label':'Files of type',
      style:{position:'absolute',inset:'159px 12px auto',width:'336px'}});
    format.append(el('option',{},filterLabel));
    const previous=presetLoadNames.get(dialogName)??'';
    const extension=windowsFileExtension(previous);
    const initial=extension?previous.slice(0,-extension.length):previous;
    typed.value=initial;
    const listNames=names=>{
      list.replaceChildren(...names.map(name=>el('option',{value:name},name)));
      list.selectedIndex=-1;
    };
    listNames(saved.filter(name=>name.toLowerCase().endsWith(suffix)));
    list.onchange=()=>{typed.value=list.value;};
    const actions=el('div',{class:'message-buttons',style:{position:'absolute',right:'0',bottom:'0'}});
    const finish=value=>{d.close();resolve(value);};
    let warning=false;
    const open=async()=>{
      if(warning)return;
      const draft=typed.value.trim();
      if(!draft)return;
      const quoted=draft.startsWith('"')&&draft.endsWith('"');
      const name=quoted?draft.slice(1,-1):draft;
      if(!name)return;
      if(!quoted&&/[*?]/.test(name)){
        const pattern=name.replace(/[.+^${}()|[\]\\]/g,'\\$&').replaceAll('*','.*').replaceAll('?','.');
        const match=new RegExp('^'+pattern+'$','i');
        listNames(saved.filter(candidate=>match.test(candidate)));
        typed.value=initial;
        typed.focus();typed.select();
        return;
      }
      const find=key=>saved.find(candidate=>candidate.toLowerCase()===key.toLowerCase());
      const implied=name+(!quoted&&!windowsFileExtension(name)?suffix:'');
      const resolved=find(name)??find(implied);
      if(resolved){finish(resolved);return;}
      warning=true;
      try{await message(name+'\nFile not found.\nCheck the file name and try again.',Title);}
      finally{warning=false;typed.focus();typed.select();}
    };
    for(const [label,action] of [['Open',open],['Browse…',()=>finish(true)],['Cancel',()=>finish(null)]]){
      const button=el('button',{},label);button.onclick=action;actions.append(button);
    }
    d.box.querySelector('.titlebar button').onclick=()=>finish(null);
    list.ondblclick=()=>{if(list.value)finish(list.value);};
    d.box.addEventListener('keydown',event=>{
      if(event.key!=='Escape'&&(event.key!=='Enter'||event.target!==list&&event.target!==typed))return;
      event.preventDefault();event.stopPropagation();
      if(event.key==='Escape')finish(null);
      else if(event.target===list&&list.value)finish(list.value);
      else open();
    });
    d.body.append(list,typed,format,actions);
    typed.focus();typed.select();
  });
  if(choice===true)return readFile();
  if(!choice)return null;
  const text=localStorage.getItem(prefix+choice);
  if(text===null)return null;
  acceptName(choice);
  return {name:choice,text};
}
async function matrixDialog(isFilter){
  return new Promise(resolve=>{
    const def=forms[isFilter?'TFILTERFORM':'TBHSFORM'],d=dialog(def.props.Caption,def.props.ClientWidth,def.props.ClientHeight+22);
    const menus=getNode(def,'MainMenu'),nav=el('nav');d.body.append(nav);const content=el('div',{class:'form-body',style:{top:'22px',height:def.props.ClientHeight+'px'}});d.body.append(content);
    let controls,filterGrid,size=isFilter?filterDraft.size:0,lastEditor=isFilter?filterDraft.focus:matrixFocus;
    const gridValues=()=>filterGrid.values();
    const finish=v=>{
      if(isFilter)filterDraft={size,coefficient:value(controls,'EditCoef'),bias:value(controls,'EditBias'),cells:gridValues(),cell:filterGrid.position(),focus:lastEditor};
      else matrixFocus=lastEditor;
      d.close();resolve(v);
    };
    d.box.querySelector('.titlebar button').onclick=()=>finish(null);
    const read=()=>{
      if(!isFilter)return matrixState.slice();
      let coefficient,bias,weights;
      try{coefficient=parseFilterInteger(value(controls,'EditCoef'));}catch{throw Error('Coefficient must be an integer number.');}
      try{bias=parseFilterInteger(value(controls,'EditBias'));}catch{throw Error('Bias must be an integer number.');}
      // Delphi reads the grid by column first, for both the kernel and Hcolumn-row settings.
      const cells=gridValues();
      try{weights=cells.map((_,i)=>parseFilterInteger(cells[(i%size)*size+div(i,size)]));}catch{throw Error('All field members must be an integer number.');}
      return {size,coefficient:coefficient&255,bias:bias&255,weights};
    };
    const grid=(cells,keepFocus=false)=>{
      filterGrid.reset(size,cells,keepFocus);
      const tabSet=controls.get('TabSet'),index=(size-3)/2;tabSet.dataset.index=index;
      tabSet.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('selected',i===index));
    };
    const presetLabel=isFilter?'user defined filter':'color transformation matrix';
    const focusField=name=>{
      const input=controls.get(name).querySelector('input');input.focus();input.select();
    };
    const formStop=name=>controls.get(name)?.querySelector('input,button');
    const focusStop=stop=>{stop.focus();if(stop.matches('input'))stop.select();};
    const focusEditor=()=>lastEditor==='StringGrid'?filterGrid.focus():focusStop(formStop(lastEditor));
    const fileAction=safe(async action=>{
      // The Windows file chooser temporarily takes focus without changing
      // the matrix editor's selection. Reopening the matrix itself selects all.
      const stop=isFilter?null:formStop(lastEditor);
      const selection=stop?.matches('input')?[stop.selectionStart,stop.selectionEnd,stop.selectionDirection]:null;
      const restoreEditor=()=>{
        if(!stop){focusEditor();return;}
        stop.focus();
        if(selection)stop.setSelectionRange(...selection);
      };
      if(action==='Save1'){
        let text;
        if(isFilter)text=encodeFilterPreset({size,coefficient:value(controls,'EditCoef'),bias:value(controls,'EditBias'),cells:gridValues()});
        else text=writeProfileSection(matrixSection,matrixFileCells.map(i=>[matrixFileKey(i),matrixText[i]]));
        await saveStoredPreset(isFilter?'SaveFilterDialog':'SaveCTMDialog',()=>{
          const bytes=encodeProfilePreset(text);
          return {bytes,text:decodeProfilePreset(bytes)};
        });
        restoreEditor();
      }else{
        const preset=await chooseStoredSettings(isFilter?'OpenFilterDialog':'OpenCTMDialog','Saved '+presetLabel+' presets');
        restoreEditor();
        if(!preset)return;
        if(isFilter){
          let data;
          try{data=decodeFilterPreset(preset.text);}
          catch(error){await message(error.message,'EFX');restoreEditor();return;}
          size=data.size;
          setValue(controls,'EditCoef',data.coefficient);setValue(controls,'EditBias',data.bias);
          grid(data.cells);focusEditor();
        }else{
          const data=readFirstProfileSection(preset.text,matrixSection.toLowerCase());
          for(const i of matrixFileCells){
            const text=data.get(matrixFileKey(i).toLowerCase());
            if(text===undefined)continue; // An omitted field leaves the draft and coefficient alone.
            editMatrixCell(i,text);setValue(controls,'Edit'+(i+1),text);
          }
        }
      }
    });
    nav.append(menu(menus.children,node=>fileAction(node.name)));
    d.box.addEventListener('keydown',e=>{
      if(!e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
      const key=e.key.toLowerCase();
      if(key!=='s'&&key!=='l')return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)fileAction(key==='s'?'Save1':'Load1');
    });
    controls=renderForm(def,content,safe(async(node,event,box)=>{
      if(event==='click'&&(node.props.Kind==='bkCancel'))return finish(null);
      if(event==='click'&&(node.props.Kind==='bkOK'||node.name==='BitBtnOK')){
        try{return finish(read());}catch(error){await message(error.message,isFilter?'EFX':undefined);focusEditor();return;}
      }
      if(!isFilter&&event==='change'&&/^Edit\d+$/.test(node.name))editMatrixCell(Number(node.name.slice(4))-1,value(controls,node.name));
      if(node.name==='TabSet'&&event==='change'){const dimension=Number(box.dataset.index)*2+3;if(dimension!==size){size=dimension;grid(undefined,true);}}
    }));
    if(isFilter){
      filterGrid=createFilterGrid(controls.get('StringGrid'),{leave:reverse=>focusField(reverse?'EditCoef':'EditBias'),cancel:()=>finish(null)},filterDraft.cell);
      setValue(controls,'EditCoef',filterDraft.coefficient);setValue(controls,'EditBias',filterDraft.bias);grid(filterDraft.cells);
      controls.get('TabSet').querySelectorAll('button').forEach(button=>{
        button.tabIndex=-1;
        // A Delphi TTabSet changes the dimension without taking focus.
        button.addEventListener('mousedown',event=>event.preventDefault());
      });
      content.addEventListener('focusin',event=>{
        if(!event.target.matches('input,textarea'))return;
        const name=event.target.closest('.control')?.dataset.name;
        if(['EditCoef','EditBias','StringGrid'].includes(name))lastEditor=name;
      });
      d.box.addEventListener('keydown',e=>{
        if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
        // The native grid owns its editing keys. The numeric fields instead
        // route Return/Escape through the dialog's real OK/Cancel handlers.
        if(!e.target.matches('[data-name="EditCoef"] input,[data-name="EditBias"] input'))return;
        const field=e.target.closest('.control').dataset.name;
        if(e.key==='Tab'&&(field==='EditCoef'&&!e.shiftKey||field==='EditBias'&&e.shiftKey)){
          e.preventDefault();e.stopPropagation();filterGrid.focus();return;
        }
        const action=e.key==='Enter'?'BitBtnOK':e.key==='Escape'?'BitBtnCancel':null;
        if(action){
          e.preventDefault();e.stopPropagation();
          if(!e.repeat)controls.get(action).querySelector('button').click();
        }
      });
    }else{
      for(let i=0;i<12;i++)setValue(controls,'Edit'+(i+1),matrixText[i]);
      // The DFM streams the three offset fields after the weights, but
      // its TabOrder puts each offset at the end of its own row.
      const tabStops=[...controls].filter(([,box])=>!box.hidden&&Number.isInteger(box._node.props.TabOrder))
        .sort(([,a],[,b])=>a._node.props.TabOrder-b._node.props.TabOrder)
        .map(([name])=>formStop(name)).filter(stop=>stop&&!stop.disabled);
      content.addEventListener('focusin',event=>{
        if(tabStops.includes(event.target))lastEditor=event.target.closest('.control').dataset.name;
      });
      d.box.addEventListener('keydown',e=>{
        if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
        const index=tabStops.indexOf(e.target);
        if(index<0)return;
        if(e.key==='Tab'){
          e.preventDefault();e.stopPropagation();
          focusStop(tabStops[(index+(e.shiftKey?-1:1)+tabStops.length)%tabStops.length]);
          return;
        }
        // Leave Enter and Space on a focused button to the browser. Enter
        // from an edit uses the original default OK button.
        const button=e.key==='Escape'?'BitBtn2':e.key==='Enter'&&e.target.matches('input')?'BitBtn1':null;
        if(button){
          e.preventDefault();e.stopPropagation();
          if(!e.repeat)formStop(button).click();
        }
      });
    }
    focusEditor();
  });
}
const negativeChannels=['RED','GREEN','BLUE'];
let negativeDraft=[false,false,false];
let negativeFocus=0;
async function rgbDialog(){
  return new Promise(resolve=>{
    const def=forms.TRGBFORM,d=dialog(def.props.Caption,def.props.ClientWidth,def.props.ClientHeight);
    d.box.setAttribute('aria-modal','true');
    const finish=accepted=>{
      negativeDraft=negativeChannels.map(c=>checked(controls,'CheckBox'+c));
      d.close();resolve(accepted?negativeDraft.map(Number):null);
    };
    const controls=renderForm(def,d.body,node=>{
      if(node.props.Kind==='bkCancel')finish(false);
      if(node.props.Kind==='bkOK')finish(true);
    });
    negativeChannels.forEach((c,i)=>controls.get('CheckBox'+c).querySelector('input').checked=negativeDraft[i]);
    const tabStops=def.children.filter(node=>Number.isInteger(node.props.TabOrder))
      .sort((a,b)=>a.props.TabOrder-b.props.TabOrder)
      .map(node=>controls.get(node.name).querySelector('input,button'));
    d.box.addEventListener('focusin',event=>{
      const index=tabStops.indexOf(event.target);
      if(index!==-1)negativeFocus=index;
    });
    d.box.addEventListener('keydown',event=>{
      if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.key==='Tab'){
        event.preventDefault();
        event.stopPropagation();
        const next=(negativeFocus+(event.shiftKey?-1:1)+tabStops.length)%tabStops.length;
        tabStops[next].focus();
      }else if(event.key==='Escape'||event.key==='Enter'&&event.target.matches('input[type="checkbox"]')){
        event.preventDefault();
        event.stopPropagation();
        if(!event.repeat)finish(event.key==='Enter');
      }
    });
    d.box.querySelector('.titlebar button').onclick=()=>finish(false);
    tabStops[negativeFocus].focus();
  });
}
function selectionStartsOnImageEdge(image,{x,y}){
  return x<=image.width&&y<=image.height&&(x===image.width||y===image.height);
}
async function effect(id,repeat=false){
  const doc=active;if(!doc?.image)return;
  const op=operations.find(o=>o.id===id);if(!op)throw Error('Unknown effect');
  let params=[],extra={};
  if(repeat&&doc.last){params=doc.last.params;extra=doc.last.extra;}
  else if(op.count>0){params=await parameters(op.name,op.params,{linkOnCheck:op.count>1});if(!params)return;}
  else if(op.count===-3){params=await rgbDialog();if(!params)return;}
  else if(op.count===-1){const f=await matrixDialog(true);if(!f)return;extra.filter=f;}
  else if(op.count===-2){const m=await matrixDialog(false);if(!m)return;extra.matrix=m;}
  doc.last={id,params,extra};
  // The checked "Override Singularities" item is inverted before being
  // stored in the native effect arguments. With it checked, a flat area
  // keeps the last direction rather than resetting it.
  const run=(img)=>applyEffect(img,id,params,resources,rng,
    {...extra,fixed:settings.fixed,resetAtSingularities:!settings.overrideSingularities});
  document.body.style.cursor='wait';
  try{
    let selectedEdit=false;
    if(doc.mode===0)doc.image=run(doc.image);
    else if(doc.mode===1&&doc.selection){
      const r=doc.selection;
      if(selectionStartsOnImageEdge(doc.image,r))return message('Zero size img..','EFX');
      const selected=doc.image.crop(r.x,r.y,r.w,r.h);
      if(!selected)return;
      const result=run(selected);
      doc.image.paste(result,r.x,r.y);paintSelectionEffect(doc,result,r.x,r.y);selectedEdit=true;
    }
    else if(doc.mode===2){
      const all=settings.barAction===3;
      const parts=all?bars(doc):[barAt(doc,doc.pointer??{x:0,y:0})];
      for(const r of parts){
        const part=doc.image.crop(r.x,r.y,r.w,r.h);
        let result;
        try{result=run(part);}
        catch(error){
          if(!all)throw error;
          // Operation On All Parts drops the failed temporary tile and resumes silently.
          continue;
        }
        doc.image.paste(result,r.x,r.y);
      }
    }
    markModified(doc);if(!selectedEdit)draw(doc);refresh();
  }finally{document.body.style.cursor='';}
}
function setMaximized(doc){
  if(maximized){
    delete maximized.window.dataset.full;
    if(maximized.dock)maximized.window.dataset.minimized='';
  }
  maximized=doc;
  if(doc){
    doc.window.dataset.full='1';
    // Keep the dock geometry so it returns when another child takes over.
    delete doc.window.dataset.minimized;
  }
}
function activate(doc){
  if(maximized&&maximized!==doc)setMaximized(doc);
  active=doc;doc.window.style.zIndex=++z;for(const d of docs)d.window.classList.toggle('active',d===doc);refresh();
}
function imagesFrontToBack(){
  return [...docs].sort((a,b)=>Number(b.window.style.zIndex)-Number(a.window.style.zIndex));
}
function lowerImage(doc){
  doc.window.style.zIndex=Math.min(...docs.map(child=>Number(child.window.style.zIndex)))-1;
}
function switchImage(previous){
  if(!active||docs.length<2)return;
  const others=imagesFrontToBack().filter(doc=>doc!==active);
  // Forward MDI cycling moves the old active child behind every sibling.
  // Reverse cycling brings the bottom child forward in one step.
  if(!previous)lowerImage(active);
  activate(previous?others.at(-1):others[0]);
}
function toggleMaximized(doc){
  if(maximized===doc){
    setMaximized(null);
    if(doc.dock)return restoreImage(doc);
  }else setMaximized(doc);
  activate(doc);
}
const dockWidth=160,dockHeight=31,dockProperties=['left','top','bottom','width','height'];
// Wine 10 at the reference display settings uses separate icon metrics
// for arranging children and for positioning their minimized title bars.
const iconHeight=32,iconSpacingY=75;
function placeDock(doc,slot){
  const columns=Math.max(1,Math.floor(desktop.clientWidth/dockWidth));
  doc.dock.slot=slot;
  Object.assign(doc.window.style,{left:slot%columns*dockWidth+'px',top:'auto',bottom:Math.floor(slot/columns)*dockHeight+'px',width:dockWidth+'px',height:dockHeight+'px'});
}
function arrangeDocks(){
  const frontToBack=docs.filter(doc=>doc.dock).sort((a,b)=>Number(b.window.style.zIndex)-Number(a.window.style.zIndex));
  frontToBack.forEach(placeDock);
}
function minimizeImage(doc){
  if(maximized===doc)setMaximized(null);
  if(doc.dock)return;
  const {window,minButton}=doc,used=new Set(docs.filter(d=>d.dock).map(d=>d.dock.slot));
  let slot=0;while(used.has(slot))slot++;
  doc.dock={slot,geometry:Object.fromEntries(dockProperties.map(p=>[p,window.style[p]]))};
  window.dataset.minimized='';
  placeDock(doc,slot);
  minButton.setAttribute('aria-label','Restore image');minButton.textContent='❐';
}
function minimizeActiveImage(doc){
  minimizeImage(doc);
  const next=imagesFrontToBack().find(child=>!child.dock);
  if(next){
    lowerImage(doc);
    activate(next);
  }else refresh();
}
function restoreImage(doc){
  if(!doc.dock)return;
  Object.assign(doc.window.style,doc.dock.geometry);
  delete doc.window.dataset.minimized;delete doc.dock;
  doc.minButton.setAttribute('aria-label','Minimize image');doc.minButton.textContent='_';
  activate(doc);
}
function markModified(doc){doc.modified=true;doc.editVersion++;}
function addDocument(image,name,saved=null,fileHandle=null){
  if(maximized)setMaximized(null);
  const doc={id:++documentId,commandOrder:++commandImageOrder,image,name,original:saved,editVersion:0,modified:Boolean(image&&!saved),mode:0,barSize:40,barType:1,drag:false,last:null,selection:null,pointer:{x:0,y:0}};
  if(fileHandle)pictureHandles.set(doc,fileHandle);
  const width=image?Math.max(125,image.width+12):478,height=image?Math.max(80,image.height+34):197;
  const win=el('section',{class:'floating active','aria-label':name,style:{left:(docs.length*24+4)%250+'px',top:(docs.length*24+4)%180+'px',width:width+'px',height:height+'px'}});
  const bar=el('div',{class:'titlebar'}),title=el('span',{},name),buttons=el('div'),min=el('button',{'aria-label':'Minimize image'},'_'),max=el('button',{'aria-label':'Maximize image'},'□'),close=el('button',{'aria-label':'Close image'},'×');buttons.append(min,max,close);bar.append(title,buttons);win.append(bar);
  const viewport=el('div',{class:'picture-viewport'});
  const area=el('div',{class:'image-area',id:'picture-area-'+doc.id}),canvas=image?el('canvas',{'aria-label':name}):null;
  if(canvas){const stage=el('div',{class:'image-stage'});stage.append(canvas);area.append(stage);}
  viewport.append(area);win.append(viewport);desktop.append(win);
  Object.assign(doc,{window:win,canvas,title,minButton:min});docs.push(doc);
  draggable(win,bar);win.addEventListener('pointerdown',()=>activate(doc));
  min.onclick=()=>doc.dock?restoreImage(doc):minimizeActiveImage(doc);
  bar.addEventListener('dblclick',e=>{if(!e.target.closest('button')){if(doc.dock)restoreImage(doc);else toggleMaximized(doc);}});
  max.onclick=()=>toggleMaximized(doc);
  close.onclick=safe(()=>closeDocument(doc));
  if(!canvas){activate(doc);return doc;}
  area.onpointermove=e=>{
    // Pointer capture continues the selection over the MDI desktop.
    const overPicture=!doc.selecting||area.contains(document.elementFromPoint(e.clientX,e.clientY));
    statusPicture=overPicture?doc:null;
    statusHint.textContent=statusPicture?.name??'';
  };
  const pictureMenu=e=>{activate(doc);doc.pointer=coordinates(e,doc);showContext(transformPopup.children,e.clientX,e.clientY,safe(dispatch),menuState);};
  let suppressContextClick=false;
  canvas.onmousedown=e=>{
    if(e.button===2){
      suppressContextClick=Boolean((e.buttons&1)&&doc.mode!==2&&doc.dragPart);
      if(suppressContextClick){doc.dragPart=null;showDropOutline(null);}
    }
    // Pointer down only fires for the first mouse button. EFX receives the
    // second press, and toggles only when Left is pressed with Right held.
    if(e.button===0&&e.buttons===3){
      suppressContextClick=true;
      doc.drag=!doc.drag;
      activate(doc);
    }
  };
  canvas.onmouseup=e=>{
    if(e.button!==2)return;
    const draggingPicture=docs.some(d=>d.mode!==2&&d.dragPart);
    if(!suppressContextClick&&!doc.dragPart&&!draggingPicture&&!releasedDragWithRightHeld)pictureMenu(e);
    suppressContextClick=false;
  };
  canvas.oncontextmenu=e=>{
    e.preventDefault();
    // Wait for the physical right button's release to distinguish the chord
    // from an ordinary context click. Keyboard invocations have no right press.
    if(e.button!==2)pictureMenu(e);
  };
  canvas.onpointerdown=e=>{
    if(e.buttons===3)return;
    if(e.button!==0)return;
    activate(doc);doc.pointer=coordinates(e,doc);doc.start=doc.pointer;
    if(doc.mode===2&&settings.barAction>=2){safe(()=>{if(!doc.last)throw Error('You must first select operation!');return effect(doc.last.id,true);})();return;}
    if(doc.drag||doc.mode===2){const r=doc.mode===2?barAt(doc,doc.start):doc.selection??{x:0,y:0,w:doc.image.width,h:doc.image.height};doc.dragPart={image:doc.image.crop(r.x,r.y,r.w,r.h),region:r,pointer:e};}
    else{doc.selection=null;doc.selecting=true;drawSelection(doc);canvas.setPointerCapture(e.pointerId);}
  };
  canvas.onpointermove=e=>{
    const pointer=picturePoint(e,doc);
    doc.pointer=clampPicturePoint(pointer,doc.image);
    statusPosition.textContent=`X: ${pointer.x};Y: ${pointer.y}`;
    if(doc.selecting){
      const end=clampPicturePoint(pointer,doc.image,true);
      const x=Math.min(doc.start.x,end.x),y=Math.min(doc.start.y,end.y);
      doc.selection={x,y,w:Math.abs(doc.start.x-end.x),h:Math.abs(doc.start.y-end.y)};
      drawSelection(doc);
    }
  };
  canvas.onpointerup=()=>finishSelection(doc);
  draw(doc);
  doc.stopViewport=bindPictureViewport(viewport,area,canvas);
  activate(doc);return doc;
}
function finishSelection(doc){
  if(!doc.selecting)return;
  doc.selecting=false;
  if(doc.selection?.w&&doc.selection?.h)doc.mode=1;
  else{doc.selection=null;doc.mode=0;}
  drawSelection(doc);
  refresh();
}
function picturePoint(e,doc){
  const bounds=doc.canvas.getBoundingClientRect();
  return {x:Math.trunc(e.clientX-bounds.left),y:Math.trunc(e.clientY-bounds.top)};
}
function clampPicturePoint({x,y},image,selectionEndpoint=false){
  // An exclusive selection edge can reach the raster size. Pixel lookups cannot.
  const inset=selectionEndpoint?0:1;
  return {x:Math.max(0,Math.min(image.width-inset,x)),y:Math.max(0,Math.min(image.height-inset,y))};
}
function coordinates(e,doc){return clampPicturePoint(picturePoint(e,doc),doc.image);}
function barsKey(doc){return doc.mode===2?doc.barType+':'+doc.barSize:null;}
function paintPicture(doc){
  const {image,canvas,barType,barSize}=doc,{width,height}=image;
  doc.paintedBars=barsKey(doc);
  doc.selectionNeedsRepaint=false;
  if(!width||!height)return;
  const pixels=image.rgba();
  if(doc.paintedBars!==null){
    // GDI's inverted 3-on/3-off pen omits the LineTo endpoint.
    // Draw both directions into a view-only raster so crossings invert twice.
    const invert=(x,y)=>{const i=(y*width+x)*4;pixels[i]^=255;pixels[i+1]^=255;pixels[i+2]^=255;};
    if(barType!==0)for(let y=0;y<height;y+=barSize)
      for(let x=0;x<width-1;x+=6)for(let k=x;k<Math.min(x+3,width-1);k++)invert(k,y);
    if(barType!==1)for(let x=0;x<width;x+=barSize)
      for(let y=0;y<height-1;y+=6)for(let k=y;k<Math.min(y+3,height-1);k++)invert(x,k);
  }
  canvas.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
  paintSelection(doc,true);
  if(dropPreview?.doc===doc)invertPictureOutline(dropPreview);
}
function draw(doc){const {image,canvas}=doc;if(!image)return;canvas.width=image.width;canvas.height=image.height;paintPicture(doc);}
function drawSelection(doc){
  if(!doc.image)return;
  if(doc.paintedBars!==barsKey(doc)||(doc.selectionNeedsRepaint&&doc.selection!==doc.paintedSelection?.region))paintPicture(doc);
  else paintSelection(doc);
}
function paintSelectionEffect(doc,result,x,y){
  // The model receives the entire clipped paste. The native immediate repaint omits its outer pixel ring.
  const width=Math.min(result.width,doc.image.width-x)-2,height=Math.min(result.height,doc.image.height-y)-2;
  if(width<=0||height<=0)return;
  const pixels=new ImageData(result.rgba(),result.width,result.height);
  doc.canvas.getContext('2d').putImageData(pixels,x,y,1,1,width,height);
  doc.selectionNeedsRepaint=true;
}
function paintSelection(doc,fresh=false){
  const r=doc.selection?.w&&doc.selection?.h?doc.selection:null,old=doc.paintedSelection;
  if(!fresh&&r===(old?.region??null))return;
  if(!fresh&&old)invertPictureOutline(old);
  doc.paintedSelection=r?{doc,region:r,x:r.x,y:r.y,path:rectangleOutline(r.w,r.h)}:null;
  if(doc.paintedSelection)invertPictureOutline(doc.paintedSelection);
}
function barAt(doc,p){const x=doc.barType===1?0:div(p.x,doc.barSize)*doc.barSize,y=doc.barType===0?0:div(p.y,doc.barSize)*doc.barSize;return{x,y,w:Math.min(doc.barType===1?doc.image.width:doc.barSize,doc.image.width-x),h:Math.min(doc.barType===0?doc.image.height:doc.barSize,doc.image.height-y)};}
function bars(doc){const list=[];for(let y=0;y<doc.image.height;y+=doc.barType===0?doc.image.height:doc.barSize)for(let x=0;x<doc.image.width;x+=doc.barType===1?doc.image.width:doc.barSize)list.push(barAt(doc,{x,y}));return list;}
async function confirmClose(doc){
  if(doc.saving)await doc.saving;
  if(!doc.modified)return true;
  const choice=await message(`Picture ${doc.name} was modified.\nDo you want to save changes to ${doc.name}?`,'Warning',['Yes','No','Cancel']);
  return choice==='No'||(choice==='Yes'&&await save(doc)&&!doc.modified);
}
async function closeDocument(doc){
  if(!await confirmClose(doc))return false;
  const index=docs.indexOf(doc);
  if(index<0)return true;
  doc.stopViewport?.();
  doc.window.remove();
  docs.splice(index,1);
  if(active===doc){
    const [next]=imagesFrontToBack();
    if(next){
      activate(next);
      return true;
    }
    active=null;
    setMaximized(null);
  }
  refresh();
  return true;
}
async function exitDocuments(){
  // Exit queries front to back without closing any child until all agree.
  const frontToBack=[...docs].sort((a,b)=>Number(b.window.style.zIndex)-Number(a.window.style.zIndex));
  for(const doc of frontToBack)if(!await confirmClose(doc))return;
  for(const doc of frontToBack){doc.stopViewport?.();doc.window.remove();}
  docs.length=0;active=null;refresh();
}
const knownPictures=new Map();
function rememberPictureFile(name,bytes){
  const key=name.toLowerCase();
  knownPictures.set(key,name);
  // Reload reads the current file while each open child keeps its own visible image.
  for(const doc of docs)if(!pictureHandles.has(doc)&&doc.original&&doc.name.toLowerCase()===key)doc.original=bytes;
}
const picturePicker={id:'efx-picture',types:pictureFormats};
async function openEditablePicture(){
  try{
    const [handle]=await window.showOpenFilePicker(picturePicker);
    if(handle)await openFile(await handle.getFile(),{fileHandle:handle});
  }catch(error){
    if(error.name!=='AbortError')await message(error.message,'EFX');
  }
}
async function pickPictureFile(draft,extension,fileHandle){
  const suggestedName=resolveWindowsSaveFilename(draft,extension);
  try{
    return await window.showSaveFilePicker({...picturePicker,
      ...(suggestedName?{suggestedName}:{}),...(fileHandle?{startIn:fileHandle}:{})});
  }catch(error){
    if(error.name==='AbortError')return null;
    await message(error.message,'EFX');
    return null;
  }
}
async function reloadPicture(doc){
  if(!doc?.original||!doc.modified||doc.saving)return;
  const version=doc.editVersion;
  try{
    const handle=pictureHandles.get(doc);
    const bytes=handle?await (await handle.getFile()).arrayBuffer():doc.original;
    const image=await decodePicture(bytes,pictureType(doc.name));
    if(!docs.includes(doc)||doc.saving||doc.editVersion!==version)return;
    doc.image=image;doc.original=bytes;doc.modified=false;doc.editVersion++;draw(doc);refresh();
  }catch{
    await message('Can not open file: '+doc.name,'EFX');
  }
}
let pictureSaveName='';
async function save(doc,as=false){
  if(doc.saving)return doc.saving;
  const saving=savePicture(doc,as);
  doc.saving=saving;
  try{return await saving;}
  finally{doc.saving=null;}
}
async function savePicture(doc,as){
  if(!doc.image)return false;
  let name=doc.name,fileHandle=pictureHandles.get(doc);
  if(as||!pictureType(name)){
    const {Title,DefaultExt}=getNode(forms.TDM,'SavePictureDialog').props;
    const extension='.'+DefaultExt;
    const suffix=windowsFileExtension(pictureSaveName);
    const initial=hasWindowsSaveSuffix(suffix)?pictureSaveName.slice(0,-suffix.length):pictureSaveName;
    const destination=await filename(Title,initial,{
      fileKeys:true,
      formats:[{value:extension,label:'BMP'},{value:'.png',label:'PNG'},{value:'.jpg',label:'JPEG'}],
      defaultFormat:pictureType(name)==='image/png'?'.png':pictureType(name)==='image/jpeg'?'.jpg':extension,
      pickFile:typeof window.showSaveFilePicker==='function'?(draft,input,format)=>pickPictureFile(draft,format,fileHandle):null,
      chooseName:async(draft,input,format)=>{
        const target=resolveWindowsSaveFilename(draft,format);
        if(!target)return null;
        const existing=knownPictures.get(target.toLowerCase());
        if(existing&&await message(existing+' already exists.\nDo you want to replace it?',
          'Confirm Save As',['Yes','No'],{defaultChoice:'No'})!=='Yes'){
          input.value=target;
          input.focus();
          input.select();
          return null;
        }
        return existing??target;
      },
    });
    if(!destination)return false;
    fileHandle=typeof destination==='string'?null:destination;
    name=fileHandle?fileHandle.name:destination;
    pictureSaveName=name;
  }
  const type=pictureType(name);
  if(!type){
    await message(`Can not write picture in "${windowsFileExtension(name).toUpperCase()}" format.`,'EFX');
    return false;
  }
  const version=doc.editVersion;
  let bytes;
  try{
    bytes=await encodePicture(doc.image,type);
    if(fileHandle){
      await new Blob([bytes],{type}).stream().pipeTo(await fileHandle.createWritable({mode:'exclusive'}));
    }else{
      download(bytes,name,type);
      rememberPictureFile(name,bytes);
    }
  }catch(error){
    await message(`Can not save file: ${name}\n${error.message}`,'EFX');
    return false;
  }
  if(name!==doc.name)doc.commandOrder=++commandImageOrder;
  doc.name=name;doc.title.textContent=name;doc.original=bytes;
  if(fileHandle)pictureHandles.set(doc,fileHandle);
  else pictureHandles.delete(doc);
  if(doc.editVersion===version)doc.modified=false;
  refresh();return true;
}
async function filename(title,initial,{fileKeys=false,chooseName,pickFile,formats,defaultFormat}={}){
  return new Promise((resolve,reject)=>{
    const d=dialog(title,330,formats?115:85),input=el('input',{type:'text','aria-label':'File name',style:{position:'absolute',left:'12px',top:'14px',width:'305px',height:'22px'}});input.value=initial;
    d.body.append(input);
    let format;
    if(formats){
      const label=el('label',{style:{position:'absolute',left:'12px',top:'43px'}},'Default format ');
      format=el('select');
      for(const {value,label:text} of formats)format.add(new Option(text,value));
      format.value=defaultFormat;
      label.append(format);d.body.append(label);
    }
    const top=formats?'80px':'50px';
    const ok=el('button',{style:{position:'absolute',left:'155px',top,width:'75px'}},'Save'),cancel=el('button',{style:{position:'absolute',left:'242px',top,width:'75px'}},'Cancel');
    let active=false,finished=false;
    const finish=v=>{if(finished)return;finished=true;d.close();resolve(v);};
    const submit=async choose=>{
      if(active)return;
      active=true;
      try{
        const name=choose?await choose(input.value,input,format?.value):input.value;
        if(name!==null)finish(name);
        else input.focus();
      }catch(error){
        if(!finished){finished=true;d.close();reject(error);}
      }finally{active=false;}
    };
    ok.onclick=()=>submit(chooseName);cancel.onclick=()=>finish(null);d.box.querySelector('.titlebar button').onclick=()=>finish(null);
    if(pickFile){
      const local=el('button',{style:{position:'absolute',left:'12px',top,width:'120px'}},'Save to file…');
      local.onclick=()=>submit(pickFile);
      d.body.append(local);
    }
    d.body.append(ok,cancel);
    input.focus();input.select();
    if(fileKeys)d.box.addEventListener('keydown',event=>{
      if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.key==='Escape'||(event.key==='Enter'&&event.target===input)){
        event.preventDefault();event.stopPropagation();
        if(event.key==='Escape')finish(null);else submit(chooseName);
      }
    });
  });
}
async function newImage(){
  const p=await parameters('New picture',[numeric(1,3000,300,'Width'),numeric(1,3000,200,'Height')],{linkOnCheck:true});
  if(!p)return null;
  const [width,height]=p,picture=new EfxImage(width,height);
  for(let y=0;y<height;y++)picture.data.fill(255,y*picture.stride,y*picture.stride+width*3);
  return addDocument(picture,'Untitled-'+(++serial));
}
async function openFile(file,{dropped=false,fileHandle=null}={}){
  const type=pictureType(file.name);
  if(!type){
    if(dropped){addDocument(null,file.name);return;}
    throw Error('Can not read this picture format');
  }
  const bytes=await file.arrayBuffer();
  let image;
  try{image=await decodePicture(bytes,type);}
  catch(error){
    if(!(error instanceof BitmapStreamError))throw error;
    // Both entry points keep the blank MDI child. Only Open reports the error.
    addDocument(null,file.name);
    if(!dropped)await message('Can not open file: '+file.name,'EFX');
    return;
  }
  if(!fileHandle)rememberPictureFile(file.name,bytes);
  addDocument(image,file.name,bytes,fileHandle);
}
function contextMenuItems(list){
  return Array.from(list.querySelectorAll(':scope > button:enabled, :scope > details > summary:not([aria-disabled="true"])'));
}
function showContext(nodes,x,y,action,state=()=>({})){
  document.querySelector('.context-menu')?.remove();
  const popup=el('div',{class:'context-menu',tabindex:'-1',style:{left:Math.min(x,innerWidth-200)+'px',top:Math.min(y,innerHeight-420)+'px'}});
  const root=menu(nodes,action,state,false);
  popup.append(root);
  popup.addEventListener('keydown',event=>{
    const item=event.target.closest('button,summary'),list=item?.closest('.menu-list')??root;
    let next;
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      const items=contextMenuItems(list),step=event.key==='ArrowDown'?1:-1;
      const index=items.indexOf(item),start=index<0&&step<0?0:index;
      next=items[(start+step+items.length)%items.length];
      for(const branch of list.querySelectorAll(':scope > details[open]')){
        if(branch.firstElementChild!==next)branch.open=false;
      }
    }else if(event.key==='ArrowLeft'&&list.parentElement.matches('details')){
      list.parentElement.open=false;
      next=list.parentElement.firstElementChild;
    }else if((event.key==='ArrowRight'||event.key==='Enter')&&item?.matches('summary:not([aria-disabled="true"])')){
      item.parentElement.open=true;
      next=contextMenuItems(item.nextElementSibling)[0];
    }
    if(next){
      event.preventDefault();
      next.focus({preventScroll:true});
    }
  });
  document.body.append(popup);
  popup.focus({preventScroll:true});
}
function cascadeWindows(){
  if(maximized)setMaximized(null);
  const step=29,width=desktop.clientWidth,height=desktop.clientHeight;
  const available=height-iconSpacingY-iconHeight;
  const arrangedHeight=docs.some(doc=>doc.dock)&&available>=step?available:height;
  // The MDI work area, not the document count, controls the child size and wrap.
  const steps=Math.floor(Math.min(width,arrangedHeight)/(3*step));
  const backToFront=docs.filter(doc=>!doc.dock).sort((a,b)=>Number(a.window.style.zIndex)-Number(b.window.style.zIndex));
  backToFront.forEach((doc,i)=>{
    const offset=i%(steps+1)*step;
    Object.assign(doc.window.style,{left:offset+'px',top:offset+'px',width:width-steps*step+'px',height:arrangedHeight-steps*step+'px'});
  });
  arrangeDocks();
}
function tileWindows(vertical){
  if(maximized)setMaximized(null);
  const children=docs.filter(doc=>!doc.dock).sort((a,b)=>Number(b.window.style.zIndex)-Number(a.window.style.zIndex));
  arrangeDocks();
  if(!children.length)return;
  const shortSide=Math.floor(Math.sqrt(children.length));
  const longSide=Math.floor(children.length/shortSide);
  const columns=vertical?longSide:shortSide,rows=vertical?shortSide:longSide;
  const width=Math.floor(desktop.clientWidth/columns);
  const height=desktop.clientHeight,available=height-2*iconSpacingY-iconHeight;
  const arrangedHeight=docs.some(doc=>doc.dock)&&available>=iconHeight?available:height;
  // Fill each column from the foreground down. The last column also takes the remainder.
  let i=0;
  for(let col=0;col<columns;col++){
    const depth=col===columns-1?children.length-i:rows;
    const height=Math.floor(arrangedHeight/depth);
    for(let row=0;row<depth;row++){
      Object.assign(children[i++].window.style,{left:col*width+'px',top:row*height+'px',width:width+'px',height:height+'px'});
    }
  }
}
function pastePicture(target,image,asNew=false){
  if(!image||!target.image||!docs.includes(target))return;
  if(asNew)addDocument(image,'Untitled-'+(++serial));
  else{target.image=image;markModified(target);draw(target);}
}
async function dispatch(node){
  const event=node.props.OnClick,tag=node.props.Tag??0;
  if(event==='EffectClick')return active?.mode===2?undefined:effect(tag);
  switch(event){
    case 'FileNewItemClick':return newImage();
    case 'FileOpenItemClick':document.querySelector('#open-picture').click();break;
    case 'OpenEditablePicture':return openEditablePicture();
    case 'ReloadBtnClick':return reloadPicture(active);
    case 'FileSaveItemClick':if(active?.modified)return save(active);break;
    case 'FileSaveAsItemClick':if(active)return save(active,true);break;
    case 'FileCloseItemClick':case 'CloseBtnClick':if(active)return closeDocument(active);break;
    case 'FileCloseAllItemClick':{
      // The MDI children are closed back-to-front. A veto protects just
      // that child and does not stop Close All from visiting the remainder.
      const backToFront=[...docs].sort((a,b)=>Number(a.window.style.zIndex)-Number(b.window.style.zIndex));
      for(const doc of backToFront)await closeDocument(doc);
      break;
    }
    case 'FileExitItemClick':return exitDocuments();
    case 'CopyItemClick':{
      if(!active?.image)break;
      const {image,mode,selection:r}=active;
      if(mode!==1||!r){clipboard.copy(image.clone());break;}
      if(selectionStartsOnImageEdge(image,r))return message('Zero size img..','EFX');
      const selected=image.crop(r.x,r.y,r.w,r.h);
      if(!selected)return message('Access violation','EFX');
      clipboard.copy(selected);
      break;
    }
    case 'PasteItemClick':case 'PasteAsNewMenuItemClick':{
      const target=active;
      if(target){
        const picture=clipboard.read();
        pastePicture(target,picture instanceof Promise?await picture:picture,event==='PasteAsNewMenuItemClick');
      }
      break;
    }
    case 'SelectMenuItemClick':if(active)active.drag=false;break;
    case 'DragMenuItemClick':if(active)active.drag=true;break;
    case 'ModeBtnClick':if(active)active.drag=!active.drag;break;
    case 'EditModeClick':if(active?.image){active.mode=tag;drawSelection(active);}break;
    case 'BarsSizeItemClick':{
      const doc=active;if(!doc?.image)throw Error('Access violation');
      const max=Math.min(doc.image.width,doc.image.height),min=10;
      // The native TrackBar rejects its range before showing or changing Bars.
      if(max<min)throw Error('TTrackBar property out of range.');
      const p=await parameters('Bars',[numeric(min,max,Math.max(min,Math.min(doc.barSize,max)),'Bar size.')],{commitOnCancel:true});
      if(p){doc.barSize=p[0];drawSelection(doc);}break;
    }
    case 'BarTypeClick':if(active){active.barType=tag;drawSelection(active);}break;
    case 'BarAction':settings.barAction=tag;break;
    case 'FixLenLICItemClick':settings.fixed=!settings.fixed;break;
    case 'SingularItemClick':settings.overrideSingularities=!settings.overrideSingularities;break;
    case 'LastEffectItemClick':if(active?.last)return effect(active.last.id,true);break;
    case 'RadnomClick':if(!command||command.shade.hidden)toggleCommand();break;
    case 'ImageUpBtnClick':case 'ImageDnBtnClick':return switchImage(event==='ImageDnBtnClick');
    case 'WindowCascadeItemClick':cascadeWindows();refresh();break;
    case 'WindowTileHItemClick':tileWindows(tag!==0);refresh();break;
    case 'WindowMinimizeItemClick':{
      const backToFront=[...docs].sort((a,b)=>Number(a.window.style.zIndex)-Number(b.window.style.zIndex));
      for(const doc of backToFront)minimizeImage(doc);
      refresh();
      break;
    }
    case 'WindowSizeAllItemClick':if(maximized)setMaximized(null);for(const d of docs)if(d.image&&!d.dock)Object.assign(d.window.style,{width:Math.max(119,d.image.width+8)+'px',height:d.image.height+34+'px'});refresh();break;
    case 'RepaintBtnClick':if(active)draw(active);break;
    case 'HelpItemClick':return showHelp();
    case 'HelpAboutItemClick':{
      const f=forms.TABOUTFORM,d=dialog(f.props.Caption,f.props.ClientWidth,f.props.ClientHeight),controls=renderForm(f,d.body,()=>d.close());
      d.box.querySelector('.titlebar button').hidden=true;
      const box=controls.get('BitBtn1');box.querySelector('button').focus();box.querySelector('button').onpointermove=e=>{
        const x=Math.trunc(e.clientX-box.getBoundingClientRect().left),width=box.offsetWidth;let left=box.offsetLeft;
        if(x<div(width,2)){left+=x+5;if(d.body.clientWidth<=left+width)left-=width+5;}
        else{left-=width-x+5;if(left<=0)left=width+5;}
        box.style.left=left+'px';
      };break;
    }
    case 'CommandToolItemClick':toggleCommand();break;
    default:throw Error(`This recovered handler has not yet been translated: ${caption(node.props.Caption??node.name)}.`);
  }
  refresh();
}
function menuState(n){
  const event=n.props.OnClick,tag=n.props.Tag??0;
  if(active&&(!active.image||active.mode===2)&&(event==='EffectClick'||transformGroups.has(n)))return{disabled:true};
  if(event==='FileSaveItemClick')return{disabled:!active?.modified};
  if(event==='ReloadBtnClick')return{disabled:!active?.original||!active.modified};
  if(['FileCloseItemClick','FileCloseAllItemClick'].includes(event))return{disabled:!active};
  if(event==='FileSaveAsItemClick'||event==='CopyItemClick')return{disabled:!active?.image};
  if(event==='PasteItemClick'||event==='PasteAsNewMenuItemClick')return{disabled:!active?.image||!clipboard.canPaste};
  if(event==='EditModeClick')return{checked:(active?.mode??0)===tag};
  if(event==='BarTypeClick')return{checked:(active?.barType??1)===tag};
  if(event==='BarAction')return{checked:settings.barAction===tag};
  if(event==='FixLenLICItemClick')return{checked:settings.fixed};if(event==='SingularItemClick')return{checked:settings.overrideSingularities};
  if(event==='SelectMenuItemClick')return{checked:!active?.drag};if(event==='DragMenuItemClick')return{checked:active?.drag};
  if(event==='CommandToolItemClick')return{checked:command&&!command.shade.hidden};
  if(event==='LastEffectItemClick')return{disabled:!active?.last,caption:lastEffectName()||'Last Effect'};
  return{};
}
function lastEffectName(){return operations.find(o=>o.id===active?.last?.id)?.name??'';}
function refresh(){
  if(!active&&maximized)setMaximized(null);
  if(statusPicture){
    statusPicture=active;
    statusHint.textContent=statusPicture?.name??'';
  }
  document.querySelector('#main > .titlebar > span').textContent=maximized?`EFX - [${maximized.name}]`:'EFX';
  const name=lastEffectName();
  document.querySelector('#last').textContent=active?.mode===2?
    ['Exchange','Copy','Effect: '+name,'Effect (on all): '+name][settings.barAction]:
    name?'Last effect: '+name:'';
  const mainMenu=getNode(forms.TMAINFORM,'MainMenu'),nodes=[...mainMenu.children];
  if(typeof window.showOpenFilePicker==='function'){
    const index=nodes.findIndex(n=>n.children.some(item=>item.props.OnClick==='FileOpenItemClick'));
    if(index>=0){
      const fileMenu=nodes[index];
      nodes[index]={...fileMenu,children:[...fileMenu.children,
        {name:'OpenEditablePicture',props:{Caption:'Open editable picture…',OnClick:'OpenEditablePicture'},children:[]}]};
    }
  }
  if(active){
    const index=nodes.findIndex(n=>(n.props.GroupIndex??0)>transformMenu.props.GroupIndex);
    nodes.splice(index<0?nodes.length:index,0,transformMenu);
  }
  const menus=document.querySelector('#menus');
  menus.replaceChildren(menu(nodes,safe(dispatch),menuState));
  if(maximized){
    const doc=maximized,group=el('div',{class:'mdi-controls','aria-label':'Maximized image controls'});
    const control=(name,label,action)=>{
      const b=el('button',{'aria-label':name},label);b.onclick=action;group.append(b);
    };
    control('Minimize image','_',()=>minimizeActiveImage(doc));
    control('Restore image','❐',()=>toggleMaximized(doc));
    control('Close image','×',safe(()=>closeDocument(doc)));
    menus.append(group);
  }
  const labels={SpeedButton1:'▯',OpenBtn:'📂',SaveBtn:'▣',CloseBtn:'×',CopyBtn:'▤',PasteBtn:'▧',ImageUpBtn:'↑',ImageDnBtn:'↓',ModeBtn:active?.drag?'↖':'⌖',WholeBtn:'▭',SelectionBtn:'▣',BarsBtn:'▥',SpeedButtonGenTool:'⚙',RepaintBtn:'↻',ReloadBtn:'↺'};
  toolbar.replaceChildren();
  for(const n of getNode(forms.TMAINFORM,'SpeedPanel').children){const p=n.props,b=el('button',{'data-name':n.name,title:p.Hint?.split('|')[0]??n.name,'aria-label':p.Hint?.split('|')[0]??n.name,style:{position:'absolute',left:p.Left+'px',top:(p.Top-2)+'px',width:p.Width+'px',height:p.Height+'px',padding:'0',fontSize:'16px'}},labels[n.name]??'');
    b.dataset.statusHint=p.Hint?.split('|')[1]??'';
    const s=menuState(n);b.disabled=s.disabled??false;b.classList.toggle('pressed',s.checked??false);
    if(p['Glyph.Data']){
      b.textContent='';const frameWidth=p['Glyph.Width']/(p.NumGlyphs??1),index=b.disabled&&p.NumGlyphs>1?1:n.name==='ModeBtn'&&active?.drag?2:0;
      b.append(el('span',{class:'glyph',style:{width:frameWidth+'px',height:p['Glyph.Height']+'px',backgroundImage:`url("port/${p['Glyph.Data']}")`,backgroundPosition:(-index*frameWidth)+'px 0'}}));
    }
    b.onclick=safe(()=>dispatch(n));toolbar.append(b);
  }
  if(command)refreshCommandSources();
}
// CommandForm retains the exact controls, captions, generator choices and validation order.
function setCommandVisibility(visible){
  if(!visible)command.hiddenFocus=command.keyboard.focusState();
  command.shade.hidden=!visible;
  for(const gen of command.state.slots)setGeneratorVisibility(gen,visible);
  refresh();
  if(visible)command.keyboard.restoreFocus(command.hiddenFocus);
}
function toggleCommand(){
  if(command){setCommandVisibility(command.shade.hidden);return;}
  const def=structuredClone(forms.TCOMMANDFORM);command=dialog(def.props.Caption,def.props.ClientWidth,def.props.ClientHeight,false);
  getNode(def,'PageControl').props.ActivePage='TabSheetSource';
  command.box.querySelector('.titlebar button').onclick=()=>setCommandVisibility(false);
  command.shade.style.top=Math.max(0,desktop.clientHeight-210)+'px';command.shade.style.left='8px';command.shade.style.zIndex=100;
  command.controls=renderForm(def,command.body,safe(async(node,event)=>{
    const current=command,focus=current.keyboard.focusState();
    await commandEvent(node,event);
    if(current===command&&!current.shade.hidden&&document.activeElement===document.body)
      current.keyboard.restoreFocus(focus);
  }));command.state=newCommand();
  command.keyboard=configureCommandKeys(command);
  const select=command.controls.get('ComboBoxOper').querySelector('select');
  for(const op of operations.slice(0,73))select.append(el('option',{value:op.id},op.name));select.selectedIndex=-1;
  command.controls.get('Gauge1').hidden=true;
  refreshCommandSources();commandDisplay();refresh();
  command.keyboard.restoreFocus();
}
function refreshCommandSources(){
  if(!command)return;const c=command.controls;
  const pictures=docs.filter(doc=>doc.image).sort((a,b)=>a.commandOrder-b.commandOrder);
  for(const name of ['ListBoxSource','ComboBoxTarget']){
    const select=c.get(name).querySelector('select');
    const previous=new Map([...select.selectedOptions].map(o=>[o.value,o.textContent]));
    // Saving a selected source under a new name selects all sources in the original.
    const selectAll=select.multiple&&pictures.some(d=>{
      const old=previous.get(String(d.id));return old!==undefined&&old!==d.name;
    });
    select.replaceChildren(...pictures.map(d=>el('option',{value:d.id},d.name)));
    if(select.multiple)for(const o of select.options)o.selected=selectAll||previous.has(o.value);
    else select.value=previous.keys().next().value??'';
  }
  if(!command.running)commandTargetControls(c);
}
const commandDoc=value=>docs.find(d=>d.image&&d.id===Number(value));
const commandTarget=c=>commandDoc(c.get('ComboBoxTarget').querySelector('select').value);
function commandTargetControls(c){
  const existing=checked(c,'RadioButtonExisting'),selection=commandTarget(c)?.selection;
  enabled(c,'ComboBoxTarget',existing);
  // Keep the user's tick while the chosen target has no usable rectangle.
  enabled(c,'CheckBoxTargetSel',existing&&Boolean(selection?.w&&selection?.h));
}
function commandEnable(){
  const c=command.controls,part=checked(c,'CheckBoxRandomPart'),combine=checked(c,'CheckBoxCombine'),random=checked(c,'CheckBoxRandTarg');
  for(const name of ['SourceX','SourceY','SourceW','SourceH'])enabled(c,'ComboBox'+name,part);
  for(let i=1;i<=4;i++)enabled(c,'SpeedButtonR'+i,part);
  for(let i=1;i<=9;i++){enabled(c,'CheckBoxC'+i,combine);enabled(c,'ComboBoxC'+i,combine);enabled(c,'SpeedButtonC'+i,combine);}
  for(const name of ['ComboBoxTargetX','ComboBoxTargetY','SpeedButtonTargetX','SpeedButtonTargetY'])enabled(c,name,random);
  commandTargetControls(c);
}
function commandRead(){
  const c=command.controls,state=command.state;
  state.iterations=Math.max(0,Math.min(100000,StrToInt(value(c,'SpinEditIterCount'))));
  state.randomPart=checked(c,'CheckBoxRandomPart');state.randomCombine=checked(c,'CheckBoxCombine');state.randomTarget=checked(c,'CheckBoxRandTarg');
  state.combines=Array.from({length:9},(_,i)=>checked(c,'CheckBoxC'+(i+1)));return state;
}
function commandOperation(index){
  const c=command.controls,op=operations[index],count=op?.count===-3?3:Math.max(0,op?.count??0);
  for(let i=1;i<=3;i++){enabled(c,'ComboBoxP'+i,i<=count);enabled(c,'SpeedButtonP'+i,i<=count);setValue(c,'LabelP'+i,op?.params[i-1]?.label??['First param:','Second param:','Third param:'][i-1]);}
}
function commandStepList(){
  const c=command.controls,list=c.get('ListBoxOp').querySelector('select');list.replaceChildren();
  command.state.steps.forEach((index,i)=>{
    const names=[0,1,2].map(j=>{const gen=command.state.slots[18+i*3+j];return gen?c.get('ComboBoxP1').querySelector('select').options[gen.type]?.textContent??'':'';});
    list.append(el('option',{},operations[index].name.padEnd(17)+' '+names.join(' ')));
  });list.selectedIndex=-1;enabled(c,'SpeedButtonAdd',command.state.steps.length<10);enabled(c,'SpeedButtonRemove',command.state.steps.length>0);
}
function commandDisplay(){
  const c=command.controls,state=command.state;
  setValue(c,'SpinEditIterCount',state.iterations);
  command.keyboard.syncIteration();
  for(const [name,v]of [['CheckBoxRandomPart',state.randomPart],['CheckBoxCombine',state.randomCombine],['CheckBoxRandTarg',state.randomTarget]])c.get(name).querySelector('input').checked=v;
  for(let i=0;i<9;i++)c.get('CheckBoxC'+(i+1)).querySelector('input').checked=state.combines[i];
  for(const [name,box]of c)if(box._node?.props.OnChange==='ComboBoxGeneratorChange'){
    const slot=box._node.props.Tag??0;box.querySelector('select').selectedIndex=state.slots[slot]?.type??-1;
  }
  c.get('ComboBoxOper').querySelector('select').selectedIndex=-1;commandStepList();commandOperation(-1);commandEnable();
}
async function runCommand(){
  const current=command,c=current.controls,state=commandRead();
  if(state.iterations<=0)throw Error('Please specify number of with positive integer number.');
  const sources=[...c.get('ListBoxSource').querySelector('select').selectedOptions].map(o=>commandDoc(o.value)).filter(Boolean);
  if(!sources.length)return message('Please select source image.','Warning');
  if(state.randomPart)for(const [i,error]of [[2,'source top left point X'],[3,'source top left point Y'],[4,'source width'],[5,'source height']])if(!state.slots[i])throw Error('Please select '+error+' generator.');
  if(state.randomCombine){
    if(state.combines.some((on,i)=>on&&!state.slots[9+i]))throw Error('Please select generators for checked operations.');
    if(!state.combines.some(Boolean))throw Error('Please select some combine  operations.');
  }
  if(state.randomTarget)for(const [i,axis]of ['X','Y'].entries())if(!state.slots[i])throw Error('Please select target '+axis+' generator.');
  let target;
  if(checked(c,'RadioButtonNew')){target=await newImage();if(!target)return;}
  else{target=commandTarget(c);if(!target)return message('Please select target image.','Warning');}
  const useSelection=c.get('CheckBoxTargetSel').querySelector('input');
  const region=useSelection.checked&&!useSelection.disabled?target.selection:null;
  const image=region?target.image.crop(region.x,region.y,region.w,region.h):target.image;
  current.running=true;current.abortRequested=false;current.stopDecision=null;
  const gaugeBox=c.get('Gauge1'),gauge=gaugeBox.querySelector('progress'),go=c.get('BitBtnGO').querySelector('button');
  const goCaption=go.textContent,goLabel=go.getAttribute('aria-label');
  const sourceControls=['LabelTitle','ListBoxSource'].map(name=>c.get(name));
  const sourceTab=c.get('PageControl').querySelector('.tab-strip button');
  sourceTab.click();for(const n of sourceControls)n.hidden=true;gaugeBox.hidden=false;
  go.textContent='Cancel';go.setAttribute('aria-label','Cancel');
  gauge.max=state.iterations;gauge.value=0;
  for(const name of ['PageControl','BitBtnSave','BitBtnLoad'])enabled(c,name,false);
  const locked=[document.querySelector('#menus'),document.querySelector('#toolbar'),...docs.map(d=>d.window)];for(const n of locked)n.style.pointerEvents='none';
  current.box.querySelector('.titlebar button').disabled=true;
  let completed=false;
  try{
    for(let i=0;i<state.iterations;i++){
      let skipped=false;
      try{skipped=commandIteration(image,sources.map(d=>d.image),state,resources,rng)===null;}catch(e){await message(e.message);}
      gauge.value=i+1;
      if(!region&&!skipped){markModified(target);draw(target);}
      await new Promise(resolve=>setTimeout(resolve,0));
      if(current.stopDecision)await current.stopDecision;
      if(current.abortRequested)return;
    }
    if(region){target.image.paste(image,region.x,region.y);markModified(target);}
    completed=true;
  }finally{
    current.running=false;for(const n of locked)n.style.pointerEvents='';current.box.querySelector('.titlebar button').disabled=false;
    for(const n of sourceControls)n.hidden=false;gaugeBox.hidden=true;
    go.textContent=goCaption;go.setAttribute('aria-label',goLabel);
    for(const name of ['PageControl','BitBtnSave','BitBtnLoad'])enabled(c,name,true);commandEnable();
    const selected=c.get('ListBoxOp').querySelector('select').selectedIndex;commandOperation(selected>=0?state.steps[selected]:c.get('ComboBoxOper').querySelector('select').selectedIndex);
    enabled(c,'SpeedButtonAdd',state.steps.length<10);enabled(c,'SpeedButtonRemove',state.steps.length>0);draw(target);
    if(completed)activate(target);else refresh();
  }
}
async function commandEvent(node,event){
  const c=command.controls,name=node.name,state=command.state;
  if(node.props.OnChange==='ComboBoxGeneratorChange'&&event==='change'){
    const slot=node.props.Tag??0,select=c.get(name).querySelector('select');closeGenerator(state.slots[slot]);state.slots[slot]=select.selectedIndex===8?null:createGenerator(select.selectedIndex);if(select.selectedIndex===8)select.selectedIndex=-1;
  }
  if(node.props.OnClick==='GenInterfaceClick')return showGenerator(state.slots[node.props.Tag??0],resources.recovered.slots[node.props.Tag??0],forms,rng);
  if(name==='ComboBoxOper'&&event==='change'){
    for(let j=0;j<3;j++){for(const prefix of ['ComboBoxP','SpeedButtonP'])c.get(prefix+(j+1))._node.props.Tag=6+j;c.get('ComboBoxP'+(j+1)).querySelector('select').selectedIndex=state.slots[6+j]?.type??-1;}
    commandOperation(c.get(name).querySelector('select').selectedIndex);
  }
  if(name==='ListBoxOp'&&event==='change'){
    const i=c.get(name).querySelector('select').selectedIndex;if(i>=0)for(let j=0;j<3;j++){
      for(const prefix of ['ComboBoxP','SpeedButtonP'])c.get(prefix+(j+1))._node.props.Tag=18+i*3+j;
      c.get('ComboBoxP'+(j+1)).querySelector('select').selectedIndex=state.slots[18+i*3+j]?.type??-1;
    }
    commandOperation(state.steps[i]??-1);
  }
  if(name==='SpeedButtonAdd'){
    const select=c.get('ComboBoxOper').querySelector('select'),index=select.selectedIndex;if(index<0)return;
    const op=operations[index],count=op.count===-3?3:Math.max(0,op.count);
    for(let i=1;i<=count;i++)if(c.get('ComboBoxP'+i).querySelector('select').selectedIndex<0)throw Error(`Please select ${['1st','2nd','3rd'][i-1]} param generator.`);
    if(state.steps.length<10){
      const i=state.steps.length;state.steps.push(index);for(let j=0;j<3;j++){state.slots[18+i*3+j]=state.slots[6+j];state.slots[6+j]=null;
        c.get('ComboBoxP'+(j+1)).querySelector('select').selectedIndex=-1;for(const prefix of ['ComboBoxP','SpeedButtonP'])c.get(prefix+(j+1))._node.props.Tag=6+j;
      }select.selectedIndex=-1;commandOperation(-1);commandStepList();
    }
  }
  if(name==='SpeedButtonRemove'){
    const i=c.get('ListBoxOp').querySelector('select').selectedIndex;
    if(i>=0){state.steps.splice(i,1);for(const g of state.slots.slice(18+i*3,21+i*3))closeGenerator(g);state.slots.splice(18+i*3,3);state.slots.push(null,null,null);commandStepList();}
  }
  if(name==='BitBtnGO'){
    if(command.running){
      const current=command;
      if(current.stopDecision)return;
      current.stopDecision=message('Abort operation?','Confirm',['Yes','No']).then(choice=>{
        current.abortRequested=choice==='Yes';
      });
      try{await current.stopDecision;}finally{current.stopDecision=null;}
      return;
    }
    return runCommand();
  }
  if(name==='BitBtnSave'){
    const filenameValue=await saveStoredPreset('SaveGenDialog',()=>{
      const text=encodeGST(commandRead(),resources.recovered,decimalSeparator);
      return {bytes:text,text};
    },command.loadedSettingsName??'');
    if(filenameValue){
      command.settingsName=filenameValue;
      command.label.textContent='Command tool - '+filenameValue;
      presetLoadNames.set('OpenGenDialog',filenameValue);
    }
  }
  if(name==='BitBtnLoad'){
    const preset=await chooseStoredSettings('OpenGenDialog','Saved generator settings');
    if(preset){
      const previous=commandRead();
      let loaded,warning;
      try{loaded=decodeGST(preset.text,previous,resources.recovered,operations,decimalSeparator);}
      catch(error){
        if(!(error instanceof CommandPresetError))throw error;
        loaded=error.state;warning=error.message;
      }
      for(const [i,gen] of previous.slots.entries())if(gen!==loaded.slots[i])closeGenerator(gen);
      command.state=loaded;commandDisplay();
      if(warning){await message(warning,'EFX');return;}
      command.loadedSettingsName=preset.name;
      command.settingsName=preset.name;
      command.label.textContent='Command tool - '+preset.name;
    }
  }
  commandEnable();
}
toolbar.onpointermove=e=>{
  statusPicture=null;
  statusHint.textContent=e.target.closest('button')?.dataset.statusHint??'';
};
desktop.onpointermove=e=>{
  if(e.target!==desktop)return;
  statusPicture=null;
  statusHint.textContent='';
  statusPosition.textContent='';
};
document.querySelector('#open-picture').onchange=safe(async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(file)await openFile(file);
});
desktop.ondragover=e=>e.preventDefault();
const openDroppedPictures=safe(async(files,handles)=>{
  for(const [index,file] of files.entries()){
    const handle=await handles[index];
    const fileHandle=handle?.kind==='file'&&handle.name===file.name?handle:null;
    await openFile(file,{dropped:true,fileHandle});
  }
});
let pendingPictureDrop=Promise.resolve();
desktop.ondrop=e=>{
  e.preventDefault();
  // The drop event's file handles must be requested synchronously. Finish
  // opening this group in drag order even if lookup finishes out of order.
  const files=[...e.dataTransfer.files];
  const items=[...e.dataTransfer.items].filter(item=>item.kind==='file');
  const handles=items.length===files.length?items.map((item,index)=>
    pictureType(files[index].name)?item.getAsFileSystemHandle?.().catch(()=>null):null):[];
  pendingPictureDrop=pendingPictureDrop.then(()=>openDroppedPictures(files,handles));
  return pendingPictureDrop;
};
document.addEventListener('pointerdown',e=>{
  if(e.button===2)releasedDragWithRightHeld=false;
  if(!e.target.closest('.menu,.context-menu')){for(const n of document.querySelectorAll('details.menu'))n.open=false;document.querySelector('.context-menu')?.remove();}
});
function dropTarget(e){
  const {clientX:x,clientY:y}=e,hit=document.elementFromPoint(x,y);
  const doc=hit&&docs.find(d=>d.window.contains(hit));if(!doc?.canvas)return null;
  const canvas=doc.canvas.getBoundingClientRect(),area=doc.canvas.closest('.image-area');
  const view=area.getBoundingClientRect(),top=view.top+area.clientTop,left=view.left+area.clientLeft;
  // The topmost window may own a resize grip over its last content pixels.
  // Test its visible canvas, never a hidden document underneath its chrome.
  return x>=Math.max(canvas.left,left)&&x<Math.min(canvas.right,left+area.clientWidth)&&
    y>=Math.max(canvas.top,top)&&y<Math.min(canvas.bottom,top+area.clientHeight)?doc:null;
}
function rectangleOutline(width,height){
  const path=new Path2D();if(!width||!height)return path;
  // The native dashed rectangle traverses anticlockwise from its top-right corner.
  const corners=[[width-1,0],[0,0],[0,height-1],[width-1,height-1],[width-1,0]];
  const pixels=new Set();let phase=0;
  for(let i=0;i<4;i++){
    let [x,y]=corners[i];const [endX,endY]=corners[i+1],dx=Math.sign(endX-x),dy=Math.sign(endY-y);
    for(;x!==endX||y!==endY;x+=dx,y+=dy){
      if(phase++%6<3){
        const k=y*width+x;
        if(pixels.has(k))pixels.delete(k);else pixels.add(k);
      }
    }
  }
  for(const k of pixels)path.rect(k%width,div(k,width),1,1);
  return path;
}
function invertPictureOutline({doc,x,y,path}){
  const ctx=doc.canvas.getContext('2d');ctx.save();
  ctx.globalCompositeOperation='difference';ctx.fillStyle='#fff';ctx.translate(x,y);ctx.fill(path);
  ctx.restore();
}
function showDropOutline(next){
  if(dropPreview&&next&&dropPreview.doc===next.doc&&dropPreview.x===next.x&&dropPreview.y===next.y&&dropPreview.path===next.path)return;
  if(dropPreview)invertPictureOutline(dropPreview);
  dropPreview=next;
  if(next)invertPictureOutline(next);
}
function finishBarDrop(source,e){
  const part=source.dragPart;
  source.dragPart=null;
  if(dropTarget(e)!==source)return;
  const to=barAt(source,coordinates(e,source));
  if(to.x===part.region.x&&to.y===part.region.y)return;
  if(settings.barAction===0){
    const other=source.image.crop(to.x,to.y,to.w,to.h);
    source.image.paste(other,part.region.x,part.region.y);
  }
  source.image.paste(part.image,to.x,to.y);markModified(source);draw(source);refresh();
}
function finishPictureDrop(source,e,position=e){
  showDropOutline(null);
  const part=source.dragPart;source.dragPart=null;
  const target=dropTarget(position);if(!target)return;
  releasedDragWithRightHeld=Boolean(e.buttons&2);
  const point=coordinates(position,target);
  // The drop menu operates on the target without activating its MDI window.
  void dropMenu(target,part.image,point,position.clientX,position.clientY).catch(error=>message(error.message));
}
document.addEventListener('pointermove',e=>{
  const source=docs.find(d=>d.dragPart);
  if(!source||source.mode===2){showDropOutline(null);return;}
  const part=source.dragPart;
  part.pointer=e;
  const target=dropTarget(e);
  if(!target){showDropOutline(null);return;}
  part.outline??=rectangleOutline(part.image.width,part.image.height);
  showDropOutline({doc:target,...coordinates(e,target),path:part.outline});
});
document.addEventListener('pointercancel',()=>{
  showDropOutline(null);
  releasedDragWithRightHeld=false;
  for(const d of docs)d.dragPart=null;
});
document.addEventListener('mouseup',e=>{
  if(e.button===2){releasedDragWithRightHeld=false;return;}
  if(e.button!==0)return;
  // Pointerup waits for every mouse button. EFX uses physical Left up.
  const doc=docs.find(d=>d.selecting);
  if(doc)finishSelection(doc);
  const source=docs.find(d=>d.dragPart);
  if(!source)return;
  if(source.mode===2)finishBarDrop(source,e);
  else {
    const pointer=source.dragPart.pointer;
    // Mouseup rounds the coordinates that the last PointerEvent can express exactly.
    const samePoint=Math.trunc(pointer.clientX)===e.clientX&&Math.trunc(pointer.clientY)===e.clientY;
    finishPictureDrop(source,e,samePoint?pointer:e);
  }
});
document.addEventListener('pointerup',e=>{
  const source=docs.find(d=>d.dragPart);if(!source)return;
  if(source.mode===2){
    if(e.pointerType!=='mouse')finishBarDrop(source,e);
  }else if(e.pointerType!=='mouse'||e.button===0)finishPictureDrop(source,e);
});
async function dropMenu(target,source,point,screenX,screenY){
  showContext(getNode(forms.TMDICHILD,'PopupMenu2').children,screenX,screenY,safe(async node=>{
    const id=node.props.Tag??0,w=source.width,h=source.height;
    if(node.name==='At1'){
      const p=await parameters('Drop At:',[numeric(0,target.image.width-1,point.x,'X Position.'),numeric(0,target.image.height-1,point.y,'Y Position.')]);
      if(p)point={x:p[0],y:p[1]};return dropMenu(target,source,point,screenX,screenY);
    }
    if(node.name==='PasteMenuItem')target.image=source.clone();
    else if(node.name==='Masc1'){
      const file=await chooseSettings(pictureAccept);if(!file)return;
      try{const mask=await decodePicture(await file.arrayBuffer(),pictureType(file.name));combineMasked(target.image,source,mask,point.x,point.y);}catch{throw Error('Operaci nelze provést.');}
    }else{
      let p=0;
      if(id!==300){
        const spec=id===410?numeric(0,100,0,'Const. factor.'):id===420?numeric(1,w,1,'X-Incremental to:'):id===430?numeric(1,h,1,'Y-Incremental to:'):id===440?numeric(1,w,1,'X-Decremental to:'):id===450?numeric(1,h,1,'Y-Decremental to:'):id===520?numeric(1,40,1,'Array size.'):id===530?numeric(0,div(Math.max(w,h),2),0,'Factor.'):numeric(1,div(id===540?h:w,2),1,'Line width.');
        const result=await parameters(id===520?'Chess Board':id===530?'Eye':id===540?'Hor. lines':id===550?'Vert. lines':'Combine',[spec]);if(!result)return;p=result[0];
      }combine(target.image,source,point.x,point.y,id,p);
    }
    markModified(target);draw(target);refresh();
  }));
}
const textControl=e=>e.target.closest?.('input,select,textarea,[contenteditable]:not([contenteditable="false"])');
document.addEventListener('paste',e=>{
  if(!active||command?.running||document.querySelector('.modal-shade')||textControl(e))return;
  e.preventDefault();
  const target=active;
  // ClipboardEvent data is only available while the paste event is dispatched.
  const picture=clipboard.readEvent(e.clipboardData);
  void safe(async()=>{pastePicture(target,await picture);refresh();})();
});
document.addEventListener('keydown',safe(async e=>{
  if(command?.running)return;
  if(e.key==='Escape'){document.querySelector('.context-menu')?.remove();return;}
  if(document.querySelector('.modal-shade')||textControl(e))return;
  const shortcuts={'n':'FileNewItemClick','o':'FileOpenItemClick','s':'FileSaveItemClick','r':'ReloadBtnClick','c':'CopyItemClick','l':'LastEffectItemClick','t':'CommandToolItemClick','b':'BarsSizeItemClick','f4':'FileCloseItemClick'};
  if(e.ctrlKey&&!e.altKey&&!e.metaKey&&['F6','Tab'].includes(e.key)){
    if(active){e.preventDefault();switchImage(e.shiftKey);}
  }
  else if(e.ctrlKey&&shortcuts[e.key.toLowerCase()]){e.preventDefault();await dispatch({props:{OnClick:shortcuts[e.key.toLowerCase()]}});}
  else if(!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey&&['F6','F7','F8'].includes(e.key)){e.preventDefault();await dispatch({props:{OnClick:'EditModeClick',Tag:Number(e.key.slice(1))-6}});}
  else if(e.key==='F1'){e.preventDefault();await showHelp();}
}));
document.querySelector('#exit').onclick=safe(()=>dispatch({props:{OnClick:'FileExitItemClick'}}));
document.querySelector('#maximize').onclick=()=>{const n=document.querySelector('#main');n.style.inset=n.style.inset==='0px'?'20px auto auto 20px':'0px';n.style.width=n.style.inset==='0px'?'auto':'574px';n.style.height=n.style.inset==='0px'?'auto':'390px';};
document.querySelector('#minimize').onclick=()=>{const n=document.querySelector('#main');n.style.height=n.style.height==='24px'?'390px':'24px';};
window.addEventListener('beforeunload',e=>{if(docs.some(d=>d.modified)){e.preventDefault();e.returnValue='';}});
// Read-only inspection used by the port's browser checks.
window.EFX={docs,resources,settings,get active(){return active;},get last(){return active?.last??null;}};
refresh();
