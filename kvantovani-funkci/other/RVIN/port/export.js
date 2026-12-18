import {encodeAggPng} from './agg-png.js';
import {svgFigure} from './svg.js';
import {pdfFigure} from './pdf.js';
import {postscriptFigure} from './postscript.js';
import {pgfFigure} from './pgf.js';
import {encodeJpegScaled} from '../../../../_runtime/ijg/JpegScaled.mjs';

// The Windows wx picker groups extensions with the same label, then sorts
// the labels and uses the first suffix of each group as its default.
export const formats=[
  ['Encapsulated Postscript',['eps']],
  ['Joint Photographic Experts Group',['jpeg','jpg']],
  ['LaTeX PGF Figure',['pgf']],
  ['Portable Document Format',['pdf']],
  ['Portable Network Graphics',['png']],
  ['Postscript',['ps']],
  ['Raw RGBA bitmap',['raw','rgba']],
  ['Scalable Vector Graphics',['svg','svgz']],
  ['Tagged Image File Format',['tif','tiff']],
];

export function tiff(data,width,height) {
  // Pillow's uncompressed RGBA writer places one strip after the sorted IFD
  // and its out-of-line BitsPerSample, XResolution and YResolution.
  const entries=13,offset=8+2+entries*12+4,start=offset+24;
  const out=new Uint8Array(start+data.length),v=new DataView(out.buffer);
  out.set([73,73,42,0]);v.setUint32(4,8,true);v.setUint16(8,entries,true);
  const numberType=n=>n<=65535?3:4;
  const fields=[
    [256,numberType(width),1,width],[257,numberType(height),1,height],
    [258,3,4,offset],[259,3,1,1],[262,3,1,2],[273,4,1,start],
    [277,3,1,4],[278,numberType(height),1,height],[279,4,1,data.length],
    [282,5,1,offset+8],[283,5,1,offset+16],[296,3,1,2],[338,3,1,2],
  ];
  fields.forEach(([tag,type,count,value],i)=>{const p=10+i*12;v.setUint16(p,tag,true);v.setUint16(p+2,type,true);v.setUint32(p+4,count,true);v.setUint32(p+8,value,true);});
  for(let i=0;i<4;i++)v.setUint16(offset+2*i,8,true);
  v.setUint32(offset+8,100,true);v.setUint32(offset+12,1,true);v.setUint32(offset+16,100,true);v.setUint32(offset+20,1,true);
  out.set(data,start);return out;
}
export function download(blob,filename) {
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
export async function encode(canvas,format,filename,{figure,view,subplot,cartesianLayout}={}) {
  if(format==='svg'||format==='svgz')
    // wx groups these suffixes under one SVG filter and writes ordinary SVG for either.
    return new Blob([await svgFigure(figure,canvas.width,canvas.height,{view,subplot})],{type:'image/svg+xml'});
  if(format==='pdf')return pdfFigure(figure,canvas.width,canvas.height,{view,subplot});
  if(format==='eps'||format==='ps')
    return new Blob([postscriptFigure(figure,canvas.width,canvas.height,{eps:format==='eps',view,subplot,cartesianLayout})],{type:'application/postscript'});
  if(format==='pgf') {
    const {text,image}=pgfFigure(figure,canvas.width,canvas.height,filename,{view,subplot,cartesianLayout});
    if(image)download(image.blob,image.name);
    return new Blob([text],{type:'text/plain'});
  }
  const {width,height}=canvas,data=canvas.getContext('2d').getImageData(0,0,width,height).data;
  if(format==='png')return encodeAggPng(data,width,height);
  if(format==='jpg'||format==='jpeg')
    return new Blob([encodeJpegScaled({width,height,data},95)],{type:'image/jpeg'});
  if(format==='raw'||format==='rgba')return new Blob([data]);
  if(format==='tif'||format==='tiff')return new Blob([tiff(data,width,height)],{type:'image/tiff'});
  throw Error(`Format '${format}' is not supported.`);
}
