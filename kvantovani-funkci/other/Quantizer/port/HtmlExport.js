// ImageMagick 7.0.6-7's HTML and SHTML image map layout.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
import {encodePng} from './PNG.js';
import {storeZip} from './ZipStore.js';

const text=value=>Array.from(value,character=>{
  if (character==='&') return '&amp;';
  if (character==='<') return '&lt;';
  if (character==='>') return '&gt;';
  if (character==='"') return '&quot;';
  const code=character.codePointAt(0);
  return code<0x20 || code>0x7e ? `&#${code};` : character;
}).join('');
const url=name=>encodeURIComponent(name);
const filenamePart=name=>name.split(/[\\/]/).at(-1);
const stem=name=>name.slice(0,name.lastIndexOf('.'));

export async function encodeImageMap(data,width,height,format,filename) {
  const name=filenamePart(filename), title=stem(name), id=text(title);
  const pngName=title+'.png', mapName=title+'_map.shtml';
  const map=target=>`<map id="${id}" name="${id}">\n`+
    `  <area href="${url(target)}" shape="rect" coords="0,0,${width-1},${height-1}" alt="" />\n</map>\n`;
  if (format==='shtml') return new Blob([map(name)],{type:'text/html'});
  const html=[
    '<?xml version="1.0" encoding="US-ASCII"?>',
    '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">',
    '<html>','<head>',`<title>${id}</title>`,'</head>','<body style="text-align: center;">',
    `<h1>${text(name)}</h1>`,'<div>',
    `<img usemap="#${id}" src="${url(pngName)}" style="border: 0;" alt="Image map" />`,
  ].join('\n')+'\n'+map(name)+'</div>\n</body>\n</html>\n';
  const encoder=new TextEncoder();
  return storeZip([
    {name,bytes:encoder.encode(html)},
    {name:pngName,bytes:new Uint8Array(await encodePng(data,width,height).arrayBuffer())},
    {name:mapName,bytes:encoder.encode(map(mapName))},
  ]);
}
