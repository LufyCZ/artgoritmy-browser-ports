const table=Uint32Array.from({length:256},(_,value)=>{
  for (let bit=0; bit<8; bit++) value=(value>>>1)^((value&1) ? 0xedb88320 : 0);
  return value;
});

export function crc32(bytes) {
  let crc=0xffffffff;
  for (let i=0; i<bytes.length; i++) crc=(crc>>>8)^table[(crc^bytes[i])&255];
  return (crc^0xffffffff)>>>0;
}
