import {figureBoxes,sliceGeometry,contourCollections} from './matplotlib.js';
import {plotImageLayer,polarCircle} from './vector-geometry.js';
import {deflate} from './3rdparty/pako/deflate.mjs';

const encoder=new TextEncoder();
const ref=n=>n+' 0 R';
function number(value) {
  if(!Number.isFinite(value)||Math.abs(value)>=1e21)throw Error('Invalid PDF coordinate');
  return value.toFixed(10).replace(/\.?0+$/,'').replace(/^-0$/,'0');
}
const nums=(...values)=>values.map(number).join(' ');
const color=(components,operator)=>nums(...components)+' '+operator;

function makePdf() {
  const objects=[];
  function reserve(){return objects.push(null);}
  function add(value){return objects.push(value);}
  function put(n,value){objects[n-1]=value;}
  function stream(data,dictionary=''){
    const compressed=deflate(typeof data==='string'?encoder.encode(data):data);
    return new Blob([`<< /Length ${compressed.length} /Filter /FlateDecode ${dictionary} >>\nstream\n`,compressed,'\nendstream']);
  }
  function finish(root) {
    const parts=[encoder.encode('%PDF-1.4\n'),new Uint8Array([37,172,220,32,171,186,10])],offsets=[];
    let length=parts.reduce((sum,p)=>sum+p.length,0);
    for(const [i,object] of objects.entries()){
      offsets.push(length);
      const part=new Blob([`${i+1} 0 obj\n`,object,'\nendobj\n']);
      parts.push(part);
      length+=part.size;
    }
    const rows=offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('');
    parts.push(`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${rows}trailer\n<< /Size ${objects.length+1} /Root ${ref(root)} >>\nstartxref\n${length}\n%%EOF\n`);
    return new Blob(parts,{type:'application/pdf'});
  }
  return {reserve,add,put,stream,finish};
}

export function pdfFigure(figure,pxWidth,pxHeight,{view={x:0,y:0,scaleX:1,scaleY:1},subplot=null}={}) {
  const w=pxWidth*72/figure.dpi,h=pxHeight*72/figure.dpi;
  const {box,transformed,contourAxes}=figureBoxes(w,h,figure,{view,subplot,vector:'pdf'});
  const bottom=h-box.top-box.height;
  const pdf=makePdf(),root=pdf.reserve(),pages=pdf.reserve(),page=pdf.reserve();
  const ops=['1 j','1 g 0 w 1 G',`0 0 m ${nums(w,0)} l ${nums(w,h)} l ${nums(0,h)} l h f`];
  const resources=[];
  const point=([x,y])=>nums(x,h-y);
  function path(points){
    return points.map((p,i)=>point(p)+(i?' l':' m')).join('\n');
  }
  ops.push('q');
  if(figure.style!==7)ops.push(nums(box.left,bottom,box.width,box.height)+' re W n');
  if(figure.style===7){
    const {start,curves}=polarCircle(box);
    ops.push(point(start)+' m',...curves.map(curve=>curve.map(point).join(' ')+' c'),'h W n');
  }
  if(figure.style===1||figure.style===4){
    const {data,width,height,scale}=plotImageLayer(figure,box,view,h);
    const rgb=new Uint8Array(width*height*3),alpha=new Uint8Array(width*height);
    for(let i=0;i<alpha.length;i++){
      rgb[i*3]=data[i*4];rgb[i*3+1]=data[i*4+1];rgb[i*3+2]=data[i*4+2];
      alpha[i]=data[i*4+3];
    }
    const imageDict=`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /BitsPerComponent 8`;
    const mask=pdf.add(pdf.stream(alpha,imageDict+' /ColorSpace /DeviceGray'));
    const image=pdf.add(pdf.stream(rgb,imageDict+` /ColorSpace /DeviceRGB /SMask ${ref(mask)}`));
    resources.push(`/XObject << /I1 ${ref(image)} >>`);
    ops.push('q '+nums(width/scale,0,0,height/scale,box.left,bottom)+' cm /I1 Do Q');
  } else if(figure.style>=5) {
    const states=[];
    ops.push('2 J 1 w 0 G');
    for(const {paths,alpha} of sliceGeometry(figure,transformed,true)){
      if(!paths.length)continue;
      const name='/A'+(states.length+1);
      const a=number(alpha);
      states.push(`${name} << /Type /ExtGState /CA ${a} /ca ${a} >>`);
      ops.push(name+' gs',...paths.map(path),'S');
    }
    if(states.length)resources.push('/ExtGState << '+states.join(' ')+' >>');
  } else {
    const options={colorMode:'float',canvasHeight:h,axisLimits:contourAxes};
    if(figure.style===3){
      for(const band of contourCollections(figure,transformed,{...options,filled:true})){
        if(band.compounds.length)ops.push(color(band.color,'rg'));
        for(const compound of band.compounds){
          for(const ring of compound)ops.push(path(ring));
          ops.push('f');
        }
      }
    }
    ops.push('0 J 1 w');
    for(const layer of contourCollections(figure,transformed,options)){
      if(layer.compounds.length)ops.push(color(layer.color,'RG'));
      for(const compound of layer.compounds){
        for(const points of compound)ops.push(path(points));
        ops.push('S');
      }
    }
  }
  ops.push('Q','');
  const contents=pdf.add(pdf.stream(ops.join('\n')));
  pdf.put(root,`<< /Type /Catalog /Pages ${ref(pages)} >>`);
  pdf.put(pages,`<< /Type /Pages /Kids [${ref(page)}] /Count 1 >>`);
  pdf.put(page,`<< /Type /Page /Parent ${ref(pages)} /MediaBox [0 0 ${nums(w,h)}] /Group << /Type /Group /S /Transparency /CS /DeviceRGB >> /Resources << ${resources.join(' ')} >> /Contents ${ref(contents)} >>`);
  return pdf.finish(root);
}
