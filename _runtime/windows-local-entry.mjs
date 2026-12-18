export async function findWindowsEntry(directory, name, kind) {
    try {
        return kind === 'file' ? await directory.getFileHandle(name) : await directory.getDirectoryHandle(name);
    } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
    }
    // Keep the existing spelling when the selected filesystem is case-sensitive.
    const key = name.toLowerCase();
    for await (const entry of directory.values()) {
        if (entry.name.toLowerCase() !== key) continue;
        if (entry.kind !== kind) throw new DOMException('The name is already in use.', 'TypeMismatchError');
        return entry;
    }
}
