const utf8 = new TextEncoder(), decoder = new TextDecoder();
const assembly = 'VI_Projekt_GenerovaneFormy, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null';
const drawing = 'System.Drawing, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a';

// Read the inert NRBF records used by Settings/Color. No .NET code is deserialized or executed.
export function readSettings(bytes) {
  bytes = new Uint8Array(bytes);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), objects = new Map(), classes = new Map();
  let p = 0, depth = 0;
  const u8 = () => { if (p >= bytes.length) throw Error('Invalid settings'); return bytes[p++]; };
  const i32 = () => { const n = v.getInt32(p, true); p += 4; return n; };
  function string() {
    let n = 0, shift = 0, b;
    do { b = u8(); n += (b & 127) * 2 ** shift; shift += 7; if (shift > 35) throw Error('Invalid string'); } while (b & 128);
    if (n < 0 || p + n > bytes.length) throw Error('Invalid string');
    const s = decoder.decode(bytes.subarray(p, p+n)); p += n; return s;
  }
  function primitive(type) {
    if (type === 8) return i32();
    if (type === 7) { const n = v.getInt16(p, true); p += 2; return n; }
    if (type === 9) { const n = v.getBigInt64(p, true); p += 8; return Number(n); }
    if (type === 2) return u8();
    throw Error('Invalid primitive');
  }
  function members(id, metadata) {
    const obj = {$class: metadata.name}; objects.set(id, obj);
    metadata.names.forEach((name, i) => { obj[name] = metadata.types[i] === 0 ? primitive(metadata.extra[i]) : record(); });
    return obj;
  }
  function record() {
    if (++depth > 100) throw Error('Invalid settings');
    try {
      const type = u8();
      if (type === 12) { i32(); string(); return record(); }
      if (type === 10) return null;
      if (type === 9) { const id = i32(); return {$ref: id}; }
      if (type === 6) { const id = i32(), s = string(); objects.set(id, s); return s; }
      if (type === 1) { const id = i32(), metadata = classes.get(i32()); if (!metadata) throw Error('Invalid class'); return members(id, metadata); }
      if (type === 5 || type === 4) {
        const id = i32(), name = string(), count = i32();
        if (count < 0 || count > 10000) throw Error('Invalid member count');
        const names = Array.from({length: count}, string), types = Array.from({length: count}, u8);
        const extra = types.map(t => t === 0 ? u8() : t === 4 ? [string(), i32()] : t === 3 ? string() : null);
        if (type === 5) i32();
        const metadata = {name, names, types, extra}; classes.set(id, metadata);
        return members(id, metadata);
      }
      throw Error('Invalid record');
    } finally { depth--; }
  }
  if (u8() !== 0) throw Error('Invalid header');
  const root = i32(); i32(); if (i32() !== 1 || i32() !== 0) throw Error('Invalid version');
  while (p < bytes.length && bytes[p] !== 11) record();
  if (u8() !== 11 || p !== bytes.length) throw Error('Invalid end');
  const s = objects.get(root);
  if (s?.$class !== 'VI_Projekt_GenerovaneFormy.Settings') throw Error('Invalid settings type');
  for (const k of Object.keys(s)) if (s[k]?.$ref !== undefined) s[k] = objects.get(s[k].$ref);
  if (!Number.isInteger(s.bitsCount) || s.bitsCount > 100) throw Error('Index was outside the bounds of the array.');
  s.bitmaps = Array.from({length:s.bitsCount}, (_, i) => s['bitmap'+i]);
  if (s.bitmaps.some(n => typeof n !== 'string' && n !== null)) throw Error('Invalid bitmap name');
  return s;
}

export function writeSettings(s, bitmaps) {
  const a = [], byte = n => a.push(n & 255);
  const i32 = n => { for (let i=0;i<4;i++) byte(n >>> (8*i)); };
  const i16 = n => { byte(n); byte(n >> 8); };
  function string(s) {
    const b = utf8.encode(s); let n=b.length;
    while (n>=128) { byte(n|128); n >>>=7; } byte(n); a.push(...b);
  }
  function color(id, c, first) {
    if (first) {
      byte(5); i32(id); string('System.Drawing.Color'); i32(4);
      ['name','value','knownColor','state'].forEach(string);
      [1,0,0,0,9,7,7].forEach(byte); i32(3);
    } else { byte(1); i32(id); i32(-4); }
    if(c.color?.name) { byte(6); i32(id===-4?4:5); string(c.color.name); } else byte(10);
    const argb = c.color?.value ?? ((0xff000000 | c[0]<<16 | c[1]<<8 | c[2]) >>> 0);
    const value = BigInt(argb);
    i32(Number(value & 0xffffffffn)); i32(Number(value >> 32n)); i16(c.color?.knownColor ?? 0); i16(c.color?.state ?? 2);
  }
  byte(0); i32(1); i32(-1); i32(1); i32(0);
  byte(12); i32(2); string(assembly); byte(12); i32(3); string(drawing);
  byte(5); i32(1); string('VI_Projekt_GenerovaneFormy.Settings'); i32(10+bitmaps.length);
  const names=['x','y','fg','bg','ins','sel','xPar','yPar','sign','bitsCount'];
  names.concat(bitmaps.map((_,i)=>'bitmap'+i)).forEach(string);
  [0,0,4,4,0,0,0,0,0,0,...bitmaps.map(()=>1)].forEach(byte);
  byte(8); byte(8); string('System.Drawing.Color'); i32(3); string('System.Drawing.Color'); i32(3);
  for(let i=0;i<6;i++) byte(8); i32(2);
  i32(s.x); i32(s.y); color(-4,s.fg,true); color(-5,s.bg,false);
  ['ins','sel','xPar','yPar','sign'].forEach(k=>i32(s[k])); i32(bitmaps.length);
  bitmaps.forEach((b,i)=>{ if(b.tag === null) byte(10); else {byte(6); i32(6+i); string(b.tag);} });
  byte(11); return new Uint8Array(a);
}

// KnownColor order from .NET Framework; CSS shares these named RGB values.
export const knownColorNames = ('Transparent AliceBlue AntiqueWhite Aqua Aquamarine Azure Beige Bisque Black BlanchedAlmond Blue BlueViolet Brown BurlyWood CadetBlue Chartreuse Chocolate Coral CornflowerBlue Cornsilk Crimson Cyan DarkBlue DarkCyan DarkGoldenrod DarkGray DarkGreen DarkKhaki DarkMagenta DarkOliveGreen DarkOrange DarkOrchid DarkRed DarkSalmon DarkSeaGreen DarkSlateBlue DarkSlateGray DarkTurquoise DarkViolet DeepPink DeepSkyBlue DimGray DodgerBlue Firebrick FloralWhite ForestGreen Fuchsia Gainsboro GhostWhite Gold Goldenrod Gray Green GreenYellow Honeydew HotPink IndianRed Indigo Ivory Khaki Lavender LavenderBlush LawnGreen LemonChiffon LightBlue LightCoral LightCyan LightGoldenrodYellow LightGray LightGreen LightPink LightSalmon LightSeaGreen LightSkyBlue LightSlateGray LightSteelBlue LightYellow Lime LimeGreen Linen Magenta Maroon MediumAquamarine MediumBlue MediumOrchid MediumPurple MediumSeaGreen MediumSlateBlue MediumSpringGreen MediumTurquoise MediumVioletRed MidnightBlue MintCream MistyRose Moccasin NavajoWhite Navy OldLace Olive OliveDrab Orange OrangeRed Orchid PaleGoldenrod PaleGreen PaleTurquoise PaleVioletRed PapayaWhip PeachPuff Peru Pink Plum PowderBlue Purple Red RosyBrown RoyalBlue SaddleBrown Salmon SandyBrown SeaGreen SeaShell Sienna Silver SkyBlue SlateBlue SlateGray Snow SpringGreen SteelBlue Tan Teal Thistle Tomato Turquoise Violet Wheat White WhiteSmoke Yellow YellowGreen').split(' ');
// System colors come from the browser's OS palette; Windows' live theme is unavailable here.
const systemColors = ('ActiveBorder ActiveCaption CaptionText AppWorkspace ButtonFace ButtonShadow ThreeDDarkShadow ThreeDLightShadow ButtonHighlight ButtonText Background GrayText Highlight HighlightText LinkText InactiveBorder InactiveCaption InactiveCaptionText InfoBackground InfoText Menu MenuText Scrollbar Window WindowFrame WindowText').split(' ');
const extraSystemColors = ['ButtonFace','ButtonHighlight','ButtonShadow','ActiveCaption','InactiveCaption','Menu','Highlight'];
export function colorCSS(c) {
  if (c.state & 2) return '#' + (c.value >>> 0).toString(16).padStart(8,'0').slice(2);
  if (c.state & 1 && c.knownColor >= 27 && c.knownColor <= 167) return knownColorNames[c.knownColor-27];
  if (c.state & 1 && c.knownColor >= 1 && c.knownColor <= 26) return systemColors[c.knownColor-1];
  if (c.state & 1 && c.knownColor >= 168 && c.knownColor <= 174) return extraSystemColors[c.knownColor-168];
  if (!c.state) return 'ButtonFace';
  if (c.name) return c.name;
  throw Error('Unknown system color');
}
