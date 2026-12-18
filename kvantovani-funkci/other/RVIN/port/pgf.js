import {figureBoxes,sliceGeometry,contourCollections,subplotParameters,tightenSubplot} from './matplotlib.js';
import {plotImageLayer,polarCircle} from './vector-geometry.js';
import {encodeAggPng} from './agg-png.js';
import {cleanAggPaths} from './agg-wasm.js';

const decimal=n=>n.toFixed(6);
const inches=points=>decimal(points/72)+'in';
const point=(x,y)=>`\\pgfqpoint{${inches(x)}}{${inches(y)}}`;
const bracket=p=>`{${p}}`;
const rectangle=(x,y,w,h)=>`\\pgfpathrectangle{${point(x,y)}}{${point(w,h)}}`;
const corners='\\pgfsetroundjoin';
const caps=projecting=>projecting?'\\pgfsetrectcap':'\\pgfsetbuttcap';
const pen='\\pgfsetlinewidth{1.003750pt}';
const fill='\\pgfusepath{fill}',stroke='\\pgfusepath{stroke}',clip='\\pgfusepath{clip}';
const begin='\\begin{pgfscope}',end='\\end{pgfscope}';
const close='\\pgfpathclose';

function paint(name,rgb) {
  return `\\definecolor{${name}}{rgb}{${Array.from(rgb,decimal).join(',')}}`;
}

function imageName(filename) {
  // The download name is editable. Do not write TeX control or path
  // characters into the image reference or save its companion elsewhere.
  const stem=filename.replace(/\.[^.]*$/,'').replace(/[^A-Za-z0-9._ -]/g,'_').replace(/^\.+/,'').trim();
  return (stem||'figure')+'-img0.png';
}

export function pgfFigure(figure,pxWidth,pxHeight,filename,{view={x:0,y:0,scaleX:1,scaleY:1},subplot=null,cartesianLayout=null}={}) {
  const w=pxWidth*72/figure.dpi,h=pxHeight*72/figure.dpi;
  if(!subplot&&(figure.style===1||figure.style===4)&&!figure.logAxes){
    const seed=subplotParameters(pxWidth,pxHeight,figure,{view});
    subplot=tightenSubplot(w,h,figure,view,seed,'pgf');
  }
  const {box,transformed,contourAxes}=figureBoxes(w,h,figure,{view,subplot,vector:'pgf',cartesianLayout});
  const bottom=box.yOrigin??h-box.top-box.height;
  const ops=[
    '\\begingroup','\\makeatletter','\\begin{pgfpicture}',
    `\\pgfpathrectangle{\\pgfpointorigin}{${point(w,h)}}`,'\\pgfusepath{use as bounding box}',
    begin,'\\pgfsetfillcolor{white}',rectangle(0,0,w,h),fill,end,begin,
  ];
  const plotPoint=([x,y])=>bracket(point(x,h-y));
  function path(points){
    for(const [i,p] of points.entries())ops.push((i?'\\pgfpathlineto':'\\pgfpathmoveto')+plotPoint(p));
  }

  if(figure.style===7){
    const {start,curves}=polarCircle(box);
    ops.push('\\pgfpathmoveto'+plotPoint(start));
    for(const curve of curves)ops.push('\\pgfpathcurveto'+curve.map(plotPoint).join(''));
    ops.push(close,clip);
  } else ops.push(rectangle(box.left,bottom,box.width,box.height),clip);

  let image=null;
  if(figure.style===1||figure.style===4){
    const {data,width,height,scale}=plotImageLayer(figure,box,view,h);
    const name=imageName(filename);
    image={name,blob:encodeAggPng(data,width,height,null)};
    const reference=name.includes(' ')?'"'+name+'"':name;
    ops.push(`\\pgftext[at=${point(box.left,bottom)},left,bottom]{\\pgfimage[interpolate=true,width=${inches(width/scale)},height=${inches(height/scale)}]{${reference}}}`);
  } else if(figure.style>=5) {
    ops.push(caps(true),corners,pen,'\\pgfsetstrokecolor{black}');
    for(const {paths,alpha} of sliceGeometry(figure,transformed,true)){
      if(!paths.length)continue;
      ops.push(begin,`\\pgfsetstrokeopacity{${decimal(alpha)}}`);
      for(const points of paths)path(points);
      ops.push(stroke,end);
    }
  } else {
    const options={colorMode:'float',canvasHeight:h,axisLimits:contourAxes,yUp:true};
    const scale=figure.dpi/72;
    const bounds=[box.left,bottom,box.left+box.width,bottom+box.height].map(n=>n*scale);
    const contourPath=compound=>{
      // RendererPgf runs Matplotlib's cleanup in display pixels, before
      // converting the retained vertices to inches for TeX.
      const pixels=compound.map(ring=>ring.map(([x,y])=>[x*scale,y*scale]));
      for(const ring of cleanAggPaths(pixels,bounds)){
        for(const [i,[x,y]] of ring.entries())
          ops.push((i?'\\pgfpathlineto':'\\pgfpathmoveto')+bracket(point(x/scale,y/scale)));
      }
    };
    if(figure.style===3){
      for(const band of contourCollections(figure,transformed,{...options,filled:true})){
        if(!band.compounds.length)continue;
        ops.push(paint('currentfill',band.color),'\\pgfsetfillcolor{currentfill}');
        for(const compound of band.compounds){
          contourPath(compound);
          ops.push(fill);
        }
      }
    }
    ops.push(caps(false),corners,pen);
    for(const layer of contourCollections(figure,transformed,options)){
      if(!layer.compounds.length)continue;
      ops.push(paint('currentstroke',layer.color),'\\pgfsetstrokecolor{currentstroke}');
      for(const compound of layer.compounds){
        contourPath(compound);
        ops.push(stroke);
      }
    }
  }
  ops.push(end,'\\end{pgfpicture}','\\makeatother','\\endgroup');
  const headers=['%% Creator: RVIN browser port, PGF backend','%% Include with \\input{<filename>.pgf} and \\usepackage{pgf}.',
    ...(image?['%% Keep the PNG companion alongside the PGF file.']:[])];
  return {text:headers.join('\n')+'\n'+ops.join('%\n')+'%\n',image};
}
