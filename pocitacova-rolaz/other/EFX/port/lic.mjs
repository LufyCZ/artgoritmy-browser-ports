import {div,clamp,extended,fromNumber,add,toNumber} from './numeric.mjs';
const steps=[[0,0],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
// 0043a710–0043ac60: byte-valued direction fields; all fields exclude the outer border.
export function directionField(width,height,id,param,gray,kernels,rng,singular=true){
  if(width<3||height<3)throw Error('Access violation');
  const field=new Uint8Array(width*height),put=(x,y,d)=>{if(x>=0&&y>=0&&x<width&&y<height)field[y*width+x]=d;};
  if(id===710||id===740){
    rng.Randomize();let direction=0;
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const p=y*width+x;
      // Recovered code really uses +/-3 columns in the one-byte grayscale array.
      const indices=[p+width-3,p+width,p+width+3,p-3,p,p+3,p-width-3,p-width,p-width+3];
      const values=indices.map(i=>gray[i]??0);let largest=0;
      if(singular)direction=0;
      for(let k=0;k<4;k++){
        let value=0;for(let j=0;j<9;j++)value=(value+Math.imul(values[j],kernels[k][j]))|0;
        if(largest<Math.abs(value)){largest=Math.abs(value);direction=k+(value<1?5:1);}
      }
      put(x,y,direction);
    }
  }else if(id===760||id===770){
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++)put(x,y,id===770?param:((div(y,param)&1)===(div(x,param)&1)?3:1));
  }else if(id===790){
    for(let bx=0;bx<=div(width,param*2);bx++)for(let by=0;by<=div(height,param*2);by++){
      const cx=bx*2*param+param,cy=by*2*param+param;
      for(let r=0;r<param;r++){
        for(let j=0;j<r*2+1;j++)put(cx+r-1-j,cy-r-1,7);
        for(let j=0;j<r*2+1;j++)put(cx-r-1,cy-r+j,5);
        for(let j=0;j<r*2+1;j++)put(cx-r+j,cy+r,3);
        for(let j=0;j<(r+1)*2+1;j++)put(cx+r+1,cy+r-j,1);
      }
    }
  }else if(id===780){
    const cx=div(width,2),cy=div(height,2);
    function points(x,y,diagonal){
      const values=diagonal?[6,8,4,2,6,8,4,2]:[7,7,3,3,5,1,5,1];
      const pts=[[cx+x,cy+y],[cx-x,cy+y],[cx+x,cy-y],[cx-x,cy-y],[cx+y,cy+x],[cx-y,cy+x],[cx+y,cy-x],[cx-y,cy-x]];
      pts.forEach(([x,y],i)=>put(x,y,values[i]));
    }
    for(let radius=1;radius<Math.trunc(Math.sqrt(width*width+height*height));radius++){
      let x=0,y=radius,error=-2*radius+3,diagonal=false;
      while(x<y){points(x,y,diagonal);const old=y;if(error<0)error+=x*4+6;else{error+=(x-y)*4+10;y--;}x++;diagonal=old!==y;}
      if(y===x)points(x,y,diagonal);
    }
    for(let i=1;i<field.length;i++)if(field[i]===0)field[i]=field[i-1];
  }
  for(let x=0;x<width;x++){put(x,0,0);put(x,height-1,0);}for(let y=0;y<height;y++){put(0,y,0);put(width-1,y,0);}
  return field;
}
// 0044e464. The centre is included once; the reverse pass starts with the first reverse neighbour.
export function licInteger(img,field,length,gray,fixed=true){
  const out=img.clone(),w=img.width,h=img.height;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const sums=[0,0,0];let n=0,px=x,py=y;
    const len=fixed?length:div(gray[y*w+x],10);
    function sample(){for(let c=0;c<3;c++)sums[c]=(sums[c]+img.get(px,py,c))|0;}
    do{
      sample();n++;
      const direction=field[py*w+px];if(direction===0)break;
      if(!Number.isInteger(direction)||direction>8)throw Error('Access violation');
      const [dx,dy]=steps[direction];px+=dx;py+=dy;
    }while(n<len);
    px=x;py=y;let reverse=0;
    for(;reverse<len;reverse++){
      const direction=field[py*w+px];if(direction===0)break;
      if(!Number.isInteger(direction)||direction>8)throw Error('Access violation');
      const [dx,dy]=steps[direction];px-=dx;py-=dy;sample();
    }
    n+=reverse;for(let c=0;c<3;c++)out.data[y*out.stride+x*3+c]=clamp(div(sums[c],n));
  }
  return out;
}
// 0044e948: deliberately retains the shifted one-byte grayscale reads and extra output rows.
export function directionField5(width,height,gray,kernels,singular=true){
  if(width<4||height<2)throw Error('Access violation');
  const field=new Uint8Array(width*(height+2));let direction=0;
  for(let y=2;y<height;y++)for(let x=2;x<width-2;x++){
    const values=[];
    // shortcut: unknown grayscale heap bytes read as zero, replace only with recovered heap semantics.
    for(let row=0;row<5;row++)for(let col=0;col<5;col++)values.push(gray[(y+2-row)*width+x-6+col]??0);
    if(singular)direction=0;let largest=0;
    for(let k=0;k<kernels.length;k++){
      let sum=0;for(let j=0;j<25;j++)sum=(sum+Math.imul(values[j],kernels[k][j]))|0;
      if(largest<Math.abs(sum)){largest=Math.abs(sum);direction=k+1+(sum<1?kernels.length:0);}
    }
    field[y*width+x]=direction;
  }return field;
}
const floatConstants=new Map([[0.966,extended(17819554775203426861n,-64)],[0.259,extended(9555413430181547737n,-65)],[0.866,extended(15974880367832471699n,-64)],[0.707,extended(13041848060112652993n,-64)]]);
function shiftPosition(position,delta){
  let d=floatConstants.get(Math.abs(delta))??fromNumber(Math.abs(delta));if(delta<0)d={n:-d.n,e:d.e};
  return toNumber(add(fromNumber(position),d));
}
// 0044eb80: truncate floating positions from pixel centres; reverse uses the current field.
export function licFloat(img,field,length,steps){
  length&=255;const out=img.clone(),w=img.width,h=img.height;
  const readDirection=(x,y)=>{const p=y*w+x;if(p<0||p>=field.length)throw Error('Access violation');return field[p];};
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const sums=[0,0,0];let px=x+.5,py=y+.5,n=0,reverse=0;
    const sample=()=>{const ix=Math.trunc(px),iy=Math.trunc(py);for(let c=0;c<3;c++)sums[c]=(sums[c]+img.get(ix,iy,c))|0;};
    do{sample();n++;const d=readDirection(Math.trunc(px),Math.trunc(py));if(d===0)break;const step=steps[d];if(step){px=shiftPosition(px,step[0]);py=shiftPosition(py,step[1]);}}while(n<length);
    px=x+.5;py=y+.5;
    while(reverse<length){const d=readDirection(Math.trunc(px),Math.trunc(py));if(d===0)break;const step=steps[d];if(step){px=shiftPosition(px,-step[0]);py=shiftPosition(py,-step[1]);}sample();reverse++;}
    for(let c=0;c<3;c++)out.write(y*out.stride+x*3+c,clamp(div(sums[c],n+reverse)));
  }return out;
}
