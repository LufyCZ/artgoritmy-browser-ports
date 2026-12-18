import {hasWindowsSaveSuffix, resolveWindowsSaveFilename, windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';

export function saveDisplayName(name) {
  const suffix = windowsFileExtension(name.split(/[\\/]/).at(-1));
  return hasWindowsSaveSuffix(suffix) ? name.slice(0, -suffix.length) : name;
}

export function saveFileName(draft, type) {
  const suffix = '.' + type;
  const name = resolveWindowsSaveFilename(draft, suffix);
  // wx adds the filter suffix if the chooser returns an extensionless path,
  // including when double quotes suppress the shell's default extension.
  return name && !windowsFileExtension(name) ? name + suffix : name;
}
