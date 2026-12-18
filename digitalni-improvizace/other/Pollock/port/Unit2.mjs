import { extended as x, multiply, double, roundExtended } from './Delphi.mjs';

export const pointNames = ['Start', 'CP1', 'CP2', 'Stop'];
export const shapeNames = ['Shape_Start', 'Shape_ct1', 'Shape_ct2', 'Shape_Stop'];
export class TForm2 {
  constructor(ini) {
    const defaults = [[21,164,45,37], [13,12,41,37], [177,16,41,41], [165,164,37,37]];
    this.shapes = defaults;
    this.rand = pointNames.map(() => [false,false,false,false]);
    this.FormShow(ini);
  }
  // 0046bd30 never clears its first-show flag: reopening reloads config.ini.
  FormShow(ini) {
    this.shapes = shapeNames.map((name, i) => {
      const s = ini[name] || {};
      return ['left','top','Width','Height'].map((key, j) => Number(s[key] ?? this.shapes[i][j]));
    });
    this.rand = pointNames.map((name,i) => ['X','Y','DX','DY'].map((key,j) => ini.form2?.[`CheckBox_${name}_${key}`] === undefined ? this.rand[i][j] : ini.form2[`CheckBox_${name}_${key}`] === '1'));
    this.update();
  }
  // 0046b6cc: both axes deliberately use Panel1.Width (220).
  update() {
    const scale = x(double(x(4000 / 220)));
    this.points = this.shapes.map(([left,top,width,height]) => [left + width/2 - 110, top + height/2 - 110, width, height].map(n => roundExtended(multiply(x(n), scale))));
  }
  save(ini) {
    this.shapes.forEach((s,i) => ini[shapeNames[i]] = Object.fromEntries(['left','top','Width','Height'].map((key,j) => [key,s[j]])));
    ini.form2 = Object.fromEntries(pointNames.flatMap((name,i) => ['X','Y','DX','DY'].map((key,j) => [`CheckBox_${name}_${key}`, +this.rand[i][j]])));
  }
}
