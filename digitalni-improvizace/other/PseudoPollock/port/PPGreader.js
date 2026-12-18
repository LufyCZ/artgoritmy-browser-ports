import { Color, parseIntJava, parseFloatJava, splitJava, JavaException } from './Java.js';
import { BCurve } from './BCurve.js';
import { BCurveList } from './BCurveList.js';
export class PPGreader {
  constructor(bclist, text, canv) { this.file = text; this.bcl = bclist; this.canvas = canv; }
  read() {
    const bclist = new BCurveList();
    // BufferedReader returns null on an empty stream, but returns an
    // empty string for a real blank line.
    const lines = this.file.length ? this.file.split(/\r\n|\r|\n/) : [];
    if (/[\r\n]$/.test(this.file)) lines.pop();
    let pos = 0;
    const readLine = () => pos < lines.length ? lines[pos++] : null;
    const contains = (s, part) => {
      if (s === null) throw new JavaException('NullPointerException');
      return s.includes(part);
    };
    try {
      if (!contains(readLine(), 'ppg')) return false;
      if (!contains(readLine(), '<canvas>')) return false;
      const can = readLine();
      if (can === null) throw new JavaException('NullPointerException');
      const s = splitJava(can);
      if (s.length !== 3) return false;
      const width = parseIntJava(s[0]), height = parseIntJava(s[1]);
      let color = new Color(parseIntJava(s[2]));
      this.canvas.setSize({ width, height });
      this.canvas.setMinimumSize({ width, height });
      this.canvas.setPreferredSize({ width, height });
      this.canvas.setBackground(color);
      if (!contains(readLine(), '<strokes>')) return false;
      this.bcl.clear();
      let line;
      while (!contains(line = readLine(), '</ppg>') && line !== null) {
        const st = splitJava(line);
        if (st.length !== 10) return false;
        color = new Color(parseIntJava(st[0]));
        const wStroke = parseFloatJava(st[1]);
        const bc = new BCurve(...st.slice(2).map(parseFloatJava), wStroke, color);
        bclist.addCurve(bc);
      }
    } catch (e) {
      if (e.name === 'java.lang.NumberFormatException') return false;
      throw e;
    }
    this.bcl.setList(bclist.getList());
    return true;
  }
}
