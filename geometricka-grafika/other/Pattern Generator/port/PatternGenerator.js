import { JavaRandom, f } from './JavaRandom.js';
import { parseIntJava, NumberFormatException, colorJava } from './Utils.js';

export const polygonError = 'Nesprávne zadané stupne polygónov. Správny formát: Stupen1, Stupen2, Stupen3, ...';
export function channel(value) {
  return Math.trunc(f(255 * f(f(Math.max(0, Math.min(255, value))) / 255)));
}
export function vertices(x, y, points, radius, ang) {
  const result = [];
  for (let i = 0; i < points; i++) {
    const radians = f(f(ang) * f(f(Math.PI) / 180));
    result.push([f(f(x) + f(f(Math.cos(radians)) * f(radius))), f(f(y) + f(f(Math.sin(radians)) * f(radius)))]);
    ang = f(ang + Math.trunc(360 / points));
  }
  return result;
}
export class PatternGenerator {
  constructor(params = {}, ui = {}, random = new JavaRandom()) {
    Object.assign(this, { lineHeight: 10, polyWidth: 10, polysInput: '3', angle: 45,
      randPos: 0, randSize: 0, withStroke: false, strokeColor: [255, 255, 255],
      randStrokeColor: 0, strokeWeight: 0, withFill: false, fillColor: [255, 255, 255],
      randFillColor: 0, backColor: [255, 255, 255] }, params);
    this.polyWidth = this.lineHeight;
    this.ui = ui;
    this.rng = random;
    this.scene = null;
    this.svgfile = null;
  }
  setup() { this.draw(); }
  draw() {
    let error = false;
    this.svgfile = { backColor: null, shapes: [] };
    const p = this.polysInput.split(/[, ]+/).filter(Boolean);
    this.polys = new Array(p.length).fill(0);
    if (p.length !== 0) {
      for (let k = 0; k < p.length; k++) {
        try { this.polys[k] = parseIntJava(p[k]); }
        catch (e) {
          if (!(e instanceof NumberFormatException)) throw e;
          this.ui.errorMessage(polygonError, 'Chybný parameter'); error = true;
        }
        if (this.polys[k] <= 20 && this.polys[k] >= 0) continue;
        this.ui.errorMessage('Maximálna hodnota stupňa polygónu je 20.', 'Chybný parameter'); error = true;
      }
      if (!error) {
        this.svgfile.backColor = [...this.backColor];
        for (let j = 0; j <= 600; j += this.polyWidth) {
          let i = 0, polyCntr = 0;
          while (i <= 600) {
            this.makePoly(f(j + this.rng.random(-this.randPos, this.randPos)), i, this.polys[polyCntr],
              f(Math.trunc(this.polyWidth / 2) + this.rng.random(-this.randSize, this.randSize)), this.angle);
            if (polyCntr > this.polys.length - 2) polyCntr = -1;
            i += this.lineHeight; polyCntr++;
          }
        }
        this.scene = this.svgfile;
      }
    } else this.ui.errorMessage(polygonError, 'Chybný parameter');
    return this.scene;
  }
  makePoly(x, y, points, radius, ang) {
    const vary = (color, spread) => color.map(c => channel(this.rng.random(c - spread, c + spread)));
    const stroke = this.withStroke ? vary(this.strokeColor, this.randStrokeColor) : null;
    const fill = this.withFill ? vary(this.fillColor, this.randFillColor) : null;
    const path = vertices(x, y, points, radius, ang);
    if (path.length) this.svgfile.shapes.push({ vertices: path, stroke, fill, strokeWeight: this.strokeWeight });
  }
  randomParametres() {
    this.polyWidth = this.lineHeight = Math.trunc(this.rng.random(5, 25));
    this.angle = Math.trunc(this.rng.random(0, 360));
    this.randPos = Math.trunc(this.rng.random(0, 15));
    this.randSize = Math.trunc(this.rng.random(0, 15));
    this.rng.random(0, 5); // The original consumes an unused wStroke draw.
    this.polysInput = '';
    const l = Math.trunc(this.rng.random(1, 5));
    for (let i = 0; i < l; i++) {
      this.polysInput += Math.trunc(this.rng.random(3, 10));
      if (i < l - 1) this.polysInput += ',';
    }
    this.ui.setLineHeightField(this.lineHeight);
    this.ui.setPolysField(this.polysInput);
    this.ui.setAngleField(this.angle);
    this.ui.setRandPosField(this.randPos);
    this.ui.setRandSizeField(this.randSize);
  }
  saveParametres() {
    return [`Velkost:${this.lineHeight}`, `Stupne:${this.polysInput}`, `Otocenie:${Math.trunc(this.angle)}`,
      `RozptylPozicie:${this.randPos}`, `RozptylVelkosti:${this.randSize}`, `Tah:${this.withStroke}`,
      `FarbaTahu:${this.strokeColor.join(' ')}`, `RozptylTahu:${this.randStrokeColor}`, `HrubkaTahu:${this.strokeWeight}`,
      `Vypln:${this.withFill}`, `FarbaVyplne:${this.fillColor.join(' ')}`, `RozptylVyplne:${this.randFillColor}`,
      `FarbaPozadi:${this.backColor.join(' ')}`].join('\n') + '\n';
  }
  loadParametres(text) {
    if (text === null) { this.ui.errorMessage('Chyba pri načítaní parametrov. Súbor je prázdny.', 'Prázdny súbor'); return; }
    const lines = text.split(/\r\n|\r|\n/);
    if (lines.at(-1) === '') lines.pop();
    const params = new Array(13).fill(null);
    if (lines.length === 13) {
      for (let i = 0; i < lines.length; i++) {
        const cast = lines[i].split(':');
        // Processing delegates this overload to String.split, which drops trailing empties.
        while (cast.at(-1) === '') cast.pop();
        if (cast.length < 2) throw new Error('java.lang.ArrayIndexOutOfBoundsException: 1');
        params[i] = cast[1];
      }
    } else this.ui.errorMessage('Súbor nemá potrebný počet parametrov.', 'Nesprávny počet parametrov');
    try {
      this.ui.setLineHeightField(parseIntJava(params[0]));
      this.ui.setPolysField(params[1]);
      this.ui.setAngleField(parseIntJava(params[2]));
      this.ui.setRandPosField(parseIntJava(params[3]));
      this.ui.setRandSizeField(parseIntJava(params[4]));
      this.ui.setWithStrokeCheckBox(String(params[5]).toLowerCase() === 'true');
      const color = value => {
        const c = value.split(/ +/).filter(Boolean);
        const component = i => {
          if (i >= c.length) throw new Error(`java.lang.ArrayIndexOutOfBoundsException: ${i}`);
          return parseIntJava(c[i]);
        };
        return colorJava(component(0), component(1), component(2));
      };
      this.ui.setStrokeColorButton(...color(params[6]));
      this.ui.setRandStrokeColorField(parseIntJava(params[7]));
      this.ui.setSWeightField(parseIntJava(params[8]));
      this.ui.setWithFillCheckBox(String(params[9]).toLowerCase() === 'true');
      this.ui.setFillColorButton(...color(params[10]));
      this.ui.setRandFillColorField(parseIntJava(params[11]));
      this.ui.setBackgroundColorButton(...color(params[12]));
    } catch (e) {
      if (!(e instanceof NumberFormatException)) throw e;
      this.ui.errorMessage('Chyba pri načítaní parametrov. Nevhodný formát parametrov v súbore.', 'Chybné parametre');
    }
  }
  setAngle(value) { this.angle = f(value); }
  setBackColor(value) { this.backColor = value; }
  setFillColor(value) { this.fillColor = value; }
  setLineHeight(value) { this.lineHeight = this.polyWidth = value; }
  setPolysInput(value) { this.polysInput = value; }
  setRandFillColor(value) { this.randFillColor = value; }
  setRandPos(value) { this.randPos = value; }
  setRandSize(value) { this.randSize = value; }
  setRandStrokeColor(value) { this.randStrokeColor = value; }
  setStrokeColor(value) { this.strokeColor = value; }
  setStrokeWeight(value) { this.strokeWeight = value; }
  setWithFill(value) { this.withFill = value; }
  setWithStroke(value) { this.withStroke = value; }
}
