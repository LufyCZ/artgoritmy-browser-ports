import {hasWindowsSaveSuffix, resolveWindowsSaveFilename, windowsFileExtension as collageFileExtension} from '../../../../_runtime/windows-save-filename.mjs';
export {windowsFileExtension as collageFileExtension} from '../../../../_runtime/windows-save-filename.mjs';

const extraSuffixes=['.avif'];
export const collageSaveName=(draft,filter)=>resolveWindowsSaveFilename(draft,filter,extraSuffixes);

export function collageFilterDraft(draft, previousSuffix, selectedSuffix) {
    if(!selectedSuffix||selectedSuffix===previousSuffix||draft.startsWith('"'))return draft;
    const filename=draft.split(/[\\/]/).at(-1);
    const extension=collageFileExtension(filename);
    return hasWindowsSaveSuffix(extension)||extraSuffixes.includes(extension)?draft.slice(0,-extension.length):draft;
}
