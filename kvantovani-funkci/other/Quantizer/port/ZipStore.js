import {crc32} from './Crc32.js';

export function bundleName(filename) {
  return filename.split(/[\\/]/).at(-1)+'.zip';
}

// Flat, UTF-8 ZIP entries. PNG data is already compressed, so store each file.
export function storeZip(files) {
  const members=[], directory=[], encoder=new TextEncoder();
  let offset=0, directoryBytes=0;
  for (const {name,bytes} of files) {
    const filename=encoder.encode(name);
    if (!name || name==='.' || name==='..' || /[\\/:\x00]/.test(name) || filename.length>65535)
      throw new Error('Invalid export filename.');
    const crc=crc32(bytes);
    function header(size,signature,central=false) {
      const storage=new Uint8Array(size+filename.length);
      const view=new DataView(storage.buffer);
      const u16=(at,value)=>view.setUint16(at,value,true);
      const u32=(at,value)=>view.setUint32(at,value,true);
      const at=central ? 6 : 4;
      u32(0,signature);
      if (central) u16(4,20);
      u16(at,20);
      u16(at+2,0x800);
      u16(at+8,33); // DOS date, 1980-01-01. Time and method are zero.
      u32(at+10,crc);
      u32(at+14,bytes.length);
      u32(at+18,bytes.length);
      u16(at+22,filename.length);
      if (central) u32(42,offset);
      storage.set(filename,size);
      return storage;
    }
    const local=header(30,0x04034b50), central=header(46,0x02014b50,true);
    members.push(local,bytes);
    directory.push(central);
    offset+=local.length+bytes.length;
    directoryBytes+=central.length;
  }
  const end=new Uint8Array(22), view=new DataView(end.buffer);
  view.setUint32(0,0x06054b50,true);
  view.setUint16(8,files.length,true);
  view.setUint16(10,files.length,true);
  view.setUint32(12,directoryBytes,true);
  view.setUint32(16,offset,true);
  return new Blob([...members,...directory,end],{type:'application/zip'});
}
