import {hasWindowsSaveSuffix,resolveWindowsSaveFilename,windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';

export function moireSaveTarget(draft, mode, previous='') {
  const extension=mode==='bitmap'?'.bmp':'.mmr';
  let name=draft.trim();
  const quoted=name.startsWith('"')&&name.endsWith('"');
  if(quoted)name=name.slice(1,-1);
  name=name.split(/[\\/]/).at(-1);
  if(!name)return null;
  const oldSuffix=windowsFileExtension(previous)===extension?previous.slice(-extension.length):extension;
  const promptTarget=resolveWindowsSaveFilename(quoted?'"'+name+'"':name,oldSuffix,[extension]);
  // The shell checks for an existing file before WinForms adds the default
  // suffix to a quoted bare filename. A quoted extension stays literal.
  const dot=name.lastIndexOf('.');
  const picker=quoted&&(dot<0||dot===name.length-1)?promptTarget+extension:promptTarget;
  const output=mode==='bitmap'&&!picker.endsWith('.bmp')&&!picker.endsWith('.BMP')?picker+'.bmp':picker;
  return {promptTarget,picker,output};
}

export function moireSaveDraft(picker='',mode='params') {
  const suffix=windowsFileExtension(picker);
  const filter=mode==='bitmap'?'.bmp':'.mmr';
  return suffix===filter||hasWindowsSaveSuffix(suffix)?picker.slice(0,-suffix.length):picker;
}
