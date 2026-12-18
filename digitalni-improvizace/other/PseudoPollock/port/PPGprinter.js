import { getExtension } from './PPGFileFilter.js';
import { floatString, doubleString } from './Java.js';
export class PPGprinter {
  constructor(bclist, ofile, canv) {
    this.file = getExtension(ofile) === 'ppg' ? ofile : ofile + '.ppg';
    this.bcl = bclist; this.canvas = canv;
  }
  print() {
    const output = ['<ppg v1.0>', '<canvas>', `${this.canvas.getWidth()} ${this.canvas.getHeight()} ${this.canvas.getBackground().getRGB()}`, '<strokes>'];
    for (let i = 0; i < this.bcl.getSize(); i++) {
      const bc = this.bcl.getCurve(i);
      output.push(`${bc.getColor().getRGB()} ${floatString(bc.getStrokeWidth())} ` +
        [bc.getX1(), bc.getY1(), bc.getCtrlX1(), bc.getCtrlY1(), bc.getCtrlX2(), bc.getCtrlY2(), bc.getX2(), bc.getY2()].map(doubleString).join(' '));
    }
    output.push('</ppg>');
    return output.join('\r\n') + '\r\n';
  }
}
