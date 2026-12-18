export function folderPath(draft,current,windows) {
    const name=windows?draft.replaceAll('\\','/'):draft;
    if(name.startsWith('/')||windows&&/^[a-z]:/i.test(name))
        throw new Error('Choose a path inside the selected folder.');
    const path=[...current];
    for(const part of name.split('/')){
        if(part==='..'){
            if(!path.length)throw new Error('Choose a path inside the selected folder.');
            path.pop();
        }else if(part&&part!=='.')path.push(part);
    }
    return path;
}

export async function readLocalFolder(root,path,writable) {
    let directory=root;
    const location=[];
    for(const part of path){
        directory=await directory.getDirectoryHandle(part);
        location.push(directory.name);
    }
    const entries=new Map();
    for await(const [name,handle] of directory.entries()){
        if(handle.kind==='directory'){
            entries.set(name,{name,text:name+'/',directory:true});
        }else{
            try{
                const {size,lastModified}=await handle.getFile();
                entries.set(name,{name,text:name,directory:false,handle,size,modified:lastModified});
            }catch(error){
                if(error.name!=='NotFoundError')throw error;
            }
        }
    }
    return {root,path:location,directory,entries,writable};
}
