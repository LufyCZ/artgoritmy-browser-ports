export function getExtension(name) {
  const i = name.lastIndexOf('.');
  return i > 0 && i < name.length - 1 ? name.substring(i + 1).toLowerCase() : null;
}
export class PPGFileFilter {
  getDescription() { return 'Pseudo Pollock Generator (*.PPG)'; }
  accept(name, directory = false) { return directory || getExtension(name) === 'ppg'; }
  toString() { return 'ppg'; }
}
