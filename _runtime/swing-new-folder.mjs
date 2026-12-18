export function newFolderName(exists, windows) {
  const base = windows ? 'New Folder' : 'NewFolder';
  let name = base;
  for (let suffix = windows ? 2 : 1; suffix < 100 && exists(name); suffix++)
    name = windows ? `${base} (${suffix})` : `${base}.${suffix}`;
  if (exists(name)) throw new Error('Directory already exists: ' + name);
  return name;
}

export async function createSwingFolder(directory, initial, desired, windows) {
  const key = name => windows ? name.toLowerCase() : name;
  const names = new Set();
  for await (const name of directory.keys()) names.add(key(name));
  const exists = name => names.has(key(name));
  const conflict = Boolean(desired && exists(desired));
  let name = initial;
  if (desired && !conflict) name = desired;
  else if (exists(initial)) name = newFolderName(exists,windows);
  return {handle:await directory.getDirectoryHandle(name,{create:true}),conflict};
}
