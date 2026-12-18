// ImageMagick 7.0.6-7 PCL raster writer, for Quantizer's single RGBA frame.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.
const esc = '\x1b';

function isBilevel(data) {
  for (let i=0; i<data.length; i+=4) {
    const r=data[i];
    if ((r!==0 && r!==255) || r!==data[i+1] || r!==data[i+2]) return false;
  }
  return true;
}

function deltaRow(row,previous,output) {
  let at=0, used=0;
  while (at<row.length) {
    const from=at;
    while (at<row.length && row[at]===previous[at]) at++;
    if (at===row.length) break;
    let unchanged=at-from;
    const start=at;
    while (at<row.length && row[at]!==previous[at]) at++;
    for (let p=start; p<at;) {
      const count=Math.min(8,at-p);
      output[used++]=((count-1)<<5)|Math.min(31,unchanged);
      if (unchanged>=31) {
        unchanged-=31;
        // An extended offset always has a final byte below 255,
        // including a zero after an exact multiple of 255.
        while (unchanged>=255) {
          output[used++]=255;
          unchanged-=255;
        }
        output[used++]=unchanged;
      }
      output.set(row.subarray(p,p+count),used);
      used+=count;
      p+=count;
      unchanged=0;
    }
  }
  return used;
}

export function encodePcl(data,width,height) {
  const mono=isBilevel(data);
  const stride=mono ? Math.ceil(width/8) : width*3;
  const row=new Uint8Array(stride), previous=new Uint8Array(stride);
  const delta=new Uint8Array(2*stride+2);
  const parts=[`${esc}E${esc}*r3F${esc}*r${width}s${height}T${esc}*t75R${esc}&l0E`];
  if (!mono) parts.push(`${esc}*v6W`,Uint8Array.of(0,3,0,8,8,8));
  parts.push(`${esc}*r1A${esc}*b0Y${esc}*b3M`);
  for (let y=0; y<height; y++) {
    let src=y*width*4;
    if (mono) {
      row.fill(0);
      for (let x=0; x<width; x++,src+=4) {
        if (data[src]===0) row[x>>3]|=128>>(x&7);
      }
    } else {
      for (let i=0; i<row.length; i+=3,src+=4) {
        row[i]=data[src];
        row[i+1]=data[src+1];
        row[i+2]=data[src+2];
      }
    }
    // The delegate starts with the complement so the first row is
    // written in full, even if it is entirely zero.
    if (y===0) {
      for (let i=0; i<stride; i++) previous[i]=row[i]^255;
    }
    const count=deltaRow(row,previous,delta);
    parts.push(`${esc}*b${count}W`);
    if (count) parts.push(delta.slice(0,count));
    previous.set(row);
  }
  parts.push(`${esc}*rB${esc}E`);
  return new Blob(parts,{type:'application/vnd.hp-pcl'});
}
