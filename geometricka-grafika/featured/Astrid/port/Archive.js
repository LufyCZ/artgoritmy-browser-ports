const encoder = new TextEncoder();
export function crc32(bytes) {
  let crc = -1;
  for (const b of bytes) { crc ^= b; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  return (crc ^ -1) >>> 0;
}
// A browser download cannot create a sibling Tiles directory; ZIP retains the original files unchanged.
export function zipFiles(files) {
  const chunks = [], central = []; let offset = 0;
  for (const [name, data] of files) {
    const path = encoder.encode(name), header = new Uint8Array(30 + path.length), v = new DataView(header.buffer), crc = crc32(data);
    v.setUint32(0,0x04034b50,true); v.setUint16(4,20,true); v.setUint16(6,0x800,true);
    v.setUint32(14,crc,true); v.setUint32(18,data.length,true); v.setUint32(22,data.length,true); v.setUint16(26,path.length,true); header.set(path,30);
    const entry = new Uint8Array(46+path.length), e = new DataView(entry.buffer);
    e.setUint32(0,0x02014b50,true); e.setUint16(4,20,true); e.setUint16(6,20,true); e.setUint16(8,0x800,true);
    e.setUint32(16,crc,true); e.setUint32(20,data.length,true); e.setUint32(24,data.length,true); e.setUint16(28,path.length,true); e.setUint32(42,offset,true); entry.set(path,46);
    chunks.push(header,data); central.push(entry); offset += header.length + data.length;
  }
  const size = central.reduce((n,c)=>n+c.length,0), end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,size,true); e.setUint32(16,offset,true);
  const result = new Uint8Array(offset+size+22); let p=0;
  for (const c of [...chunks,...central,end]) { result.set(c,p); p+=c.length; }
  return result;
}
export function unzipFiles(bytes) {
  bytes = new Uint8Array(bytes); const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), files = new Map(); let p=0;
  while (p+4<=bytes.length && v.getUint32(p,true)===0x04034b50) {
    const flags=v.getUint16(p+6,true), method=v.getUint16(p+8,true), size=v.getUint32(p+18,true), length=v.getUint16(p+26,true), extra=v.getUint16(p+28,true);
    if (flags & 9 || method!==0) throw Error('Unsupported ZIP');
    const name=new TextDecoder().decode(bytes.subarray(p+30,p+30+length)), start=p+30+length+extra, end=start+size;
    if(end>bytes.length) throw Error('Invalid ZIP');
    const data=bytes.slice(start,end); if(crc32(data)!==v.getUint32(p+14,true)) throw Error('Invalid ZIP CRC');
    files.set(name.replaceAll('\\','/'),data); p=end;
  }
  if (!files.size || v.getUint32(p,true)!==0x02014b50) throw Error('Invalid ZIP');
  return files;
}
