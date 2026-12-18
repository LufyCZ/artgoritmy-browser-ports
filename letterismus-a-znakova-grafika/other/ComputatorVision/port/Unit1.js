import { channels, div, zmenaodstinu, pomer, htmlbarva, DelphiRandom, memoLines, linesText, canvasColor } from './runtime.js';
export { zmenaodstinu, pomer, htmlbarva } from './runtime.js';
export const homepage = 'www.fi.muni.cz/~xmorave5/computator/';
export const email = 'xmorave5@fi.muni.cz';
export const version = 'Computatorvision 2.1';
export const state = {
  jmenoSouboru: 'noname.htm', ulozeno: true, titulek: 'untitled', autor: 'unknown',
  cutSpaces: true, slider: true, zarovnani: -1, SBtyp: 1,
  SBbackground: 16777215, SBtextcolor: 0, SBtrack: 15000804, SBface: 13290186,
  SBhighlight: 16777215, SBd3light: 12632256, SBdarkshadow: 0, SBshadow: 8421504, SBarrow: 0,
  SBhloubkaminpos: 50, SBodstinminpos: 170,
  barvaTextu: 0, barvaPozadi: 16777215, svetlost: 128, kontrast: 78,
  before: null, after: null, Memo: '', random: new DelphiRandom(0), saveEnabled: false, saveAsEnabled: false,
};
export function nutneinvertovat(s) {
  return channels(s.SBbackground).reduce((a, b) => a + b) > channels(s.SBtextcolor).reduce((a, b) => a + b);
}
export function levelTable(kontrast) {
  const exponent = Math.tan(kontrast / 100), f = 255 / Math.pow(256, exponent);
  return Array.from({ length: 256 }, (_, r) => Math.trunc(Math.pow(r, exponent) * f));
}
export function stupen(c, svetlost, table, rozsah) {
  const [r, g, b] = channels(zmenaodstinu(c, svetlost));
  return div(div(table[r] + table[g] + table[b], 3) * rozsah, 256);
}
export function requireBitmapCanvas(picture) {
  if(picture.nonBitmap)throw new Error('Can only modify an image if it contains a bitmap.');
}
export function zmena(before, barvaTextu, barvaPozadi, svetlost, kontrast, s) {
  requireBitmapCanvas(before);
  const table = levelTable(kontrast), invertovat = nutneinvertovat(s);
  return { width: before.width, height: before.height, pixels: Uint32Array.from(before.pixels, c => {
    let pom = stupen(c, svetlost, table, 26);
    if (invertovat) pom = 25 - pom;
    return canvasColor(before, pomer(barvaTextu, barvaPozadi, pom, 49 - pom));
  }) };
}
export const koncinamezeru = s => s.endsWith('&nbsp;');
export function sesekni(s) { while (koncinamezeru(s)) s = s.slice(0, -6); return s; }
export function* ButtonCreateClick(s, characters) {
  const lines = [], add = line => { lines.push(line); s.Memo = linesText(lines); };
  s.Memo = '';
  add('<HTML>'); add('<HEAD>'); add('<TITLE>' + s.titulek + '</TITLE>');
  add('<META http-equiv=Content-Type content="text/html; charset=windows-1250">');
  add('<META NAME="author" CONTENT="' + s.autor + '">');
  add('<META name="generator" content="' + version + ', ' + homepage + '">');
  add('<style><!--'); add('BODY, TD {');
  add('      background: ' + htmlbarva(s.SBbackground) + ';');
  add('      color: ' + htmlbarva(s.SBtextcolor) + ';');
  add('      font: 12px monospace;'); add('      line-height: 7px;');
  if (s.slider) for (const [property, name] of [['track', 'track'], ['face', 'face'], ['highlight', 'highlight'], ['3dlight', 'd3light'], ['darkshadow', 'darkshadow'], ['shadow', 'shadow'], ['arrow', 'arrow']]) {
    add('      _scrollbar-' + property + '-color: ' + htmlbarva(s['SB' + name]) + ';');
  }
  add('     }'); add('--></style>'); add('</HEAD>'); add('<BODY>');
  const align = { '-1': 'left', 0: 'center', 1: 'right' }[s.zarovnani];
  add('<table border="0" align="' + align + '" width="' + ((s.before.width * 7) + 10) + '">'); add('<tr><td>');
  const znaky = Array.isArray(characters) ? characters : memoLines(characters), rozsah = znaky.length, invertovat = nutneinvertovat(s), table = levelTable(s.kontrast);
  // The original has already appended its header and opened the table
  // before requesting the first bitmap-canvas pixel.
  if(s.before.width&&s.before.height)requireBitmapCanvas(s.before);
  function barva(b) {
    // TMemoStrings.Get returns an empty string for a nonexistent line.
    let helpik = znaky[b] || ' ';
    helpik = helpik[s.random.Random(helpik.length)];
    return helpik === ' ' ? '&nbsp;' : helpik;
  }
  for (let j = 0; j < s.before.height; j++) {
    let radek = '';
    for (let i = 0; i < s.before.width; i++) {
      const c = stupen(s.before.pixels[j * s.before.width + i], s.svetlost, table, rozsah);
      radek += barva(invertovat ? rozsah - 1 - c : c);
    }
    if (s.cutSpaces) radek = sesekni(radek);
    add(radek + '<br>'); yield j;
  }
  add('</td></tr></table>'); add('</BODY>'); add('</HTML>');
  return s.Memo;
}
