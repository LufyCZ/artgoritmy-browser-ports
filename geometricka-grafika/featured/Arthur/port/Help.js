import {decode,ArthurError} from './SDIMain.files.js';
// The bundled WinHelp 3.1 files use uncompressed 4096-byte topic pages.
export function readHelp(bytes){
 const b=new Uint8Array(bytes.buffer||bytes,bytes.byteOffset||0,bytes.byteLength),v=new DataView(b.buffer,b.byteOffset,b.length),u16=o=>v.getUint16(o,true),u32=o=>v.getUint32(o,true),directory=u32(4),page=directory+47,entries=u16(page+2),files={};let cursor=page+8;
 if(u32(0)!==0x00035f3f)throw new ArthurError(106);
 for(let i=0;i<entries;i++){let end=b.indexOf(0,cursor);files[decode(b.subarray(cursor,end))]=u32(end+1);cursor=end+5;}
 const start=files['|TOPIC'],size=u32(start+4),blocks=[],data=[];
 for(let pos=start+9;pos<start+9+size;pos+=4096){blocks.push(data.length);for(let i=pos+12;i<Math.min(pos+4096,start+9+size);i++)data.push(b[i]);}
 const topic=Uint8Array.from(data),t=new DataView(topic.buffer),topics=[];let link=12,previous=new Set();
 while(link!==0xffffffff){if(previous.has(link))throw new ArthurError(106);previous.add(link);const page=(link-12)>>>14,offset=(link-12)&16383,pos=blocks[page]+offset,length=t.getUint32(pos,true),count=t.getUint32(pos+4,true),body=t.getUint32(pos+16,true),kind=topic[pos+20];let text=decode(topic.subarray(pos+body,pos+body+count));
 if(body+count>length)throw new ArthurError(106);
 if(kind===2)topics.push({title:text.split('\0')[0],paragraphs:[]});else if(topics.length)topics.at(-1).paragraphs.push(text.replace(/\0/g,'\n').trim());
 link=t.getUint32(pos+12,true);
 }
 return topics;
}
