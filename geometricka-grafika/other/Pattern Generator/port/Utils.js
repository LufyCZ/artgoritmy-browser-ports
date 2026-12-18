export const jpeg = 'jpeg', jpg = 'jpg', tiff = 'tiff', tif = 'tif', png = 'png',
  gif = 'gif', bmp = 'bmp', svg = 'svg', txt = 'txt';
export function getExtension(file) {
  const s = file.split(/[\\/]/).pop();
  const i = s.lastIndexOf('.');
  // The archived Java filter uses the active locale for suffix casing.
  return i > 0 && i < s.length - 1 ? s.slice(i + 1).toLocaleLowerCase(globalThis.navigator?.language) : null;
}
export class NumberFormatException extends Error {
  constructor(value) {
    super(value == null ? 'java.lang.NumberFormatException: null' : `java.lang.NumberFormatException: For input string: "${value}"`);
  }
}
// Zero code units from Java 8 Character.digit(char, 10). Do not use
// Chromium's newer Unicode Decimal_Number data for project validation.
const java8Zeros=[0x0030,0x0660,0x06f0,0x07c0,0x0966,0x09e6,0x0a66,0x0ae6,
  0x0b66,0x0be6,0x0c66,0x0ce6,0x0d66,0x0e50,0x0ed0,0x0f20,0x1040,0x1090,
  0x17e0,0x1810,0x1946,0x19d0,0x1a80,0x1a90,0x1b50,0x1bb0,0x1c40,0x1c50,
  0xa620,0xa8d0,0xa900,0xa9d0,0xaa50,0xabf0,0xff10];
export function parseIntJava(value) {
  const invalid=()=>{throw new NumberFormatException(value);};
  if(value==null)invalid();
  const negative=value[0]==='-';
  let i=negative||value[0]==='+'?1:0,n=0;
  if(i===value.length)invalid();
  for(;i<value.length;i++){
    const c=value.charCodeAt(i),zero=java8Zeros.find(z=>c>=z&&c<z+10);
    if(zero===undefined)invalid();
    n=n*10+c-zero;
    if(n>(negative?2147483648:2147483647))invalid();
  }
  return negative&&n!==0?-n:n;
}
export function colorJava(red, green, blue) {
  const colors = [red, green, blue];
  const invalid = colors.map((c, i) => c < 0 || c > 255 ? ['Red', 'Green', 'Blue'][i] : null).filter(Boolean);
  if (invalid.length) throw new Error(`java.lang.IllegalArgumentException: Color parameter outside of expected range: ${invalid.join(' ')}`);
  return colors;
}
