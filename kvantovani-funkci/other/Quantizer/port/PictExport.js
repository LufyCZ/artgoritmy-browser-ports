// ImageMagick 7.0.6-7's QuickDraw PICT v2 raster writer.
// Copyright ImageMagick Studio LLC. See ImageMagick-LICENSE.txt.

function packRow(scanline,packed) {
  let used=0,literal=0;
  const finishLiteral=()=>{
    if (literal) packed[used++]=literal-1;
    literal=0;
  };
  // The delegate makes packets from the right, then writes the
  // resulting bytes in reverse. Forward PackBits chooses different
  // literal and repeat boundaries even when the result decodes alike.
  for (let at=scanline.length-1; at>=0;) {
    const value=scanline[at];
    let run=1;
    while (at-run>=0 && scanline[at-run]===value) run++;
    at-=run;
    if (run<3) {
      for (let i=0; i<run; i++) {
        packed[used++]=value;
        if (++literal===128) finishLiteral();
      }
    } else {
      finishLiteral();
      while (run) {
        const n=Math.min(128,run);
        packed[used++]=value;
        packed[used++]=257-n;
        run-=n;
      }
    }
  }
  finishLiteral();
  return used;
}

export function encodePict(data,width,height) {
  const stride=width*4;
  const header=new Uint8Array(634);
  const view=new DataView(header.buffer);
  let offset=514;
  const word=value=>{view.setUint16(offset,value);offset+=2;};
  const long=value=>{view.setUint32(offset,value);offset+=4;};
  const bounds=()=>{word(0);word(0);word(height);word(width);};
  const resolution=()=>{long(72<<16);long(72<<16);};
  bounds();
  word(0x0011); word(0x02ff); word(0x0c00);
  long(0xfffe0000);
  resolution(); bounds(); long(0);
  word(1); word(10); bounds();
  word(0x009a); long(255); word(0x8000|stride); bounds();
  word(0); word(4); long(0); resolution();
  word(16); word(32); word(4); word(8);
  long(0); long(0); long(0);
  bounds(); bounds(); word(64);

  const scanline=new Uint8Array(stride), packed=new Uint8Array(stride*2);
  const parts=[header];
  let rowBytes=0;
  const prefix=stride>200 ? 2 : 1;
  for (let y=0; y<height; y++) {
    let i=y*stride;
    for (let x=0; x<width; x++,i+=4) {
      scanline[x]=data[i+3];
      scanline[x+width]=data[i];
      scanline[x+2*width]=data[i+1];
      scanline[x+3*width]=data[i+2];
    }
    const count=packRow(scanline,packed), row=new Uint8Array(prefix+count);
    if (prefix===2) row[0]=count>>8;
    row[prefix-1]=count;
    for (let i=0; i<count; i++) row[prefix+i]=packed[count-1-i];
    parts.push(row);
    rowBytes+=row.length;
  }
  const padding=rowBytes&1;
  if (padding) parts.push(Uint8Array.of(0));
  parts.push(Uint8Array.of(0,255));
  // The writer stores the result of seeking back to this field, not
  // the file length it obtained just before that seek.
  view.setUint16(512,512);
  return new Blob(parts,{type:'image/x-pict'});
}
