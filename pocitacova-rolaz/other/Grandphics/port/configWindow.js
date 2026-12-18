import { el,button,dialog } from './gui.js';
import { loadConfig } from './configVariables.js';
export function check(parent,label,model,key,change=()=>{}){const input=el('input',{type:'checkbox',name:key,checked:!!model[key],onchange:()=>{model[key]=input.checked;change();}});parent.append(el('label',{class:'option'},input,label));return input;}
export function radios(parent,labels,model,key,change=()=>{}){labels.forEach((label,i)=>{const input=el('input',{type:'radio',name:key,value:i,checked:+model[key]===i,onchange:()=>{model[key]=i;change();}});parent.append(el('label',{class:'option'},input,label));});}
export function group(parent,title){const g=el('fieldset',{},el('legend',{text:title}));parent.append(g);return g;}
export function tabBook(parent) {
    const bar = el('div',{class:'tab-buttons'});
    const root = el('div',{class:'tabs'},bar);
    const panels = [];
    parent.append(root);
    return name => {
        const index = panels.length;
        const panel = el('div',{class:'horizontal tab-panel',hidden:index!==0});
        panels.push(panel);
        const control = button(name,()=>{
            panels.forEach((p,i)=>p.hidden=i!==index);
            Array.from(bar.children).forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
        });
        control.setAttribute('aria-pressed',String(index===0));
        bar.append(control);
        root.append(panel);
        return panel;
    };
}
export function saveOptions(parent,model,lowercase=false,change=()=>{}){const opt=group(parent,'Save options');check(opt,'Save opened images',model,'save_opened_images',change);radios(opt,['Save all','Save only project','Save only images'],model,'save_what',change);const names=group(parent,'Name of images');for(const [key,label]of [['save_name','Project name'],['save_order','Order'],['save_transf','Transformation name'],['save_ask','Ask for every name']])check(names,lowercase?label.toLowerCase():label,model,key,change);return names;}
const configurationDialogs = new WeakMap();

export function showConfiguration(env) {
    let d = configurationDialogs.get(env);
    if (!d) {
        d = createConfiguration(env);
        configurationDialogs.set(env,d);
    }
    d.show();
}

function createConfiguration(env) {
    const d = dialog('Configuration',{persistent:true});
    d.element.classList.add('configuration-dialog');
    const model = loadConfig();
    const tab = tabBook(d.content);
    const general = el('div',{class:'vertical'});
    tab('General').append(general);
    check(general,'Use same directories for opening and saving images and projects',model,'same_directories');
    check(general,'Hide unusable buttons',model,'hide_unusable_controls');

    const size = group(tab('Transformations'),'Window resizing');
    size.classList.add('configuration-window-size');
    const resizing = el('div',{class:'configuration-resizing'});
    const modes = el('div',{class:'configuration-resize-modes'});
    const limits = el('div',{class:'configuration-resize-limits'});
    resizing.append(modes,limits);
    size.append(resizing);
    radios(modes,['fit to image','maximally to:'],model,'resize_type');
    for (const [key,label] of [['resize_max_width','width:'],['resize_max_height','height:']]) {
        const input = el('input',{type:'number',name:key,value:model[key],min:0,max:10000000,
            step:'any','aria-label':label});
        function commit(delta=0) {
            const value = input.value==='' ? model[key] : Math.trunc(Number(input.value));
            model[key]=Math.max(0,Math.min(10000000,value+delta));
            input.value=model[key];
        }
        input.addEventListener('change',()=>commit());
        input.addEventListener('keydown',event=>{
            const delta={ArrowUp:100,ArrowDown:-100,Enter:0}[event.key];
            if (delta===undefined) return;
            event.preventDefault();
            commit(delta);
        });
        const buttons = el('span',{class:'configuration-spin-buttons'});
        for (const [direction,delta,glyph] of [['Increase',100,'▴'],['Decrease',-100,'▾']]) {
            const control=button(glyph,()=>commit(delta));
            control.setAttribute('aria-label',direction+' '+label.slice(0,-1));
            // FOX treats the arrows as part of the text spinner, not separate tab stops.
            control.tabIndex=-1;
            control.addEventListener('pointerdown',event=>event.preventDefault());
            buttons.append(control);
        }
        limits.append(el('span',{text:label}),el('span',{class:'configuration-spinner'},input,buttons));
    }

    const save = tab('Save');
    saveOptions(save,model);
    radios(group(save,'Replace existing images'),['Ask for new name','Replace',"Don't replace"],model,'save_replace');
    radios(group(tab('Open'),'Project'),['Open saved image','Repaint transformation'],model,'open_project');

    const reload = () => {
        Object.assign(model,loadConfig());
        for (const input of d.content.querySelectorAll('input[name]')) {
            const value = model[input.name];
            if (input.type==='checkbox') input.checked=!!value;
            else if (input.type==='radio') input.checked=+input.value===+value;
            else input.value=value;
        }
    };
    const persist = () => {
        localStorage.setItem('Grandphics.config',JSON.stringify(model));
        // The original applies these live globals on Save. Other dialog
        // values are registry entries, not bindings to the active project.
        for (const key of ['same_directories','hide_unusable_controls','resize_type','resize_max_width','resize_max_height']) {
            env.config[key]=model[key];
        }
        env.transforms.forEach(t=>t.refreshConfigControls?.());
    };
    const actions = el('div',{class:'actions'});
    const mnemonics = new Map([
        ['l',button('Load',reload)],['s',button('Save',persist)],['c',button('Close',()=>d.close())],
    ]);
    for (const [key,control] of mnemonics) {
        control.setAttribute('aria-keyshortcuts','Alt+'+key.toUpperCase());
        actions.append(control);
    }
    d.element.addEventListener('keydown',event=>{
        const control=mnemonics.get(event.key.toLowerCase());
        if (control && event.altKey && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            control.focus();
            control.click();
        }
    });
    d.content.append(actions);
    return d;
}
