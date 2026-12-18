import {extInteger} from './Extended.js';
export function Round(x) {
  if(typeof x==='object')return extInteger(x,true);
  if (!Number.isFinite(x)) throw Error('Invalid floating point operation');
  const n = Math.floor(x), f = x - n;
  return f < .5 ? n : f > .5 ? n + 1 : n % 2 === 0 ? n : n + 1;
}
export function Trunc(x) {
  if(typeof x==='object')return extInteger(x,false);
  if (!Number.isFinite(x)) throw Error('Invalid floating point operation');
  return Math.trunc(x);
}
export function StrToInt(s) {
  s = String(s).trim();
  if (!/^[+-]?(?:\d+|\$[\da-f]+|0x[\da-f]+)$/i.test(s)) throw Error(`'${s}' is not a valid integer value`);
  let sign = 1;
  if (/^[+-]/.test(s)) { if (s[0] === '-') sign = -1; s = s.slice(1); }
  const hex=s[0]==='$'||/^0x/i.test(s);
  const n = sign * (s[0] === '$' ? parseInt(s.slice(1), 16) : Number(s));
  if(hex&&sign===1&&n<=0xffffffff)return n|0;
  if (n < -2147483648 || n > 2147483647) throw Error(`'${s}' is not a valid integer value`);
  return n;
}
export function checked(a, b, op) {
  if (b === 0) throw Error('Division by zero');
  return op === 'div' ? Math.trunc(a / b) : a % b;
}
export const colors = { clBlack:0, clMaroon:0x80, clGreen:0x8000, clOlive:0x8080,
  clNavy:0x800000, clPurple:0x800080, clTeal:0x808000, clGray:0x808080,
  clSilver:0xc0c0c0, clRed:0xff, clLime:0xff00, clYellow:0xffff, clBlue:0xff0000,
  clFuchsia:0xff00ff, clWhite:0xffffff, clBtnFace:0xf0f0f0, clBtnHighlight:0xffffff,
  clWindowText:0, clWindow:0xffffff };
export function cssColor(c) { return `rgb(${c & 255},${c >>> 8 & 255},${c >>> 16 & 255})`; }
export function array(lo, hi, init) {
  const data = Array.from({length:hi + 1}, init);
  return new Proxy(data, {
    get(a, k) {
      if (/^-?\d+$/.test(String(k)) && (+k < lo || +k > hi)) throw Error('Access violation at address (array access)');
      return a[k];
    },
    set(a, k, v) {
      if (/^-?\d+$/.test(String(k)) && (+k < lo || +k > hi)) throw Error('Access violation at address (array access)');
      a[k] = v; return true;
    }
  });
}
// Delphi's nested static arrays are contiguous, including unchecked row crossings ($R-).
export function matrix(rows=100, cols=100, value=0) {
  const data = Array(rows*cols).fill(value);
  return new Proxy([], { get(_, i) {
    if (!/^-?\d+$/.test(String(i))) return undefined;
    return new Proxy([], {
      get(_, j) { const k=(+i)*cols+(+j); if(k<0||k>=data.length) throw Error('Access violation at address (array access)'); return data[k]; },
      set(_, j, v) { const k=(+i)*cols+(+j); if(k<0||k>=data.length) throw Error('Access violation at address (array access)'); data[k]=v;return true; }
    });
  }});
}
export function encodeText(text) {
  const decode=new TextDecoder('windows-1250'), lookup=new Map();
  for(let i=0;i<256;i++)lookup.set(decode.decode(Uint8Array.of(i)),i);
  return Uint8Array.from(text,c=>lookup.get(c)??63);
}
