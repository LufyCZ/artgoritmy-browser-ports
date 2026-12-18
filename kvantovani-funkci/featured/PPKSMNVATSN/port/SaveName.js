import {resolveWindowsSaveFilename, windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';

const dialogSuffixes = ['.txt', '.png', '.tiff', '.jpg'];

export function resolveSaveName(draft, suffix) {
  const text = draft.trim();
  const filename = resolveWindowsSaveFilename(text, suffix, dialogSuffixes);
  // WPF's SaveFileDialog still supplies the filter suffix to a quoted name
  // without an extension. Quoting an explicit extension preserves it.
  if (filename && text.startsWith('"') && text.endsWith('"') && !windowsFileExtension(filename))
    return filename + suffix;
  return filename;
}
