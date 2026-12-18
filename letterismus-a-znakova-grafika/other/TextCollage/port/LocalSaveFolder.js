import { createSwingFolder } from '../../../../_runtime/swing-new-folder.mjs';
export { newFolderName } from '../../../../_runtime/swing-new-folder.mjs';

export async function scanSaveFolder(root) {
  const directories = new Map([['.',root]]);
  const entries = [];
  for (const [path,handle] of directories) {
    for await (const [leaf,entry] of handle.entries()) {
      const name = path === '.' ? leaf : path + '/' + leaf;
      if (entry.kind === 'directory') {
        directories.set(name,entry);
        entries.push({name,directory:true});
      } else {
        try {
          const {size,lastModified} = await entry.getFile();
          entries.push({name,directory:false,size,modified:lastModified});
        } catch (error) {
          if (error.name !== 'NotFoundError') throw error;
        }
      }
    }
  }
  return {root,directories,entries};
}

export async function writeLocalImage(folder, path, image) {
  const index = path.lastIndexOf('/');
  const directory = folder.directories.get(index < 0 ? '.' : path.slice(0,index));
  if (!directory) throw new Error('java.io.IOException: Save folder is unavailable');
  const target = await directory.getFileHandle(path.slice(index + 1),{create:true});
  // The original opens JPEG output with ImageOutputStream at byte zero,
  // whereas ImageIO's PNG file overload replaces the file.
  await image.stream().pipeTo(await target.createWritable({keepExistingData:image.type === 'image/jpeg'}));
}

export async function createLocalSaveDirectory(folder, parent, initial, desired, windows) {
  const directory = folder.directories.get(parent);
  const {handle,conflict} = await createSwingFolder(directory,initial,desired,windows);
  const path = parent === '.' ? handle.name : parent + '/' + handle.name;
  folder.directories.set(path,handle);
  folder.entries.push({name:path,directory:true});
  return {path,conflict};
}
