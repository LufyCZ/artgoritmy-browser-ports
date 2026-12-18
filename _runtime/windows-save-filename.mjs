// The native Windows dialog returns a pathname. In a browser download
// only its last component is meaningful.
export function windowsFileExtension(filename) {
    const dot=filename.lastIndexOf('.');
    if(dot<0||!filename.slice(0,dot).replaceAll('.',''))return '';
    return filename.slice(dot).toLowerCase();
}

// Shell-recognized suffixes observed on the Windows reference runner.
const windowsSuffixes=new Set(['.bmp','.dds','.dib','.gif','.ico','.jfif','.jpe','.jpeg','.jpg','.pdf','.png','.svg','.tif','.tiff','.webp']);

export function resolveWindowsSaveFilename(draft, defaultSuffix, filterSuffixes=[]) {
    let name=draft.trim();
    const quoted=name.startsWith('"')&&name.endsWith('"');
    if(quoted)name=name.slice(1,-1);
    name=name.split(/[\\/]/).at(-1);
    if(!name)return '';
    const extension=windowsFileExtension(name);
    if(!quoted&&!hasWindowsSaveSuffix(extension)&&!filterSuffixes.includes(extension))name+=defaultSuffix||'.png';
    return name;
}

export const hasWindowsSaveSuffix=extension=>windowsSuffixes.has(extension);
