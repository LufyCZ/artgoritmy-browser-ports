import {hasWindowsSaveSuffix, windowsFileExtension} from '../../../../_runtime/windows-save-filename.mjs';
import {findWindowsEntry} from '../../../../_runtime/windows-local-entry.mjs';

const recognized = suffix => suffix === '.bin' || hasWindowsSaveSuffix(suffix);

function savePath(draft) {
    let path = draft.trim();
    const quoted = path.startsWith('"') && path.endsWith('"');
    if (quoted) path = path.slice(1, -1);
    return {path, quoted};
}

export function dronSaveName(draft) {
    const {path, quoted} = savePath(draft);
    const name = path.split(/[\\/]/).at(-1);
    if (!name || /[<>:"|?*\x00-\x1f]/.test(name) || name === '.' || name === '..') return null;
    const suffix = windowsFileExtension(name);
    // The shell appends .png to unrecognized unquoted suffixes. WinForms
    // also adds its suffix after the picker if a quoted name has no extension.
    const prompt = quoted || recognized(suffix) ? name : name + '.png';
    const output = quoted && (!suffix || suffix === '.') ? prompt + '.png' : prompt;
    return {prompt, output};
}

export function dronSaveDraft(filename) {
    const suffix = windowsFileExtension(filename);
    return recognized(suffix) ? filename.slice(0, -suffix.length) : filename;
}

export async function dronLocalSaveTarget(folder, draft, output) {
    const {path} = savePath(draft);
    const outside = () => new Error('Zadejte název souboru ve vybrané složce.');
    if (/^(?:[\\/]|[a-z]:)/i.test(path)) throw outside();
    const parent = folder.path.slice();
    for (const part of path.split(/[\\/]/).slice(0, -1)) {
        if (!part || part === '.') continue;
        if (part === '..') {
            if (!parent.length) throw outside();
            parent.pop();
        } else {
            parent.push(part);
        }
    }
    let directory = folder.root;
    const resolved = [];
    for (const part of parent) {
        directory = await findWindowsEntry(directory, part, 'directory');
        if (!directory) throw new Error('Složka neexistuje.');
        resolved.push(directory.name);
    }
    const entry = await findWindowsEntry(directory, output, 'file');
    return {directory, entry, folder:{root:folder.root, path:resolved}};
}
