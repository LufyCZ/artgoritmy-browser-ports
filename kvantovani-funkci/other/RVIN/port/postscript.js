import {figureBoxes,sliceGeometry,contourCollections} from './matplotlib.js';
import {plotImageLayer,polarCircle,vectorNumber} from './vector-geometry.js';

const prolog=[
  '%%BeginProlog',
  '/mpldict 7 dict def',
  'mpldict begin',
  '/m { moveto } bind def',
  '/l { lineto } bind def',
  '/r { rlineto } bind def',
  '/c { curveto } bind def',
  '/cl { closepath } bind def',
  '/box { m 1 index 0 r 0 exch r neg 0 r cl } bind def',
  '/clipbox { box clip newpath } bind def',
  'end',
  '%%EndProlog',
];

const fixed=n=>n.toFixed(3).replace(/\.?0+$/,'').replace(/^-0$/,'0');
const fmt4=n=>vectorNumber(n,4);
const fmt6=n=>vectorNumber(n);
const fmt12=n=>vectorNumber(n,12);
const hex=Array.from({length:256},(_,i)=>i.toString(16).padStart(2,'0'));

function color([r,g,b]){
  if(r===g&&g===b)return r.toFixed(3)+' setgray';
  return [r,g,b].map(n=>n.toFixed(3)).join(' ')+' setrgbcolor';
}

function* imageCommands(figure,box,view,pageHeight) {
  const {data,width,height,scale}=plotImageLayer(figure,box,view,pageHeight);
  const bottom=pageHeight-box.top-box.height;
  yield 'gsave';
  yield [box.width,box.height,box.left,bottom].map(fixed).join(' ')+' clipbox';
  yield '[1 0 0 1 0 0] concat';
  yield [box.left,bottom].map(fmt12).join(' ')+' translate';
  yield [width/scale,height/scale].map(fmt12).join(' ')+' scale';
  yield `/DataString ${width} string def`;
  yield `${width} ${height} 8 [ ${width} 0 0 -${height} 0 ${height} ]`;
  yield '{ currentfile DataString readhexstring pop } bind false 3 colorimage';
  // This backend discards the alpha channel rather than flattening it against
  // the white figure patch. SVG and PDF preserve that channel.
  let line='';
  for(let i=0;i<data.length;i+=4){
    for(let c=0;c<3;c++){
      line+=hex[data[i+c]];
      if(line.length===128){yield line;line='';}
    }
  }
  if(line)yield line;
  yield 'grestore';
}

export function postscriptFigure(figure,pxWidth,pxHeight,{eps=false,view={x:0,y:0,scaleX:1,scaleY:1},subplot=null,cartesianLayout=null}={}) {
  const w=pxWidth/figure.dpi*72,h=pxHeight/figure.dpi*72;
  // Matplotlib 1.3.1 centers even EPS on the configured portrait Letter
  // paper. When the figure exceeds the paper, its bounding box can be negative.
  const x=(612-w)/2,y=(792-h)/2;
  const bbox=[x,y,x+w,y+h].map(Math.trunc).join(' ');
  const {box,transformed,contourAxes}=figureBoxes(w,h,figure,{view,subplot,vector:'ps',cartesianLayout});
  const bottom=box.yOrigin??h-box.top-box.height;
  const header=[eps?'%!PS-Adobe-3.0 EPSF-3.0':'%!PS-Adobe-3.0','%%Creator: RVIN browser port','%%Orientation: portrait'];
  if(!eps)header.push('%%DocumentPaperSizes: letter');
  header.push('%%BoundingBox: '+bbox);
  if(!eps)header.push('%%Pages: 1');
  header.push('%%EndComments',...prolog);
  if(!eps)header.push('%%Page: 1 1');
  const ops=[...header,'mpldict begin',`${fixed(x)} ${fixed(y)} translate`,`${fixed(w)} ${fixed(h)} 0 0 clipbox`,
    'gsave',`0 0 m\n${fmt6(w)} 0 l\n${fmt6(w)} ${fmt6(h)} l\n0 ${fmt6(h)} l\ncl`,'1.000 setgray','fill','grestore'];
  const clip=[box.width,box.height,box.left,bottom].map(fmt4).join(' ')+' clipbox';
  const point=([x,y])=>fmt6(x)+' '+fmt6(h-y);
  const path=points=>points.map((p,i)=>point(p)+(i?' l':' m')).join('\n');
  if(figure.style===1||figure.style===4){
    // Avoid spreading a full-size embedded image's lines as function arguments.
    for(const command of imageCommands(figure,box,view,h))ops.push(command);
  } else if(figure.style>=5) {
    ops.push('1.000 setlinewidth','1 setlinejoin','2 setlinecap','[] 0 setdash','0.000 setgray');
    let shapeClip=clip;
    if(figure.style===7){
      const {start,curves}=polarCircle(box);
      ops.push('/polarclip {',point(start)+' m',...curves.map(curve=>curve.map(point).join(' ')+' c'),
        'cl','clip','newpath','} bind def');
      shapeClip='polarclip';
    }
    // PostScript has no opacity for vector strokes. The original drops slice
    // opacity rather than blending or rasterizing them.
    for(const {paths} of sliceGeometry(figure,transformed,true)){
      if(paths.length)ops.push('gsave',shapeClip,...paths.map(path),'stroke','grestore');
    }
  } else {
    // The native collection backend transforms directly into bottom-origin points.
    const options={colorMode:'float',canvasHeight:h,axisLimits:contourAxes,yUp:true};
    const contourPath=points=>points.map(([x,y],i)=>fmt6(x)+' '+fmt6(y)+(i?' l':' m')).join('\n');
    if(figure.style===3){
      for(const band of contourCollections(figure,transformed,{...options,filled:true})){
        for(const compound of band.compounds){
          ops.push('gsave',clip);
          for(const ring of compound)ops.push(contourPath(ring));
          ops.push(color(band.color),'fill','grestore');
        }
      }
    }
    ops.push('1.000 setlinewidth','1 setlinejoin','0 setlinecap','[] 0 setdash');
    for(const layer of contourCollections(figure,transformed,options)){
      for(const compound of layer.compounds){
        ops.push('gsave',clip);
        for(const points of compound)ops.push(contourPath(points));
        ops.push(color(layer.color),'stroke','grestore');
      }
    }
  }
  ops.push('end','showpage');
  if(!eps)ops.push('%%EOF');
  return ops.join('\n')+'\n';
}
