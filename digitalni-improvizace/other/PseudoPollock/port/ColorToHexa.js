export class ColorToHexa {
  convert(col) {
    let s = '';
    if (col.getRed() < 16) s = '0';
    s += col.getRed().toString(16);
    if (col.getGreen() < 16) s += '0';
    s += col.getGreen().toString(16);
    if (col.getBlue() < 16) s += '0';
    s += col.getBlue().toString(16);
    return s;
  }
}
