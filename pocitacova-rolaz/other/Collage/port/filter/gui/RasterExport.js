import {deflate} from '../../../../../../_runtime/pako/deflate.mjs';
import {encodeJpeg} from '../../../../../../_runtime/ijg/Jpeg.mjs';

const pngSignature=Uint8Array.of(137,80,78,71,13,10,26,10);
const crcTable=Uint32Array.from({length:256},(_,crc)=>{
 for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
 return crc>>>0;
});

function chunk(type,payload) {
 const result=new Uint8Array(12+payload.length),view=new DataView(result.buffer);
 view.setUint32(0,payload.length);
 for(let i=0;i<4;i++)result[i+4]=type.charCodeAt(i);
 result.set(payload,8);
 let crc=-1;
 for(let i=4;i<result.length-4;i++)crc=(crc>>>8)^crcTable[(crc^result[i])&255];
 view.setUint32(result.length-4,~crc);
 return result;
}

export function encodePng({width,height,data}) {
 // The original TYPE_INT_RGB writer uses unfiltered scanlines and a single
 // level-9 zlib stream divided into at most 32 KiB IDAT payloads.
 const stride=width*3,rows=new Uint8Array((1+stride)*height);
 for(let y=0;y<height;y++)rows.set(data.subarray(y*stride,(y+1)*stride),y*(stride+1)+1);
 const stream=deflate(rows,{level:9});
 const ihdr=new Uint8Array(13),view=new DataView(ihdr.buffer);
 view.setUint32(0,width);view.setUint32(4,height);
 ihdr.set([8,2],8);
 const parts=[pngSignature,chunk('IHDR',ihdr)];
 for(let i=0;i<stream.length;i+=32768)parts.push(chunk('IDAT',stream.subarray(i,i+32768)));
 parts.push(chunk('IEND',new Uint8Array()));
 return new Blob(parts,{type:'image/png'});
}

export function encodeImageIoJpeg({width,height,data}) {
 const rgba=new Uint8Array(width*height*4);
 for(let i=0,j=0;i<data.length;i+=3,j+=4){
  rgba[j]=data[i];rgba[j+1]=data[i+1];rgba[j+2]=data[i+2];rgba[j+3]=255;
 }
 const jpeg=encodeJpeg({width,height,data:rgba},75);
 jpeg[12]=2; // The default ImageIO APP0 marker uses JFIF 1.02, not 1.01.
 return new Blob([jpeg],{type:'image/jpeg'});
}
