// BMP zero characters from Java 8 Character.digit(char, 10).
const zeros = [0x0030,0x0660,0x06f0,0x07c0,0x0966,0x09e6,0x0a66,0x0ae6,
  0x0b66,0x0be6,0x0c66,0x0ce6,0x0d66,0x0e50,0x0ed0,0x0f20,0x1040,0x1090,
  0x17e0,0x1810,0x1946,0x19d0,0x1a80,0x1a90,0x1b50,0x1bb0,0x1c40,0x1c50,
  0xa620,0xa8d0,0xa900,0xa9d0,0xaa50,0xabf0,0xff10];

export function java8Unsigned(text, radix) {
  if (!text.length) return undefined;
  let value = 0;
  for (let i=0;i<text.length;i++) {
    const c=text.charCodeAt(i);
    const zero=zeros.find(z=>c>=z&&c<z+10);
    let digit=zero!==undefined ? c-zero : -1;
    if (digit<0 && radix===16) {
      const lower=c|0x20;
      if (lower>=0x61&&lower<=0x66) digit=lower-0x61+10;
      else if (lower>=0xff41&&lower<=0xff46) digit=lower-0xff41+10;
    }
    if (digit<0 || digit>=radix) return undefined;
    value=value*radix+digit;
  }
  return value;
}
