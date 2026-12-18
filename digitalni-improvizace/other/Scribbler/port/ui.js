import { Color } from './java.js';
import { models } from '../../../../_runtime/swing-color.mjs';
import { chooserFields, mountModelEditor, swingChooserFocus } from '../../../../_runtime/swing-chooser-editor.mjs';
import { SWING_SWATCHES } from '../../../../_runtime/swing-swatches.mjs';
import { swingTrack } from '../../../../_runtime/swing-track.mjs';
import { java8Unsigned } from '../../../../_runtime/java8-digits.mjs';
import { compileFileGlob, isFileGlob } from '../../../../_runtime/swing-file-glob.mjs';
import { swingFileList } from '../../../../_runtime/swing-file-list.mjs';
import { compareFileDetails, renderFileDetails } from '../../../../_runtime/swing-file-details.mjs';
import { createSwingFolder, newFolderName } from '../../../../_runtime/swing-new-folder.mjs';
import { folderPath, readLocalFolder } from './LocalFolder.js';

const windowsFileNames=/^Win/i.test(globalThis.navigator?.platform??'');

const rgba=color=>[color.r,color.g,color.b,color.a];
export const $=id=>document.getElementById(id);
export function element(tag,attrs={},text='') {
    const e=document.createElement(tag); Object.assign(e,attrs); e.textContent=text; return e;
}
export function dialog(title,{escapeCloses=true}={}) {
    const d=element('dialog'), header=element('header',{className:'titlebar'}), label=element('span',{},title);
    const close=element('button',{type:'button','ariaLabel':'Close'},'×'), body=element('div',{className:'dialogBody'});
    header.append(label,close);d.append(header,body);document.body.append(d);
    d.setAttribute('aria-label',title);
    close.onclick=()=>d.close('window');
    d.oncancel=e=>{e.preventDefault();if(escapeCloses)d.close('window');};
    return {d,body,titleClose:close,show:()=>new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue),{once:true});d.showModal();})};
}
export function editorDialog(title,{hasDefaultButton=false}={}) {
    const box=dialog(title,{escapeCloses:false});
    box.titleClose.tabIndex=-1;
    // Swing's ordinary dialog buttons activate with Space. A root-pane
    // default is needed for Enter, which only About has among these forms.
    if(!hasDefaultButton)box.d.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&e.target.matches('button'))e.preventDefault();
    });
    return box;
}
export function buttons(box,left,right) {
    const row=element('div',{className:'dialogButtons'});
    const a=element('button',{},left),b=element('button',{},right);
    a.onclick=()=>box.d.close('cancel');b.onclick=()=>box.d.close('ok');row.append(a,b);box.body.append(row);
    return {a,b};
}
export async function message(text,title='Error',options=['OK'],focus=0) {
    const box=dialog(title);box.body.append(element('div',{className:'message'},text));
    const row=element('div',{className:'dialogButtons'});
    const choices=options.map((s,i)=>{
        const button=element('button',{type:'button'},s);
        button.onclick=()=>box.d.close(String(i));
        return button;
    });
    const defaultChoice=choices[focus];
    defaultChoice.classList.add('messageDefault');
    // Swing's titlebar close is clickable but outside the option pane's
    // focus cycle. Enter always uses the initial default; Space uses focus.
    box.titleClose.tabIndex=-1;
    let enterPressed=false;
    box.d.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){
            e.preventDefault();
            if(!e.repeat)enterPressed=!(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey);
        }else if(e.key==='Tab'&&!e.isComposing&&!(e.altKey||e.ctrlKey||e.metaKey)){
            e.preventDefault();
            const i=choices.indexOf(document.activeElement);
            choices[i<0?focus:(i+(e.shiftKey?-1:1)+choices.length)%choices.length].focus();
        }
    };
    box.d.onkeyup=e=>{
        if(e.key==='Enter'&&enterPressed){
            enterPressed=false;
            defaultChoice.click();
        }
    };
    box.d.addEventListener('focusout',e=>{if(!box.d.contains(e.relatedTarget))enterPressed=false;});
    row.append(...choices);
    box.body.append(row);const result=box.show();defaultChoice.focus();
    const value=await result;box.d.remove();return value==='window'?-1:Number(value);
}
export function slider(rows,id,label,min,max,value,changed=()=>{}) {
    const caption=element('label',{htmlFor:id},label),range=element('input',{type:'range',id,min,max,step:1,value});
    const text=element('input',{type:'text',id:id+'Text',value:String(value),ariaLabel:label});
    range.oninput=()=>{text.value=range.value;changed(Number(range.value));};
    text.oninput=()=>{
        // BeansBinding converts with Integer.parseInt, not Number or a
        // locale format. Java 8 accepts BMP decimal digits and ASCII signs.
        const draft=text.value, signed=draft[0]==='-'||draft[0]==='+';
        const magnitude=java8Unsigned(signed?draft.slice(1):draft,10);
        if(magnitude===undefined || magnitude>(draft[0]==='-'?2147483648:2147483647))return;
        const old=range.value;range.value=String(draft[0]==='-'?-magnitude:magnitude);
        if(old!==range.value) changed(Number(range.value));
        // BeansBinding clamps the slider but leaves the typed text alone.
        // Rewriting "0" to "1", for instance, changes the next digit's input.
    };
    range.addEventListener('keydown',e=>{
        const old=range.value, current=Number(old), block=Math.max(1,Math.trunc((max-min)/10));
        let next;
        switch(e.key){
            case 'ArrowLeft':case 'ArrowDown': next=current-1;break;
            case 'ArrowRight':case 'ArrowUp': next=current+1;break;
            case 'PageDown': next=current-block;break;
            case 'PageUp': next=current+block;break;
            case 'Home': next=min;break;
            case 'End': next=max;break;
            default:return;
        }
        e.preventDefault();
        // Swing's corresponding input-map entries have no modifiers.
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return;
        range.value=String(next);
        if(range.value!==old)range.dispatchEvent(new Event('input',{bubbles:true}));
    });
    rows.append(caption,range,text);return swingTrack(range,{thumbWidth:15});
}
export function fieldset(parent,title) {
    const field=element('fieldset');if(title) field.append(element('legend',{},title));
    parent.append(field);return field;
}
export function colorField(rows,id,label,title,initial,onchange,openInitial=null) {
    rows.append(element('label',{htmlFor:id},label));
    const wrap=element('div',{className:'colorField'}),text=element('input',{type:'text',id,readOnly:true}),button=element('button',{},'zvoliť');
    let color=initial;
    function set(c) {color=c;text.value=c.hex();text.style.background=c.toString();text.style.color=c.inverseColor().hex();}
    button.onclick=async()=>{const c=await chooseColor(title,openInitial?openInitial():color);if(c){set(c);onchange(c);}};
    set(color);wrap.append(text,button);rows.append(wrap);
    return {set,get:()=>color};
}
export async function chooseColor(title,initial) {
    const box=dialog(title),tabs=element('div',{className:'colorTabs',role:'tablist'});
    const controls=element('div',{className:'colorControls',role:'tabpanel',id:'scribbler-color-controls'});
    box.titleClose.tabIndex=-1;
    const preview=element('div',{className:'sample'},'Sample Text  Sample Text');
    let color=initial;
    const update=c=>{color=c;preview.style.color=c.toString();};
    const panels=new Map();
    const recent=Array(35).fill('#eeeeee'), swatchCursor={palette:0,recent:0};
    function swatches(){
        const wrapper=element('div',{className:'swatchPanel'}),list=element('div',{className:'swatchHistory'});
        function group(key,className,name,columns,colors,select){
            const grid=element('div',{className,role:'group',ariaLabel:name});
            const cells=colors.map((hex,i)=>{
                const cell=element('button',{type:'button'});
                cell.onclick=()=>{move(i);select(colors[i]);};
                return cell;
            });
            function move(i,focus=false){
                cells[swatchCursor[key]].tabIndex=-1;
                swatchCursor[key]=i;cells[i].tabIndex=0;
                if(focus)cells[i].focus();
            }
            function refresh(){
                for(const [i,cell] of cells.entries()){
                    cell.title=cell.ariaLabel=colors[i];
                    cell.style.background=colors[i];
                    cell.tabIndex=i===swatchCursor[key]?0:-1;
                }
            }
            grid.onkeydown=e=>{
                if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
                const current=swatchCursor[key],column=current%columns;
                let next=current;
                switch(e.key){
                    case 'ArrowLeft':if(column>0)next--;break;
                    case 'ArrowRight':if(column+1<columns)next++;break;
                    case 'ArrowUp':if(current>=columns)next-=columns;break;
                    case 'ArrowDown':if(current+columns<colors.length)next+=columns;break;
                    case 'Home':next=0;break;
                    case 'End':next=colors.length-1;break;
                    case ' ':e.preventDefault();select(colors[current]);return;
                    default:return;
                }
                e.preventDefault();move(next,true);
            };
            grid.append(...cells);refresh();
            return {grid,refresh};
        }
        const choose=hex=>update(new Color(Number.parseInt(hex.slice(1),16)));
        const history=group('recent','recentSwatches','Recent swatches',5,recent,choose);
        const palette=group('palette','swatches','Swatch palette',31,SWING_SWATCHES,hex=>{
            choose(hex);recent.unshift(hex);recent.pop();history.refresh();
        });
        list.append(element('div',{},'Recent:'),history.grid);
        wrapper.append(palette.grid,list);controls.append(wrapper);
    }
    function modelPanel(space){
        const area=element('div',{className:'colorModel'});
        controls.append(area);
        mountModelEditor(area,{
            tab:space,color:rgba(color),panels,hexId:'chooserHex',
            sliderId:(_,i)=>'choose'+space+i,numberId:(_,i)=>'choose'+space+i+'Text',
            planeClass:'colorPlane',stripClass:'colorRamp',thumbWidth:15,
            onColor:value=>update(new Color(...value)),onAccept:()=>box.d.close('ok'),
        });
    }
    const names=['Swatches',...Object.keys(models)];
    const tabButtons=names.map(name=>{
        const button=element('button',{type:'button',role:'tab',id:'scribbler-color-'+name},name);
        button.setAttribute('aria-controls',controls.id);
        return button;
    });
    tabs.append(...tabButtons);
    let activeTab=0;
    function selectTab(index,focusPanel=false){
        if(controls.contains(document.activeElement))document.activeElement.blur();
        activeTab=index;
        controls.replaceChildren();
        tabButtons.forEach((button,i)=>{
            button.tabIndex=i===index?0:-1;
            button.setAttribute('aria-selected',String(i===index));
        });
        controls.setAttribute('aria-labelledby',tabButtons[index].id);
        if(index===0)swatches();else modelPanel(names[index]);
        const target=focusPanel?chooserFields(controls)[0]:tabButtons[index];
        target.focus();
    }
    tabButtons.forEach((button,i)=>{button.onclick=()=>{
        if(i!==activeTab)selectTab(i);
    };});
    box.body.append(tabs,controls,element('div',{},'Preview'),preview);
    const row=element('div',{className:'dialogButtons'});
    const ok=element('button',{type:'button',className:'messageDefault'},'OK');
    const cancel=element('button',{type:'button'},'Cancel');
    const reset=element('button',{type:'button'},'Reset');
    ok.onclick=()=>box.d.close('ok');
    cancel.onclick=()=>box.d.close('cancel');
    reset.onclick=()=>{update(initial);selectTab(activeTab);reset.focus();};
    row.append(ok,cancel,reset);
    box.body.append(row);
    let defaultPressed=false;
    box.d.onkeydown=e=>{
        if(e.isComposing||e.altKey||e.metaKey||e.defaultPrevented)return;
        swingChooserFocus(e,{tabs:tabButtons,index:activeTab,panel:controls,buttons:[ok,cancel,reset],selectTab});
        if(e.key==='Enter'){
            e.preventDefault();
            if(!e.repeat)defaultPressed=!e.ctrlKey&&!e.shiftKey;
        }
    };
    box.d.onkeyup=e=>{
        if(e.key==='Enter'&&defaultPressed){defaultPressed=false;ok.click();}
    };
    update(color);selectTab(0);
    const result=box.show();
    tabButtons[0].focus();
    const choice=await result;
    box.d.remove();
    return choice==='ok'?color:null;
}
export function download(blob,name) {
    const url=URL.createObjectURL(blob),link=element('a',{href:url,download:name});
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function fileDialog(title,chooser,{description,accept,files,browse,folderId}) {
    let local=folderId?chooser.localFolder:null;
    if(local){
        try{local=await readLocalFolder(local.root,local.path,local.writable);}
        catch(error){
            if(!(error instanceof DOMException))throw error;
            chooser.selectedFile=null;
            chooser.localSelection=null;
            local=null;
        }
        chooser.localFolder=local;
    }
    const box=dialog(title),rows=element('div',{className:'fileRows'}),input=element('input',{type:'text',value:chooser.draft,id:'saveFilename'});
    const select=element('select',{id:'fileFilter'});
    const listing=element('div',{id:'saveFiles',className:'saveFiles',ariaLabel:'Files'});
    const details=element('div',{id:'saveFileDetails',className:'saveFiles saveFileDetails',ariaLabel:'Files'});
    const views=element('div',{className:'fileViewButtons'});
    const columns=element('div',{className:'fileDetailHeaders'});
    const viewButtons=['List','Details'].map(name=>element('button',{type:'button',tabIndex:-1},name));
    const sortButtons=['Name','Size','Modified'].map(name=>element('button',{type:'button',tabIndex:-1,ariaLabel:name},name));
    const newFolder=element('button',{type:'button',tabIndex:-1,title:'Create New Folder',ariaLabel:'Create New Folder'},'New Folder');
    views.append(newFolder,...viewButtons);
    columns.append(...sortButtons);
    let view=chooser.view??'list',highlighted=null,finishFolderEdit=null,folderWrite;
    // The default Metal viewport fits six 22-pixel rows before wrapping.
    const rowsPerColumn=6;
    listing.style.setProperty('--file-rows',rowsPerColumn);
    const fontMeter=document.createElement('canvas').getContext('2d');
    const globOption=new Option(chooser.glob?.pattern??'','glob');
    select.add(new Option('All Files','all'));
    select.add(new Option(description,'format'));
    if(chooser.glob)select.add(globOption);
    select.value=chooser.filter??'all';
    rows.append(element('label',{htmlFor:'saveFilename'},'File Name:'),input,element('label',{htmlFor:'fileFilter'},'Files of Type:'),select);
    let openedFile=null,folderSelection=null;
    const selectFile=(name,directory)=>{
        chooser.selectedFile=name;
        chooser.localSelection=name!==null&&directory?{directory,name}:null;
    };
    const finishOpen=(file,handle,directory)=>{
        if(!file||!box.d.open)return;
        selectFile(file.name,directory);
        openedFile=handle?{file,handle,directory}:file;
        input.value=file.name;
        rememberScroll();
        box.d.close('ok');
    };
    const acceptUpload=()=>{
        const file=browse.files[0];
        browse.value='';
        finishOpen(file);
    };
    if(browse){
        const upload=element('button',{type:'button'},'Browse...');
        upload.onclick=()=>{
            browse.accept=select.value==='format'?'.gz':'';
            browse.click();
        };
        browse.addEventListener('change',acceptUpload);
        box.body.append(upload);
        if(typeof window.showOpenFilePicker==='function'){
            const editable=element('button',{type:'button'},'Open editable file…');
            editable.onclick=async()=>{
                const options={id:'scribbler-project'};
                if(select.value==='format'){
                    options.types=[{description:'Scribbler projects',accept:{'application/gzip':['.gz']}}];
                    options.excludeAcceptAllOption=true;
                }
                try {
                    const [handle]=await window.showOpenFilePicker(options);
                    if(handle&&box.d.open)finishOpen(await handle.getFile(),handle);
                } catch(error) {
                    if(box.d.open&&error.name!=='AbortError')await message(String(error.message??error));
                }
            };
            box.body.append(editable);
        }
    }
    let chooseFolder,up,useDownloads,location,folderBusy=false;
    const approveText=browse?'Open':'Save';
    const sessionLocation=browse?'Session files':'Downloads';
    if(folderId&&typeof window.showDirectoryPicker==='function'){
        const row=element('div',{className:'fileViewButtons'});
        location=element('output',{ariaLabel:browse?'Open location':'Save destination'});
        chooseFolder=element('button',{type:'button'},browse?'Open local folder...':'Choose save folder...');
        up=element('button',{type:'button',tabIndex:-1},'Up One Level');
        useDownloads=element('button',{type:'button'},browse?'Use session files':'Use downloads');
        row.append(location,chooseFolder,up,useDownloads);
        box.body.append(row);
    }
    box.body.append(views,listing,columns,details,rows);const {a,b}=buttons(box,'Cancel',approveText);
    const listActions={
        onSelect:file=>afterFolderEdit(()=>{
            if(local&&!local.entries.has(file.name))return;
            highlighted=file.name;
            selectFile(file.directory?null:file.name,local?.directory);
            if(!file.directory)input.value=file.name;
            if(local)b.textContent=file.directory?'Open':approveText;
        }),
        onApprove:()=>b.click(),
        onParent:folderId?()=>goUp(view==='details'?details:listing):undefined
    };
    const list=swingFileList(listing,{...listActions,rowsPerColumn});
    const detailList=swingFileList(details,{...listActions,renderOption:renderFileDetails,tableNavigation:true});
    const storedName=(filename,entries=local?.entries??files)=>entries.has(filename)?filename:windowsFileNames
        ?[...entries.keys()].find(name=>name.toLowerCase()===filename.toLowerCase()):undefined;
    const refresh=(keepHighlight=false)=>{
        let matches=()=>true;
        if(select.value==='glob')matches=chooser.glob.match;
        if(select.value==='format')matches=accept;
        if(chooser.selectedFile!==null&&!matches(chooser.selectedFile))selectFile(null);
        // Swing's Unix file view hides dotfiles while typed approval can still open them.
        const source=local?[...local.entries.values()]:[...files].map(([name,file])=>(
            {name,text:name,directory:false,size:file.size,modified:file.lastModified}));
        const entries=source.filter(({name,directory})=>(windowsFileNames||!name.startsWith('.'))&&(directory||matches(name)));
        entries.sort((a,b)=>compareFileDetails(a,b,chooser.sortKeys??[]));
        const index=keepHighlight?entries.findIndex(entry=>entry.name===highlighted):-1;
        if(index<0)highlighted=null;
        if(view==='details')detailList.replace(entries,index);
        else{
            const {fontSize,fontWeight,fontFamily}=getComputedStyle(listing);
            fontMeter.font=`${fontWeight} ${fontSize} ${fontFamily}`;
            const textWidth=entries.reduce((width,{name})=>Math.max(width,fontMeter.measureText(name).width),0);
            // Metal leaves room for the file icon and label insets.
            listing.style.setProperty('--file-column-width',`${Math.ceil(textWidth)+22}px`);
            list.replace(entries,index);
        }
        return entries;
    };
    let finishRename=null;
    for(const fileList of [listing,details])fileList.addEventListener('keydown',event=>{
        if(local||event.key!=='F2'||event.isComposing||event.shiftKey||event.ctrlKey||event.altKey||event.metaKey||
            event.target!==fileList||!highlighted||finishRename)return;
        const row=fileList.querySelector('[aria-selected=true]'),original=highlighted,file=files.get(original);
        if(!row||!file)return;
        event.preventDefault();
        const editor=element('input',{type:'text',value:original,className:'fileRename',ariaLabel:'New filename'});
        (row.querySelector('.file-name')??row).replaceChildren(editor);
        const finish=async (commit,restoreFocus=false)=>{
            finishRename=null;
            const name=editor.value.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
            let destination=original,conflict=false;
            if(commit&&name&&name!=='.'&&name!=='..'&&name!==original&&!name.includes('/')&&
                !(windowsFileNames&&/[\\<>:"|?*]/.test(name))){
                const existing=storedName(name);
                conflict=existing!==undefined&&existing!==original;
                if(!conflict){
                    const renamed=new File([file],name,{type:file.type,lastModified:file.lastModified});
                    files.delete(original);
                    files.set(name,renamed);
                    destination=name;
                }
            }
            if(chooser.selectedFile===original)chooser.selectedFile=input.value=destination;
            if(highlighted===original)highlighted=destination;
            refresh(true);
            if(conflict)await message(
                `Cannot rename ${original}: A file with the name you specified already exists. Specify a different file name.`,
                'Error Renaming File or Folder');
            if(restoreFocus&&box.d.open)fileList.focus();
        };
        finishRename=finish;
        editor.addEventListener('blur',()=>queueMicrotask(()=>{
            if(finishRename===finish&&box.d.open)finish(true);
        }));
        editor.onclick=editor.ondblclick=event=>event.stopPropagation();
        editor.onkeydown=event=>{
            event.stopPropagation();
            const tab=event.key==='Tab'&&!event.ctrlKey&&!event.altKey&&!event.metaKey;
            if(event.isComposing||(!tab&&!['Enter','Escape'].includes(event.key)))return;
            event.preventDefault();
            finish(event.key!=='Escape',true);
        };
        editor.focus();editor.select();
    });
    const rememberScroll=()=>{
        if(view==='details')chooser.detailsScrollTop=details.scrollTop;
        else chooser.scrollLeft=listing.scrollLeft;
    };
    const restoreScroll=()=>{
        if(view==='details')details.scrollTop=chooser.detailsScrollTop??0;
        else listing.scrollLeft=chooser.scrollLeft??0;
    };
    a.addEventListener('click',rememberScroll,true);
    box.titleClose.addEventListener('click',rememberScroll,true);
    box.d.addEventListener('cancel',rememberScroll,true);
    const paintView=()=>{
        const showDetails=view==='details';
        listing.hidden=showDetails;
        columns.hidden=details.hidden=!showDetails;
        for(const button of viewButtons)button.setAttribute('aria-pressed',String(button.textContent.toLowerCase()===view));
        const primary=chooser.sortKeys?.[0];
        for(const button of sortButtons){
            const direction=button.textContent.toLowerCase()===primary?.column?primary.direction:0;
            button.dataset.direction=String(direction);
            if(direction)button.setAttribute('aria-description',direction>0?'Ascending':'Descending');
            else button.removeAttribute('aria-description');
        }
    };
    for(const button of viewButtons)button.onclick=()=>afterFolderEdit(()=>{
        const next=button.textContent.toLowerCase();
        if(next===view)return;
        rememberScroll();
        view=chooser.view=next;
        paintView();refresh(true);
        if(highlighted===null)restoreScroll();
    });
    for(const button of sortButtons)button.onclick=()=>afterFolderEdit(()=>{
        const column=button.textContent.toLowerCase(),keys=chooser.sortKeys??[];
        const direction=keys[0]?.column===column?-keys[0].direction:1;
        chooser.sortKeys=[{column,direction},...keys.filter(key=>key.column!==column)];
        paintView();refresh(true);
    });
    const resetGlob=()=>{
        const previous=chooser.glob?.previous;
        if(previous===undefined)return;
        if(select.value==='glob'){
            select.value=previous;
            globOption.remove();
            chooser.glob=undefined;
            refresh();
        }else chooser.glob.previous=undefined;
    };
    select.onchange=()=>afterFolderEdit(()=>refresh());
    input.onfocus=()=>{
        highlighted=null;list.clearSelection();detailList.clearSelection();
        if(local)b.textContent=approveText;
    };
    input.oninput=()=>{if(local)highlighted=null;};
    const showLocation=()=>{
        newFolder.hidden=!local?.writable;
        newFolder.disabled=folderBusy||Boolean(finishFolderEdit||folderWrite);
        if(!chooseFolder)return;
        location.value=local?[local.root.name,...local.path].join('/'):sessionLocation;
        up.hidden=useDownloads.hidden=!local;
        up.disabled=folderBusy||!local?.path.length;
    };
    const setFolder=(folder,focus=input)=>{
        chooser.localFolder=local=folder;
        selectFile(null);
        highlighted=null;
        b.textContent=approveText;
        showLocation();
        refresh();
        focus.focus();
    };
    const afterFolderEdit=action=>{
        const pending=folderWrite??finishFolderEdit?.(true);
        if(!pending){action();return;}
        pending.then(allowed=>{if(allowed&&box.d.open)action();});
    };
    const withFolder=action=>afterFolderEdit(async()=>{
        if(folderBusy)return;
        folderBusy=b.disabled=chooseFolder.disabled=useDownloads.disabled=true;
        showLocation();
        try{await action();}
        catch(error){if(box.d.open&&error.name!=='AbortError')await message(String(error.message??error));}
        finally{
            folderBusy=b.disabled=chooseFolder.disabled=useDownloads.disabled=false;
            showLocation();
        }
    });
    const navigateTo=async (path,focus)=>{
        const folder=await readLocalFolder(local.root,path,local.writable);
        if(box.d.open)setFolder(folder,focus);
    };
    const goUp=(focus=input)=>{
        if(local?.path.length)withFolder(()=>navigateTo(local.path.slice(0,-1),focus));
    };
    if(chooseFolder){
        chooseFolder.onclick=()=>withFolder(async()=>{
            const options={id:folderId,mode:browse?'read':'readwrite'};
            if(local)options.startIn=local.directory;
            const root=await window.showDirectoryPicker(options);
            if(!box.d.open)return;
            const writable=!browse||Boolean(local?.writable&&await local.root.isSameEntry(root));
            const folder=await readLocalFolder(root,[],writable);
            if(box.d.open)setFolder(folder);
        });
        up.onclick=()=>goUp();
        useDownloads.onclick=()=>afterFolderEdit(()=>setFolder(null));
    }
    newFolder.onclick=()=>afterFolderEdit(()=>{
        if(!local?.writable||folderBusy)return;
        const folder=local;
        let initial;
        try{initial=newFolderName(name=>storedName(name,folder.entries)!==undefined,windowsFileNames);}
        catch(error){void message(String(error.message??error));return;}
        const previous=folder.entries.get(highlighted)?.directory?highlighted:null;
        selectFile(null);
        folder.entries.set(initial,{name:initial,text:initial+'/',directory:true});
        highlighted=previous??initial;
        b.textContent='Open';
        const fileList=view==='details'?details:listing;
        const index=refresh(true).findIndex(entry=>entry.name===initial);
        const row=fileList.children[index];
        const editor=element('input',{type:'text',value:initial,className:'fileRename',ariaLabel:'Folder name'});
        (row.querySelector('.file-name')??row).replaceChildren(editor);
        row.setAttribute('aria-label',initial+'/');
        const finish=(commit,restoreFocus=false)=>{
            if(!finishFolderEdit)return folderWrite;
            finishFolderEdit=null;
            editor.readOnly=true;
            const draft=editor.value.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g,'');
            const rename=commit&&draft!==initial;
            const invalid=!draft||draft==='.'||draft==='..'||/[/\\\0]/.test(draft)||
                windowsFileNames&&/[<>:"|?*]/.test(draft);
            folderWrite=(async()=>{
                let result,failure;
                try{result=await createSwingFolder(folder.directory,initial,rename&&!invalid?draft:undefined,windowsFileNames);}
                catch(error){failure=error;}
                folder.entries.delete(initial);
                const created=result?.handle.name;
                if(created)folder.entries.set(created,{name:created,text:created+'/',directory:true});
                if(!box.d.open)return false;
                let warning=null;
                if(rename&&invalid)warning='Cannot rename '+initial;
                else if(result?.conflict)warning=`Cannot rename ${initial}: A file with the name you specified already exists. Specify a different file name.`;
                highlighted=warning?previous??created:created??null;
                b.textContent=highlighted?'Open':approveText;
                refresh(true);
                if(failure)await message(String(failure.message??failure));
                else if(warning)await message(warning,'Error Renaming File or Folder');
                if(restoreFocus&&box.d.open)fileList.focus();
                return !warning&&!failure;
            })().finally(()=>{folderWrite=undefined;showLocation();});
            showLocation();
            return folderWrite;
        };
        finishFolderEdit=finish;
        editor.addEventListener('blur',()=>queueMicrotask(()=>{
            if(finishFolderEdit===finish&&box.d.open)finish(true);
        }));
        editor.onclick=editor.ondblclick=event=>event.stopPropagation();
        editor.onkeydown=event=>{
            event.stopPropagation();
            if(event.isComposing||!['Enter','Escape','Tab'].includes(event.key))return;
            event.preventDefault();
            finish(event.key!=='Escape',true);
        };
        showLocation();
        editor.focus();editor.select();
    });
    a.onclick=()=>afterFolderEdit(()=>box.d.close('cancel'));
    box.titleClose.onclick=()=>afterFolderEdit(()=>box.d.close('window'));
    box.d.oncancel=event=>{event.preventDefault();afterFolderEdit(()=>box.d.close('window'));};
    const applyGlob=pattern=>{
        const match=compileFileGlob(pattern,windowsFileNames);
        if(!match)return false;
        const previous=select.value==='glob'?chooser.glob.previous:select.value;
        chooser.glob={pattern,match,previous};
        globOption.textContent=pattern;
        select.add(globOption);
        select.value='glob';
        refresh();
        return true;
    };
    const approveLocalFile=async filename=>{
        const selected=local.entries.get(highlighted);
        if(selected?.directory){
            await navigateTo([...local.path,selected.name]);
            return;
        }
        if(!filename){resetGlob();input.focus();return;}
        const path=folderPath(filename,local.path,windowsFileNames);
        if(!path.length){await navigateTo([]);return;}
        const leaf=path.pop();
        const folder=await readLocalFolder(local.root,path,local.writable);
        if(!box.d.open)return;
        const stored=storedName(leaf,folder.entries);
        if(folder.entries.get(stored)?.directory){
            await navigateTo([...folder.path,stored]);
            return;
        }
        if(stored===undefined&&isFileGlob(leaf,windowsFileNames)){
            setFolder(folder);
            if(applyGlob(leaf))return;
        }
        resetGlob();
        chooser.localFolder=folder;
        const approvedName=stored??leaf;
        selectFile(approvedName,folder.directory);
        folderSelection=chooser.localSelection;
        if(browse){
            const handle=folder.entries.get(approvedName)?.handle;
            if(handle){
                finishOpen(await handle.getFile(),handle,folder.directory);
                return;
            }
        }
        input.value=filename;
        rememberScroll();
        box.d.close('ok');
    };
    paintView();
    showLocation();
    refresh();
    b.onclick=()=>{
        const filename=input.value.replace(/[\x00-\x20]+$/,'');
        if(local){withFolder(()=>approveLocalFile(filename));return;}
        const stored=storedName(filename);
        const existing=stored!==undefined;
        if(!existing&&isFileGlob(filename,windowsFileNames)){
            const path=windowsFileNames?filename.replaceAll('\\','/'):filename;
            const pattern=path.split('/').pop();
            if(applyGlob(pattern))return;
        }
        resetGlob();
        if(!filename){input.focus();return;}
        selectFile(filename);
        if(browse)openedFile=files.get(stored);
        input.value=filename;
        rememberScroll();
        box.d.close('ok');
    };
    box.d.onkeydown=e=>{
        if(e.key!=='Enter'||e.isComposing||(e.target!==input&&e.target!==a))return;
        e.preventDefault();
        // The filename editor also accepts Ctrl+Enter. Enter on Cancel
        // follows the chooser's default button, and Space activates Cancel.
        if(!(e.altKey||e.metaKey||e.shiftKey||(e.ctrlKey&&e.target===a)))b.click();
    };
    const result=box.show();
    restoreScroll();
    // Swing selects the remembered filename for immediate replacement.
    input.focus();input.select();
    const value=await result;
    chooser.draft=input.value;
    chooser.filter=select.value;
    browse?.removeEventListener('change',acceptUpload);
    box.d.remove();
    if(value!=='ok')return null;
    if(browse)return openedFile??chooser.selectedFile;
    return folderSelection??chooser.selectedFile;
}
