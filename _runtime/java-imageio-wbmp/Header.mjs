// The Java 8 ImageIO file probe claims only Type 0 with an exact raster.
// Its variable-length dimensions are accumulated as signed Java ints.
export function readJavaWbmp(bytes) {
  if (bytes[0] !== 0 || bytes[1] !== 0) return null;
  let offset=2;
  const dimension=()=>{
    let value=0;
    while(offset<bytes.length) {
      const byte=bytes[offset++];
      value=(value<<7)|(byte&127);
      if(!(byte&128)) return value;
    }
    return 0;
  };
  const width=dimension(), height=dimension();
  if (width<=0 || height<=0) return null;
  const stride=Math.ceil(width/8);
  if (stride*height!==bytes.length-offset) return null;
  return {width,height,stride,raster:bytes.subarray(offset)};
}
