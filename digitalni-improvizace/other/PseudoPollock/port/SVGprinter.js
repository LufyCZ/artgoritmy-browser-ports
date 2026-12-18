import { getExtension } from './PPGFileFilter.js';
import { ColorToHexa } from './ColorToHexa.js';
import { floatString, doubleString } from './Java.js';
export class SVGprinter {
  constructor(bclist, ofile, canv) {
    this.file = getExtension(ofile) === 'svg' ? ofile : ofile + '.svg';
    this.bcl = bclist; this.canvas = canv;
  }
  print() {
    const w = this.canvas.getWidth(), h = this.canvas.getHeight();
    const output = ['<?xml version="1.0" standalone="no"?>',
      '<!-- Generator: Bezier Curve Art Generator v1.0 -->',
      '<!DOCTYPE svg PUBLIC "-//W3C //DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">',
      '<svg version="1.1" xmlns="http://www.w3.org/2000/svg">',
      `<clipPath id="MyClip"><rect x="0" y="0" width="${w}" height="${h}" clip-rule="evenodd" /></clipPath>`,
      '<g clip-path="url(#MyClip)" clip-rule="evenodd">  ',
      `<rect stroke="none" x="0" y="0" width="${w}" height="${h}" fill="#${new ColorToHexa().convert(this.canvas.getBackground())}" />`];
    let text = output.join('\r\n') + '\r\n';
    for (let i = 0; i < this.bcl.getSize(); i++) {
      const bc = this.bcl.getCurve(i);
      const p = [bc.getX1(), bc.getY1(), bc.getCtrlX1(), bc.getCtrlY1(), bc.getCtrlX2(), bc.getCtrlY2(), bc.getX2(), bc.getY2()].map(doubleString);
      text += `<path fill="none" stroke="#${new ColorToHexa().convert(bc.getColor())}" stroke-width="${floatString(bc.getStrokeWidth())}" d="M ${p[0]} ${p[1]} C ${p.slice(2).join(' ')}" />\n`;
    }
    return text + '</g></svg>\r\n';
  }
}
