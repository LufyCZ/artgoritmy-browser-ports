import {resolveWindowsSaveFilename} from '../../../../_runtime/windows-save-filename.mjs';

// The Windows picker resolves the typed name before Delphi's save handler
// appends its own extension. An overwrite warning belongs to the picker
// target, which need not be the same as the file Delphi will finally write.
export function pollockSaveTarget(draft, extension) {
  let name=draft.trim();
  const quoted=name.startsWith('"')&&name.endsWith('"');
  if(quoted)name=name.slice(1,-1);
  name=name.split(/[\\/]/).at(-1).replace(/[. ]+$/,'');
  if(!name)return null;
  const picker=resolveWindowsSaveFilename(quoted?'"'+name+'"':name,extension,[extension]);
  const output=picker.toLowerCase().endsWith(extension)?picker:picker+extension;
  return {picker,output,stem:output.slice(0,-extension.length)};
}
