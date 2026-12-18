import { getExtension } from './PPGFileFilter.js';
export class SVGFileFilter {
  getDescription() { return 'Scalable Vector Graphics (*.SVG)'; }
  accept(name, directory = false) { return directory || getExtension(name) === 'svg'; }
  toString() { return 'svg'; }
}
