// Implemented from historical LibTIFF tif_next.c and tif_thunder.c.
// See tiff-legacy-LICENSE.txt for the original notices.
function rows(width,height,bits){
  const stride=Math.ceil(width*bits/8),size=stride*height;
  if(!Number.isSafeInteger(size)||size>256*1024*1024)throw new Error('Out of memory');
  return {stride,out:new Uint8Array(size)};
}

export function decodeNextTiff(raw,width,height,tileWidth=width){
  // The archived decoder uses the full-image scanline and run width,
  // even when libtiff asks it to fill a smaller tile buffer. The caller
  // then interprets those bytes using the tile's own scanline width.
  const stride=Math.ceil(width/4),{out}=rows(tileWidth,height,2);
  out.fill(255);
  const copy=(start,count,dest)=>{
    if(dest<out.length)out.set(raw.subarray(start,start+Math.min(count,out.length-dest)),dest);
  };
  let p=0;
  for(let dest=0;dest<out.length;dest+=stride){
    function need(n){if(p+n>raw.length)throw new Error('Invalid TIFF NeXT scanline.');}
    need(1);
    let op=raw[p++];
    if(op===0){
      need(stride);
      copy(p,stride,dest);
      p+=stride;
    }else if(op===64){
      need(4);
      // A span's offset and length are byte counts in big-endian order,
      // even when the TIFF directory itself is little-endian.
      const first=raw[p]*256+raw[p+1],length=raw[p+2]*256+raw[p+3];
      p+=4;
      if(first+length>stride)throw new Error('Invalid TIFF NeXT literal span.');
      need(length);
      copy(p,length,dest+first);
      p+=length;
    }else{
      let x=0;
      while(x<width){
        const end=x+(op&63),gray=op>>>6;
        if(tileWidth===width&&end>stride*4)throw new Error('Invalid TIFF NeXT run.');
        while(x<end){
          const slot=dest+(x>>>2),shift=6-(x&3)*2;
          if(slot<out.length){
            if((x&3)===0)out[slot]=0;
            out[slot]|=gray<<shift;
          }
          x++;
        }
        if(x<width){need(1);op=raw[p++];}
      }
    }
  }
  return out;
}

const delta2=[0,1,0,-1],delta3=[0,1,2,3,0,-3,-2,-1];
export function decodeThunderTiff(raw,width,height){
  const {stride,out}=rows(width,height,4);
  let p=0;
  for(let y=0;y<height;y++){
    let x=0,last=0;
    const dest=y*stride;
    const write=n=>{
      if(x>=width)throw new Error('Invalid TIFF ThunderScan scanline.');
      last=n&15;
      out[dest+(x>>>1)]|=last<<((x&1)?0:4);
      x++;
    };
    while(x<width){
      if(p>=raw.length)throw new Error('Invalid TIFF ThunderScan scanline.');
      const op=raw[p++];
      switch(op>>>6){
        case 0:
          for(let n=op&63;n>0;n--)write(last);
          break;
        case 1:
          for(const d of [op>>>4&3,op>>>2&3,op&3])if(d!==2)write(last+delta2[d]);
          break;
        case 2:
          for(const d of [op>>>3&7,op&7])if(d!==4)write(last+delta3[d]);
          break;
        default:write(op);
      }
    }
  }
  return out;
}
