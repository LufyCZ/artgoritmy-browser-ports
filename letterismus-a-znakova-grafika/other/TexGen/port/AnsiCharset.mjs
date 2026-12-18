import tables from './ansi-tables.mjs';

const encoders = new Map(), decoders = new Map();

// A browser cannot know the operating system's ANSI code page. Use its
// language only for the input control and the implicit/default GDI script.
export function ansiCodePage(locale) {
  const [language,...tags] = locale.toLowerCase().split('-');
  if (language === 'el') return 'windows-1253';
  if (language === 'tr' || language === 'az') return 'windows-1254';
  if (['ru','uk','be','bg','mk'].includes(language) || (language === 'sr' && !tags.includes('latn')))
    return 'windows-1251';
  if (['cs','sk','pl','hu','ro','hr','sl','bs','sq','sr'].includes(language)) return 'windows-1250';
  return 'windows-1252';
}

export function encodeCharset(text, encoding = 'windows-1250') {
  if (!encoders.has(encoding)) {
    const table = new Uint8Array(65536).fill(63);
    for (let i=0;i<128;i++) table[i] = i;
    const entries = atob(tables[encoding].encode);
    for (let i=0;i<entries.length;i+=3)
      table[entries.charCodeAt(i)+256*entries.charCodeAt(i+1)] = entries.charCodeAt(i+2);
    encoders.set(encoding,table);
  }
  text = text.replace(/\r\n?/g,'\n');
  const table = encoders.get(encoding), bytes = new Uint8Array(text.length);
  for (let i=0;i<text.length;i++) bytes[i] = table[text.charCodeAt(i)];
  return bytes;
}

export function decodeChar(byte, encoding = 'windows-1250') {
  if (!decoders.has(encoding)) decoders.set(encoding,atob(tables[encoding].decode));
  const table = decoders.get(encoding), offset = byte*2;
  return String.fromCharCode(table.charCodeAt(offset)+256*table.charCodeAt(offset+1));
}
