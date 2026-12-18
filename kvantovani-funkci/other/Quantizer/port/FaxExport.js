// ImageMagick 7.0.6-7 fax and CALS framing.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
// Group 4 row selection follows LibTIFF 4.0.8. See LibTIFF-Fax-LICENSE.txt.
import {assignBilevel} from './Bilevel.js';

// The ITU-T T.4 terminating and makeup tables, indexed by run length or
// multiples of 64. Store each code with its leading zeroes intact.
const table=bits=>bits.split(' ').map(code=>[parseInt(code,2),code.length]);
const whiteEnd=table([
  '00110101 000111 0111 1000 1011 1100 1110 1111',
  '10011 10100 00111 01000 001000 000011 110100 110101',
  '101010 101011 0100111 0001100 0001000 0010111 0000011 0000100',
  '0101000 0101011 0010011 0100100 0011000 00000010 00000011 00011010',
  '00011011 00010010 00010011 00010100 00010101 00010110 00010111 00101000',
  '00101001 00101010 00101011 00101100 00101101 00000100 00000101 00001010',
  '00001011 01010010 01010011 01010100 01010101 00100100 00100101 01011000',
  '01011001 01011010 01011011 01001010 01001011 00110010 00110011 00110100',
].join(' '));
const blackEnd=table([
  '0000110111 010 11 10 011 0011 0010 00011',
  '000101 000100 0000100 0000101 0000111 00000100 00000111 000011000',
  '0000010111 0000011000 0000001000 00001100111 00001101000 00001101100 00000110111 00000101000',
  '00000010111 00000011000 000011001010 000011001011 000011001100 000011001101 000001101000 000001101001',
  '000001101010 000001101011 000011010010 000011010011 000011010100 000011010101 000011010110 000011010111',
  '000001101100 000001101101 000011011010 000011011011 000001010100 000001010101 000001010110 000001010111',
  '000001100100 000001100101 000001010010 000001010011 000000100100 000000110111 000000111000 000000100111',
  '000000101000 000001011000 000001011001 000000101011 000000101100 000001011010 000001100110 000001100111',
].join(' '));
const whiteMakeup=table([
  '11011 10010 010111 0110111 00110110 00110111 01100100 01100101',
  '01101000 01100111 011001100 011001101 011010010 011010011 011010100 011010101',
  '011010110 011010111 011011000 011011001 011011010 011011011 010011000 010011001',
  '010011010 011000 010011011',
].join(' '));
const blackMakeup=table([
  '0000001111 000011001000 000011001001 000001011011 000000110011 000000110100 000000110101 0000001101100',
  '0000001101101 0000001001010 0000001001011 0000001001100 0000001001101 0000001110010 0000001110011 0000001110100',
  '0000001110101 0000001110110 0000001110111 0000001010010 0000001010011 0000001010100 0000001010101 0000001011010',
  '0000001011011 0000001100100 0000001100101',
].join(' '));
const longMakeup=table([
  '00000001000 00000001100 00000001101 000000010010 000000010011 000000010100 000000010101 000000010110',
  '000000010111 000000011100 000000011101 000000011110 000000011111',
].join(' '));
const end=[whiteEnd,blackEnd];
const makeup=[whiteMakeup,blackMakeup].map(codes=>[...codes,...longMakeup]);
const vertical=table('0000011 000011 011 1 010 000010 0000010');

function bitStream() {
  const bytes=[];
  let buffer=0, pending=0;
  return {
    write(code,length) {
      buffer=(buffer<<length)|code;
      pending+=length;
      while (pending>=8) {
        pending-=8;
        bytes.push((buffer>>>pending)&255);
      }
    },
    finish() {
      if (pending) bytes.push((buffer<<(8-pending))&255);
      return Uint8Array.from(bytes);
    },
  };
}

function span(write,length,black,group4=false) {
  // The G3 writer emits only one makeup code and truncates any remainder
  // above 63. LibTIFF's G4 writer chains makeup codes on longer runs.
  if (group4) while (length>=2624) {
    write(...longMakeup.at(-1));
    length-=2560;
  }
  if (length>=64) {
    const groups=Math.min(40,length>>6);
    write(...makeup[black][groups-1]);
    length-=groups*64;
  }
  write(...end[black][Math.min(63,length)]);
}

function maskFromRgba(data,width) {
  let monochrome=true;
  for (let i=0; i<data.length; i+=4) {
    const r=data[i];
    if ((r!==0 && r!==255) || r!==data[i+1] || r!==data[i+2]) {
      monochrome=false;
      break;
    }
  }
  if (monochrome) return Uint8Array.from({length:data.length/4},(_,i)=>Number(data[4*i]===0));
  return assignBilevel(data,width).map(byte=>Number(byte===0));
}

function packGroup3(mask,width,height) {
  const {write,finish}=bitStream();
  const faxWidth=Math.max(width,1728);
  const row=new Uint8Array(faxWidth);
  write(1,12);
  for (let y=0; y<height; y++) {
    row.set(mask.subarray(y*width,(y+1)*width));
    let black=0;
    for (let x=0; x<faxWidth;) {
      const start=x;
      while (x<faxWidth && row[x]===black) x++;
      span(write,x-start,black);
      black^=1;
    }
    write(1,12);
  }
  for (let i=0; i<6; i++) write(1,12);
  return finish();
}

function packGroup4(mask,width,height) {
  const {write,finish}=bitStream();
  let reference=new Uint8Array(width);
  const refChange=new Uint32Array(width+1);
  const rowChange=new Uint32Array(width+1);
  function fillChanges(row,changes) {
    changes[width]=width;
    for (let x=width-1; x>=0; x--)
      changes[x]=row[x]===row[x+1] ? changes[x+1] : x+1;
  }
  for (let y=0; y<height; y++) {
    const row=mask.subarray(y*width,(y+1)*width);
    fillChanges(row,rowChange);
    fillChanges(reference,refChange);
    let a0=0, a1=row[0] ? 0 : rowChange[0];
    let b1=reference[0] ? 0 : refChange[0];
    while (a0<width) {
      const b2=refChange[b1];
      if (b2<a1) {
        write(1,4); // pass
        a0=b2;
      } else {
        const d=b1-a1;
        if (d>=-3 && d<=3) {
          write(...vertical[d+3]);
          a0=a1;
        } else {
          const a2=rowChange[a1];
          const black=a0+a1===0 ? 0 : row[a0];
          write(1,3); // horizontal
          span(write,a1-a0,black,true);
          span(write,a2-a1,black^1,true);
          a0=a2;
        }
      }
      if (a0>=width) break;
      a1=rowChange[a0];
      b1=a0;
      if (reference[b1]!==row[a0]) b1=refChange[b1];
      if (reference[b1]===row[a0]) b1=refChange[b1];
    }
    reference=row;
  }
  write(1,12);
  write(1,12);
  return finish();
}

function calsHeader(width,height) {
  const six=value=>String(value).padStart(6,'0');
  return ['srcdocid: NONE','dstdocid: NONE','txtfilid: NONE','figid: NONE','srcgph: NONE',
    'doccls: NONE','rtype: 1','rorient: 000,270','rpelcnt: '+six(width)+','+six(height),
    'rdensty: 0200','notes: NONE','','','','',''].map(record=>record.padEnd(128)).join('');
}

export function encodeFax(data,width,height,format) {
  const mask=maskFromRgba(data,width);
  if (format==='cal' || format==='cals')
    return new Blob([calsHeader(width,height),packGroup4(mask,width,height)],{type:'application/octet-stream'});
  if (format==='group4') return new Blob([packGroup4(mask,width,height)],{type:'application/octet-stream'});
  // The archived G4 extension also selects the G3 writer. Only GROUP4
  // selects the LibTIFF-backed two-dimensional writer.
  return new Blob([packGroup3(mask,width,height)],{type:'application/octet-stream'});
}
