import { el,button,dialog,textDialog } from './gui.js';
import { tabBook,saveOptions } from './configWindow.js';
import { addExtension,extensions } from './functions.js';

const projectDialogs = new WeakMap();

export async function showSaveDialog(env,transformation=null) {
    if (transformation) return showImageSaveDialog(env,transformation);
    let project = projectDialogs.get(env);
    if (!project) {
        project = createProjectDialog(env);
        projectDialogs.set(env,project);
    }
    return project.show();
}

function createProjectDialog(env) {
    const d = dialog('Save project',{persistent:true});
    d.element.classList.add('project-save-dialog');
    const model = env.config;
    const tab = tabBook(d.content);
    const file = tab('File');
    const grid = el('div',{class:'matrix project-save-fields'});
    const type = el('select',{'aria-label':'Images file type'});
    const name = el('input',{type:'text','aria-label':'Project name'});
    const filename = el('input',{type:'text','aria-label':'Project file',disabled:true});
    const directory = el('input',{type:'text','aria-label':'Directory',disabled:true});
    const example = el('input',{type:'text','aria-label':'Example name',disabled:true});
    example.title = 'Example, how the name of the image will be created\n- project name - name of current project\n- order - position of each transformation\n- transformation name - name of each transformation';
    const update = () => {
        example.value = [model.save_name?'project':'',model.save_order?'order':'',model.save_transf?'transformation':'']
            .filter(Boolean).join('_');
    };
    for (const [i,extension] of extensions.entries()) {
        type.append(el('option',{value:i,text:extension}));
    }
    name.addEventListener('input',()=>env.project_name=name.value);
    type.addEventListener('change',()=>env.SAVE_FILE_TYPE=+type.value);

    const changeProjectFile = async () => {
        const selected = await textDialog('Save project','Project file:',[directory.value,filename.value].filter(Boolean).join('/'));
        if (!selected?.trim()) return;
        const path = selected.trim().replaceAll('\\','/');
        const split = path.lastIndexOf('/');
        const basename = path.slice(split+1);
        if (!basename) return;
        env.project_save_name = filename.value = /\.gfx$/i.test(basename)?basename:basename+'.gfx';
        // Typing an absolute filename in the FOX picker does not navigate its directory view.
    };
    grid.append(
        el('span',{text:'Directory:'}),directory,button('Change...',changeProjectFile),
        el('span',{text:'Project file:'}),filename,el('span'),
        el('span',{text:'Project name:'}),name,el('span'),
        el('span',{text:'Images file type:'}),type,el('span'),
    );
    file.append(grid);
    saveOptions(tab('Options'),model,true,update).append(example);

    // FOX reuses the dialog object, including its current tab and name masks.
    // The global project name and the nested file picker are live even when
    // the outer dialog is canceled. On the next Save As, start from that name.
    let resolve;
    const finish = result => {
        const pending = resolve;
        resolve = undefined;
        d.close();
        pending?.(result);
    };
    const cancel = button('Cancel',()=>finish(null));
    const save = button('Save',()=>finish({filename:filename.value,type:+type.value}));
    cancel.setAttribute('aria-keyshortcuts','Alt+C');
    save.setAttribute('aria-keyshortcuts','Alt+S');
    d.content.append(el('div',{class:'actions'},cancel,save));
    d.element.addEventListener('cancel',event=>{
        event.preventDefault();
        finish(null);
    });
    d.element.addEventListener('keydown',event=>{
        if (!event.altKey || event.ctrlKey || event.metaKey) return;
        const action = {c:cancel,s:save}[event.key.toLowerCase()];
        if (!action) return;
        event.preventDefault();
        action.click();
    });
    return {show:()=>new Promise(complete=>{
        resolve = complete;
        name.value = env.project_name;
        directory.value = env.save_directory;
        type.value = env.SAVE_FILE_TYPE;
        env.project_save_name = filename.value = (env.project_name+'.gfx').split(/[\\/]/).at(-1);
        update();
        d.show();
    })};
}

function replaceImageSuffix(filename,extension) {
    if (!filename) return filename;
    const drive = /^[a-z]:/i.test(filename) ? 2 : 0;
    const start = Math.max(drive,filename.lastIndexOf('/')+1,filename.lastIndexOf('\\')+1);
    const dot = filename.lastIndexOf('.');
    const stem = dot > start ? filename.slice(0,dot) : filename;
    return stem+'.'+extension;
}

function showImageSaveDialog(env,transformation) {
    return new Promise(resolve=>{
        const d = dialog('Save image');
        const grid = el('div',{class:'matrix',style:{gridTemplateColumns:'auto auto'}});
        const type = el('select',{'aria-label':'Image file type'});
        const index = transformation.fileType < 0 ? env.SAVE_FILE_TYPE : transformation.fileType;
        // The global filter and the per-image filename are independent.
        const name = el('input',{
            type:'text',value:addExtension(env.getSaveFileName(transformation),index),'aria-label':'File name',
        });
        extensions.forEach((extension,i)=>type.append(el('option',{value:i,text:extension})));
        type.value = env.SAVE_FILE_TYPE;
        type.onchange = ()=>name.value = replaceImageSuffix(name.value,extensions[+type.value]);

        const accept = ()=>{
            if (!name.value) return;
            d.close();
            resolve({filename:name.value,type:+type.value});
        };
        const cancel = ()=>{
            d.close();
            resolve(null);
        };
        name.addEventListener('keydown',event=>{
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            accept();
        });
        grid.append(el('label',{text:'File name:'}),name,el('label',{text:'Files of type:'}),type);
        d.content.append(grid,el('div',{class:'actions'},button('Save',accept),button('Cancel',cancel)));
        d.element.addEventListener('cancel',()=>resolve(null));
        d.show();
    });
}
