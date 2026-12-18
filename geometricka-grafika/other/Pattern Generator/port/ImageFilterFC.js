import { getExtension } from './Utils.js';
export class ImageFilterFC {
  accept(name, isDirectory = false) { return isDirectory || ['svg', 'tiff', 'tif', 'jpeg', 'jpg', 'gif', 'bmp', 'png'].includes(getExtension(name)); }
  getDescription() { return '*.svg,*.tiff,*.tif,*.jpg,*.jpeg,*.png,*.bmp,*.gif'; }
}
