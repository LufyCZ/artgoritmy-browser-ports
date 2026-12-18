import {figureBoxes,sliceGeometry,contourCollections} from './matplotlib.js';
import {plotImageLayer,polarCircle,vectorNumber} from './vector-geometry.js';
import {encodeAggPng} from './agg-png.js';

const colorHex=color=>'#'+Array.from(color,c=>c.toString(16).padStart(2,'0')).join('');

const fmt=n=>vectorNumber(n);
const attr=n=>vectorNumber(n,12);
const clip='plot-clip';
const clipAttribute=`clip-path="url(#${clip})"`;

function pathData(points){
  return points.map(([x,y],i)=>(i?'L':'M')+fmt(x)+' '+fmt(y)).join('\n');
}
function circleData(box) {
  const {start,curves}=polarCircle(box),pair=([x,y])=>fmt(x)+' '+fmt(y);
  return ['M'+pair(start),...curves.map(curve=>'C'+curve.map(pair).join(' ')),'z'].join('\n');
}
function writeContourCollections(parts,figure,box,axisLimits,height){
  let index=0;
  const y=attr(height),offset=/^\d+$/.test(y)?y+'.0':y;
  for(const filled of figure.style===3?[true,false]:[false]){
    let number=0;
    const name=filled?'PathCollection':'LineCollection';
    for(const {compounds,color} of contourCollections(figure,box,{filled,axisLimits,canvasHeight:height,relative:true})){
      const key=(index++).toString(16);
      parts.push(`   <g id="${name}_${++number}">`);
      const paths=compounds.map((compound,i)=>({
        id:`collection-${key}-${i.toString(16)}`,
        data:compound.map(path=>pathData(path)).join('\n'),
      }));
      if(paths.length){
        parts.push('    <defs>');
        for(const {id,data} of paths)parts.push(`     <path d="\n${data}" id="${id}"/>`);
        parts.push('    </defs>');
      }else parts.push('    <defs/>');
      const rgb=colorHex(color);
      const style=filled?(rgb==='#000000'?'':` style="fill:${rgb};"`):` style="fill:none;stroke:${rgb};"`;
      for(const {id} of paths)
        parts.push(`    <g ${clipAttribute}>\n     <use${style} x="0.0" xlink:href="#${id}" y="${offset}"/>\n    </g>`);
      parts.push('   </g>');
    }
  }
}

async function svgImageLayer(figure,box,view,height) {
  const {data,width,height:rows,scale}=plotImageLayer(figure,box,view,height);
  const bytes=new Uint8Array(await encodeAggPng(data,width,rows,null).arrayBuffer());
  let raw='';
  for(let i=0;i<bytes.length;i+=0x4000)raw+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
  const w=width/scale,h=rows/scale;
  return `   <g ${clipAttribute}>\n    <image height="${attr(h)}" id="plot-image" width="${attr(w)}" x="${attr(box.left)}" xlink:href="data:image/png;base64,\n${btoa(raw)}" y="${attr(box.top+box.height-h)}"/>\n   </g>`;
}

export async function svgFigure(figure,pxWidth,pxHeight,options={}) {
  const w=pxWidth*72/figure.dpi,h=pxHeight*72/figure.dpi;
  const view=options.view??{x:0,y:0,scaleX:1,scaleY:1};
  const {box,transformed,contourAxes}=figureBoxes(w,h,figure,{...options,vector:true});
  const polar=figure.style===7,isImage=figure.style===1||figure.style===4;
  const parts=[
    '<?xml version="1.0" encoding="utf-8" standalone="no"?>',
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN"',
    '  "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">',
    `<svg height="${Math.trunc(h)}pt" version="1.1" viewBox="0 0 ${Math.trunc(w)} ${Math.trunc(h)}" width="${Math.trunc(w)}pt" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">`,
    ' <defs>','  <style type="text/css">','*{stroke-linecap:butt;stroke-linejoin:round;}','  </style>',' </defs>',
    ' <g id="figure_1">','  <g id="patch_1">',
    `   <path d="\nM0 ${fmt(h)}\nL${fmt(w)} ${fmt(h)}\nL${fmt(w)} 0\nL0 0\nz\n" style="fill:#ffffff;"/>`,
    '  </g>','  <g id="axes_1">',
  ];
  if(isImage){
    parts.push(await svgImageLayer(figure,box,view,h));
  } else if(figure.style>=5) {
    let i=0;
    for(const {paths,alpha} of sliceGeometry(figure,transformed,true)){
      parts.push(`   <g id="line2d_${++i}">`);
      if(paths.length)parts.push(`    <path ${clipAttribute} d="\n${paths.map(p=>pathData(p)).join('\n')}" style="fill:none;${alpha===1?'':'opacity:'+attr(alpha)+';'}stroke:#000000;stroke-linecap:square;"/>`);
      parts.push('   </g>');
    }
  } else {
    // The standalone outline collection uses the subplot's normalized
    // origin reconstructed in display units. At the left boundary that
    // round trip can change the last digit emitted by the SVG formatter.
    const placement=figure.style===2&&!options.subplot?
      {...transformed,left:transformed.left+(box.left/w*w-box.left)}:transformed;
    writeContourCollections(parts,figure,placement,contourAxes,h);
  }
  parts.push('  </g>',' </g>',' <defs>',`  <clipPath id="${clip}">`,
    polar?`   <path d="\n${circleData(box)}\n"/>`:
      `   <rect height="${attr(box.height)}" width="${attr(box.width)}" x="${attr(box.left)}" y="${attr(box.top)}"/>`,
    '  </clipPath>',' </defs>','</svg>','');
  return parts.join('\n');
}
