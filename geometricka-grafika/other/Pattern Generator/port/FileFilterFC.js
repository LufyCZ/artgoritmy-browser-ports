import { getExtension } from './Utils.js';
export class FileFilterFC {
  accept(name, isDirectory = false) { return isDirectory || getExtension(name) === 'txt'; }
  getDescription() { return '*.txt'; }
}
