export { compareFileDetails, renderFileDetails } from '../../../../_runtime/swing-file-details.mjs';

const modificationKey = 'TextCollage.modified';

export function fileTimestamps() {
  const timestamps = Object.create(null);
  try { Object.assign(timestamps,JSON.parse(localStorage.getItem(modificationKey) || '{}')); }
  catch { /* Older saves may have no usable timestamp data. */ }
  return timestamps;
}

export function updateFileTimestamps(update) {
  const timestamps = fileTimestamps();
  update(timestamps);
  // The saved image and folder tree are authoritative. Timestamps are
  // optional for existing saves and when local storage is full.
  try { localStorage.setItem(modificationKey,JSON.stringify(timestamps)); }
  catch { return fileTimestamps(); }
  return timestamps;
}

export function imageBytes(data) {
  const length = data.length - data.indexOf(',') - 1;
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return Math.floor(length*3/4) - padding;
}
