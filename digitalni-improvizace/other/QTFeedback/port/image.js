// QImage exposes straight PNG samples, including RGB beneath transparent pixels.
export async function decodePNG(buffer) {
  const bytes=new Uint8Array(buffer),view=new DataView(buffer),chunks=[];
  const signature=[137,80,78,71,13,10,26,10];
  if(!signature.every((v,i)=>bytes[i]===v))throw new Error('Invalid PNG');
  let width,height,channels;
  for(let p=8;p+12<=bytes.length;) {
    const size=view.getUint32(p),type=String.fromCharCode(...bytes.subarray(p+4,p+8));
    if(p+12+size>bytes.length)throw new Error('Truncated PNG');
    if(type==='IHDR') {
      width=view.getUint32(p+8);height=view.getUint32(p+12);
      channels=bytes[p+17]===2?3:bytes[p+17]===6?4:0;
      // These are the exact two PNG formats in the bundled gradients/heightmaps.
      if(size!==13||!width||!height||bytes[p+16]!==8||!channels||bytes[p+18]||bytes[p+19]||bytes[p+20])throw new Error('Unsupported PNG format');
    }
    if(type==='IDAT')chunks.push(bytes.slice(p+8,p+8+size));
    p+=size+12;if(type==='IEND')break;
  }
  if(!channels||!chunks.length)throw new Error('Incomplete PNG');
  const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('deflate'));
  const packed=new Uint8Array(await new Response(stream).arrayBuffer()),stride=width*channels;
  if(packed.length!==(stride+1)*height)throw new Error('Invalid PNG sample count');
  const samples=new Uint8Array(stride*height),data=new Uint8Array(width*height*4);
  const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
  for(let y=0;y<height;y++) {
    const filter=packed[y*(stride+1)];if(filter>4)throw new Error('Invalid PNG filter');
    for(let x=0;x<stride;x++) {
      const k=y*stride+x,a=x>=channels?samples[k-channels]:0,b=y?samples[k-stride]:0,c=y&&x>=channels?samples[k-stride-channels]:0;
      const prediction=[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter];
      samples[k]=(packed[y*(stride+1)+1+x]+prediction)&255;
    }
  }
  for(let i=0,j=0;i<samples.length;i+=channels,j+=4) {
    data[j]=samples[i];data[j+1]=samples[i+1];data[j+2]=samples[i+2];data[j+3]=channels===4?samples[i+3]:255;
  }
  return {width,height,data};
}
