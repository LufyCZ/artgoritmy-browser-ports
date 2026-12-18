// Scientific raster writers follow ImageMagick 7.0.6-7.
// Copyright 1999-2017 ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {grayQuantum16} from './Netpbm.js';

const ascii = new TextEncoder();
const fitsBlock = 2880;

function isGray(data) {
  for (let i=0; i<data.length; i+=4) {
    if (data[i] !== data[i+1] || data[i] !== data[i+2]) return false;
  }
  return true;
}

function rgbPlanes16(data,width,height,channels,bottomUp,signed) {
  const pixels = new Uint8Array(width*height*channels*2);
  let out = 0;
  for (let c=0; c<channels; c++) {
    for (let y=0; y<height; y++) {
      const start = (bottomUp ? height-1-y : y)*width*4;
      for (let i=start+c; i<start+width*4; i+=4) {
        const value = data[i];
        pixels[out++] = signed ? value ^ 128 : value;
        pixels[out++] = value;
      }
    }
  }
  return pixels;
}

export function encodeFits(data,width,height) {
  const channels = isGray(data) ? 1 : 3;
  const number = (key,n) => key.padEnd(8)+'=           '+String(n).padStart(10);
  const cards = ['SIMPLE  =                    T',number('BITPIX',16),
    number('NAXIS',channels === 1 ? 2 : 3),number('NAXIS1',width),number('NAXIS2',height)];
  if (channels === 3) cards.push(number('NAXIS3',3));
  cards.push('BSCALE  =         1.000000E+000','BZERO   =         3.276750E+004',
    'DATAMAX =         6.553500E+004','DATAMIN =         0.000000E+000',
    'HISTORY file:///mingw64/share/doc/ImageMagick-7/index.html','END');
  const header = cards.map(card => card.padEnd(80)).join('').padEnd(fitsBlock);
  const pixels = rgbPlanes16(data,width,height,channels,true,true);
  // The archived writer pads by a full block when already aligned.
  return new Blob([header,pixels,new Uint8Array(fitsBlock-pixels.length%fitsBlock)],{type:'image/fits'});
}

export function encodeIpl(data,width,height) {
  const pixels = rgbPlanes16(data,width,height,3,false,false);
  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  header.set(ascii.encode('iiii'));
  view.setUint32(4,4,true);
  header.set(ascii.encode('100fdata'),8);
  [28+pixels.length,width,height,3,1,1,1].forEach((value,i) => view.setUint32(16+i*4,value,true));
  return new Blob([header,pixels,Uint8Array.of(102,105,110,105,0,0,0,0)],{type:'application/octet-stream'});
}

const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const space2 = value => String(value).padStart(2,' ');

export function encodeMat(data,width,height,now=new Date()) {
  const gray = isGray(data), channels = gray ? 1 : 3;
  const count = width*height*channels;
  const padding = (8-count%8)%8;
  // The text uses the archived Windows writer's local-time field widths.
  const date = `${weekdays[now.getDay()]} ${months[now.getMonth()]} ${space2(now.getDate())}`;
  const time = [now.getHours(),now.getMinutes(),now.getSeconds()].map(space2).join(':');
  const description = `MATLAB 5.0 MAT-file, Platform: PCWIN, Created on: ${date} ${time} ${now.getFullYear()}`;
  const matrix = [
    6,8,6,0,                        // flags (mxDOUBLE_CLASS, as in the original)
    5,gray ? 8 : 12,height,width,   // signed dimensions, row count first
    ...(gray ? [] : [3,0]),
    0x00010001,77,                  // small data element with the name M
    2,count,                       // actual storage is miUINT8
  ];
  const header = new Uint8Array(136+4*matrix.length);
  header.fill(32,0,124);
  header.set(ascii.encode(description+'\0'));
  header.set([0,1,73,77],124);
  const view = new DataView(header.buffer);
  view.setUint32(128,14,true);
  view.setUint32(132,count+padding+4*matrix.length,true);
  matrix.forEach((value,i) => view.setUint32(136+4*i,value,true));
  const pixels = new Uint8Array(count+padding);
  let out = 0;
  for (let channel=0; channel<channels; channel++) {
    for (let x=0; x<width; x++) {
      for (let y=0,from=4*x+channel; y<height; y++,from+=4*width) {
        pixels[out++] = data[from];
      }
    }
  }
  return new Blob([header,pixels],{type:'application/octet-stream'});
}

export function encodeVicar(data,width,height) {
  const labels = `LBLSIZE=4096 FORMAT='BYTE' TYPE='IMAGE' BUFSIZE=20000 DIM=2 EOL=0 RECSIZE=${width} ORG='BSQ' NL=${height} NS=${width} NB=1 N1=0 N2=0 N3=0 N4=0 NBB=0 NLB=0 TASK='ImageMagick'\0`;
  const pixels = new Uint8Array(width*height);
  for (let i=0; i<pixels.length; i++) pixels[i] = Math.round(grayQuantum16(data,i*4)/257);
  return new Blob([labels.padEnd(4096),pixels],{type:'application/octet-stream'});
}
