import { DelphiRandom, extended as x, add, subtract, multiply, divide, double, roundExtended } from './Delphi.mjs';

// 0046ccac: 101 candidates are generated, but Random(100) never picks slot 100.
export function randomWidth(min, max, position, rng) {
  if (position === 0) return min;
  if (position === 99) return max;
  const pivot = x(double(add(x(min), multiply(divide(x(position), x(99)), x(max - min)))));
  const values = [];
  for (let i = 0; i < position; i++) values.push(double(add(multiply(subtract(x(max), pivot), x(rng.real())), pivot)));
  for (let i = position; i <= 100; i++) values.push(double(add(x(min), multiply(subtract(pivot, x(min)), x(rng.real())))));
  return roundExtended(x(values[rng.integer(100)]));
}

export class TForm3 {
  constructor(ini, body) {
    const s = ini.form3 || {};
    this.body = body;
    this.count = Number(s.SpinEdit_Pocet ?? 50);
    this.minWidth = Number(s.SpinEdit_minWidth ?? 1);
    this.maxWidth = Number(s.SpinEdit_maxWidth ?? 5);
    this.position = Number(s.TrackBar_sirka ?? 50);
    this.colors = ['Barva','Barva1','Barva2','Barva3','Barva4','Barva5'].map((k,i) => Number(s[k] ?? (i ? 0xc0c0c0 : 0)));
    this.strokes = [];
  }
  // 0046cda0: random calls are Start, Stop, CP1, CP2; storage is Bézier order.
  createStroke(rng) {
    const coords = [];
    for (const i of [0,3,1,2]) {
      const p = this.body.points[i], r = this.body.rand[i];
      const px = r[0] ? rng.integer(4000) - 2000 : p[0];
      const dx = rng.integer(r[2] ? 4000 : p[2]);
      const py = r[1] ? rng.integer(4000) - 2000 : p[1];
      const dy = rng.integer(r[3] ? 4000 : p[3]);
      coords[i*2] = roundExtended(add(subtract(x(px), divide(x(p[2]), x(2))), x(dx)));
      coords[i*2+1] = roundExtended(add(subtract(x(py), divide(x(p[3]), x(2))), x(dy)));
    }
    return { coords, width: randomWidth(this.minWidth, this.maxWidth, this.position, rng), color: this.colors[0] };
  }
  Button_KresliClick(seed) {
    const rng = new DelphiRandom(seed);
    for (let i = 0; i < this.count; i++) this.strokes.push(this.createStroke(rng));
  }
  Button_SmazatClick() { this.strokes.length = 0; }
  Button_ZpetClick() {
    if(this.count>=this.strokes.length)this.strokes.length=0;
    else if(this.count>0)this.strokes.length-=this.count;
  }
  Panel_ColorClick(color) { this.colors = [color, ...this.colors.slice(0,5)]; }
  Panel1Click(i) { this.colors[0] = this.colors[i]; }
  save(ini) {
    ini.form3 = { SpinEdit_Pocet: this.count, SpinEdit_minWidth: this.minWidth, SpinEdit_maxWidth: this.maxWidth, TrackBar_sirka: this.position, ...Object.fromEntries(this.colors.map((v,i) => [i ? `Barva${i}` : 'Barva', v])) };
  }
}
