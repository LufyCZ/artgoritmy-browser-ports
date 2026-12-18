import {TProjekt,TSymbol,TPrvekobrazu,TObraz,TEvokace,TGenerovani,THodnoceni} from './Unit4.js';
import {vecOf,arrayOf,ptr,ref,runtime} from './runtime.js';
const decoder=new TextDecoder('windows-1250');
const encoding=new Map(Array.from({length:256},(_,i)=>[decoder.decode(Uint8Array.of(i)),i]));
export const decode=b=>decoder.decode(b);
export const encode=s=>Uint8Array.from(s,c=>encoding.get(c)??63);
export class ArthurError extends Error {constructor(id){super(runtime.texty[id]||'Unknown file format.');this.id=id;}}
export class Reader {
 constructor(data){this.b=new Uint8Array(data.buffer||data,data.byteOffset||0,data.byteLength);this.i=0;this.v=new DataView(this.b.buffer,this.b.byteOffset,this.b.length);}
 take(n){if(n<0||this.i+n>this.b.length)throw new ArthurError(106);const b=this.b.slice(this.i,this.i+n);this.i+=n;return b;}
 u8(){return this.take(1)[0];} u16(){let b=this.take(2);return b[0]+b[1]*256;} i32(){const i=this.i;this.take(4);return this.v.getInt32(i,true);} f64(){const i=this.i;this.take(8);return this.v.getFloat64(i,true);} str(){return decode(this.take(this.u8()));} text(n){return decode(this.take(n));}
}
export class Writer {
 constructor(){this.a=[];} bytes(b){for(const v of b)this.a.push(v);} u8(n){this.a.push(n&255);} u16(n){this.u8(n);this.u8(n>>>8);} i32(n){for(let i=0;i<4;i++)this.u8(n>>>(i*8));} f64(n){const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,n,true);this.bytes(b);} str(s){const b=encode(s);this.u8(b.length);this.bytes(b.slice(0,b.length&255));} done(){return Uint8Array.from(this.a);}
}
export const crlf=s=>s.replace(/\r\n|\r|\n/g,'\n').replace(/\n/g,'\r\n');
// RichEdit Lines.Text adds a terminator to a nonempty unterminated string.
// Projects use it for field lengths, and construction import assigns via Lines.Text.
export const richEditLines=s=>{
 const text=crlf(s);
 return text&&!text.endsWith('\r\n')?text+'\r\n':text;
};
export function field8(value,mask){
 let shift=0;while(mask&&!(mask&1)){shift++;mask>>>=1;}if(!mask)return 0;const n=((value>>>shift)&mask)>>>0,bits=Math.floor(Math.log2(mask))+1;let out=0,filled=0;
 while(filled<8){const take=Math.min(bits,8-filled);out=(out<<take)|(n>>>(bits-take));filled+=take;}return out;
}
export function readBMP(r){
 const start=r.i;if(r.u16()!==0x4d42)throw new ArthurError(106);let size=r.i32();r.take(4);let off=r.i32();let header=r.i32();let width,height,bpp,compression=0,colors=0;
 if(header===12){width=r.u16();height=r.u16();r.u16();bpp=r.u16();}
 else if(header>=40){width=r.i32();height=r.i32();r.u16();bpp=r.u16();compression=r.i32();r.take(12);colors=r.i32();r.take(header-36);}
 else throw new ArthurError(106);
 if(width<=0||height===0||!Number.isSafeInteger(width*Math.abs(height)*4))throw new ArthurError(106);
 const topDown=height<0;height=Math.abs(height);let masks=[0x7c00,0x3e0,0x1f];
 if(compression===3){if(header===40)masks=[r.i32()>>>0,r.i32()>>>0,r.i32()>>>0];else masks=[52,56,60].map(o=>r.v.getUint32(start+o,true));}
 if(![0,1,2,3].includes(compression))throw new ArthurError(106);
 const palette=[];if(bpp<=8){const n=colors||1<<bpp;for(let i=0;i<n;i++){const b=r.take(header===12?3:4);palette.push([b[2],b[1],b[0]]);}}
 const pixels=new Uint8Array(width*height*4),stride=((width*bpp+31)>>5)<<2;
 const put=(x,y,rgb)=>{if(x>=0&&y>=0&&x<width&&y<height){const p=((topDown?y:height-1-y)*width+x)*4;pixels.set([...rgb,255],p);}};
 if(compression===1||compression===2){
  let x=0,y=0,pos=start+off,done=false;
  while(!done&&pos<start+size){const n=r.b[pos++],v=r.b[pos++];if(n){for(let i=0;i<n;i++)put(x++,y,palette[compression===1?v:(v>>((1-(i&1))*4))&15]);}else if(v===0){x=0;y++;}else if(v===1)done=true;else if(v===2){x+=r.b[pos++];y+=r.b[pos++];}else{const bytes=compression===1?v:(v+1)>>1;for(let i=0;i<v;i++)put(x++,y,palette[compression===1?r.b[pos+i]:(r.b[pos+(i>>1)]>>((1-(i&1))*4))&15]);pos+=bytes+(bytes&1);}}
 }else{
  if(start+off+stride*height>r.b.length)throw new ArthurError(106);
  const component=field8;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const row=start+off+y*stride;let rgb;
   if(bpp<=8){const v=r.b[row+((x*bpp)>>3)],shift=8-bpp-((x*bpp)&7);rgb=palette[(v>>>shift)&((1<<bpp)-1)];}
   else if(bpp===16){const v=r.b[row+x*2]+(r.b[row+x*2+1]<<8);rgb=masks.map(m=>component(v,m));}
   else if(bpp===24||bpp===32){const pos=row+x*(bpp>>3);if(compression===3){const v=r.v.getUint32(pos,true);rgb=masks.map(m=>component(v,m));}else rgb=[r.b[pos+2],r.b[pos+1],r.b[pos]];}
   else throw new ArthurError(106);if(!rgb)throw new ArthurError(106);put(x,y,rgb);
  }
 }
 if(size<off||start+size>r.b.length)throw new ArthurError(106);r.i=start+size;
 return {width,height,pixels,bmp:r.b.slice(start,start+size)};
}
export function writeBMP(img){
 const w=new Writer(),stride=img.width*4,size=54+stride*img.height;
 w.u16(0x4d42);w.i32(size);w.i32(0);w.i32(54);w.i32(40);w.i32(img.width);w.i32(img.height);w.u16(1);w.u16(32);w.i32(0);w.i32(stride*img.height);for(let i=0;i<4;i++)w.i32(0);
 for(let y=img.height-1;y>=0;y--)for(let x=0;x<img.width;x++){const i=(y*img.width+x)*4;w.u8(img.pixels[i+2]);w.u8(img.pixels[i+1]);w.u8(img.pixels[i]);w.u8(0);}return w.done();
}
export function rgb2hsl(proj,rgb){let a=[0,0,0];proj.rgb2hsl(...rgb,...a.map((_,i)=>ref(()=>a[i],v=>a[i]=v)));return a;}
export function hsl2rgb(proj,hsl){let a=[0,0,0];proj.hsl2rgb(...hsl,...a.map((_,i)=>ref(()=>a[i],v=>a[i]=v)));return a;}
export function zmenabarvyhrany(proj,s,edge,rgb){const hsl=rgb2hsl(proj,rgb);for(let j=0;j<3;j++)s.barvyhran[edge][j]=hsl[j];s.barva[2]=s.barvyhran.reduce((n,h)=>n+h[2],0)>>2;}
export function readSymbol(r,proj,name='',isBMP=false){
 const s=new TSymbol();if(!isBMP)s.nastavit(r.take(21));const img=readBMP(r);Object.assign(s,img,{name});
 if(img.width!==img.height)throw new ArthurError(12);if(proj.symboly.length&&img.width!==proj.obraz.rozmerprvku)throw new ArthurError(11);
 if(isBMP){const color=(x,y)=>[...s.pixels.slice((y*s.width+x)*4,(y*s.width+x)*4+3)];zmenabarvyhrany(proj,s,0,color(s.width>>1,0));zmenabarvyhrany(proj,s,1,color(s.width-1,s.height>>1));zmenabarvyhrany(proj,s,2,color(s.width>>1,s.height-1));zmenabarvyhrany(proj,s,3,color(0,s.height>>1));let mono=true;for(let i=0;i<s.pixels.length;i+=4)for(let j=0;j<3;j++)mono&&=s.pixels[i+j]===s.pixels[j];if(mono)for(let i=0;i<3;i++)s.barva[i]=s.barvyhran[0][i];else{s.typ=1;s.symetrie=0;}}
 if(!proj.symboly.length)proj.obraz.rozmerprvku=s.width;
 proj.symboly.push(s);return s;
}
export function writeSymbol(w,s){const t=new Uint8Array(21);s.atributy(t);w.bytes(t);w.bytes(s.bmp||writeBMP(s));}
export function readObraz(r,proj,withSymbols=false){
 let t=r.take(14),n=t[0]+(t[1]<<8),k=t[2]+(t[3]<<8),old=proj.obraz,pocet=proj.symboly.length;
 if(pocet&&k!==old.rozmerprvku&&withSymbols)throw new ArthurError(110);
 let o=new TObraz(n,k);o.nastavit(t);if(pocet&&old.rozmerprvku!==k)o.rozmerprvku=old.rozmerprvku;
 const count=t[10]+(t[11]<<8)+(t[12]<<16)+(t[13]<<24),indexy=[];let missing=false;
 if(count<0||count>(r.b.length-r.i)/13)throw new ArthurError(106);
 for(let i=0;i<count;i++){t=r.take(13);const p=new TPrvekobrazu();p.nastavit(t);if(p.index===65535)p.index=-1;indexy.push(p.index);if(!withSymbols&&p.index>=pocet)missing=true;else o.pridatprvek(p,t[9]+(t[10]<<8),t[11]+(t[12]<<8));}
 if(withSymbols){const ids=[...new Set(indexy)].filter(i=>i>=0).sort((a,b)=>a-b);for(const col of o.matice)for(const p of col)if(p&&p.index>=0)p.index=ids.indexOf(p.index)+pocet;const count=r.u16();for(let i=0;i<count;i++)readSymbol(r,proj,r.str());}
 proj.obraz=o;return missing;
}
export function writeObraz(w,proj,withSymbols=false){const o=proj.obraz,t=new Uint8Array(14);o.atributy(t);let count=o.pocetprvku();for(let i=0;i<4;i++)t[10+i]=(count>>>(i*8))&255;w.bytes(t);const used=new Set();
 for(let x=0;x<o.rozmermatice;x++)for(let y=0;y<o.rozmermatice;y++){const p=o.obsazeni(x,y);if(p){if(p.index>=0)used.add(p.index);p.atributy(t);t[9]=x&255;t[10]=x>>>8;t[11]=y&255;t[12]=y>>>8;w.bytes(t.slice(0,13));}}
 if(withSymbols){w.u16(used.size);for(const i of [...used].sort((a,b)=>a-b)){w.str(proj.symboly[i].name);writeSymbol(w,proj.symboly[i]);}}
}
export function readEvokace(r,p,preferences=true){let t=r.take(9),e=new TEvokace();e.nastavit(t);let n=t[7]+(t[8]<<8);if(preferences){for(let i=0;i<n;i++)e.nastavitpreferenci(i,r.u8());e.zmenavelikosti(p.symboly.length);}else for(let i=0;i<p.symboly.length;i++)e.nastavitpreferenci(i,p.evokace.vratitpreferenci(i));p.evokace=e;}
export function writeEvokace(w,p){let t=new Uint8Array(9),n=p.symboly.length;p.evokace.atributy(t);p.evokace.zmenavelikosti(n);t[7]=n&255;t[8]=n>>>8;w.bytes(t);for(let i=0;i<n;i++)w.u8(p.evokace.vratitpreferenci(i));}
export function readGenerovani(r,p){let t=r.take(11),s=p.obraz.symetrie,warning=s!==t[0]&&!([3,7,8].includes(s)&&[3,7,8].includes(t[0]));if(warning)t[1]=0;p.generovani=new TGenerovani();p.generovani.nastavit(t.slice(1));return warning;}
export function writeGenerovani(w,p){let t=new Uint8Array(11);t[0]=p.obraz.symetrie;p.generovani.atributy(t.subarray(1));w.bytes(t);}
export function readHodnoceni(r,p){let h=new THodnoceni();h.nastavit(r.take(10));h.textfunkce=r.str();p.functionText=r.str();h.c_M=r.f64();h.t_ref=r.f64();let n=r.i32();if(n<0||n>(r.b.length-r.i)/8)throw new ArthurError(106);for(let i=0;i<n;i++)h.vysledky.push_back(r.f64());n=r.i32();if(n<0||n>(r.b.length-r.i)/4)throw new ArthurError(106);for(let i=0;i<n;i++)h.pocty.push_back(r.i32());n=r.u16();for(let i=0;i<n;i++)h.nazvysymb.push_back(r.str());p.hodnoceni=h;}
export function writeHodnoceni(w,p){let h=p.hodnoceni,t=new Uint8Array(10);h.atributy(t);w.bytes(t);w.str(h.textfunkce);w.str(p.functionText||'');w.f64(h.c_M);w.f64(h.t_ref);w.i32(h.vysledky.length);for(const d of h.vysledky)w.f64(d);w.i32(h.pocty.length);for(const i of h.pocty)w.i32(i);w.u16(h.nazvysymb.length);for(const s of h.nazvysymb)w.str(s);}
export function readProject(data){const r=new Reader(data),p=new TProjekt();p.datumvytvoreni=r.f64();p.datumzmeny=r.f64();p.autor=r.str();p.nazev=r.str();p.popis=r.text(r.u16());const count=r.u16();for(let i=0;i<count;i++)readSymbol(r,p,r.str());p.names[1]=r.str();readObraz(r,p);p.names[2]=r.str();p.grammar=r.text(r.u16());p.names[3]=r.str();readEvokace(r,p);p.names[4]=r.str();readGenerovani(r,p);p.names[5]=r.str();readHodnoceni(r,p);return p;}
export function writeProject(p){let w=new Writer();w.f64(p.datumvytvoreni);w.f64(p.datumzmeny);w.str(p.autor);w.str(p.nazev);let b=encode(richEditLines(p.popis)).slice(0,65535);w.u16(b.length);w.bytes(b);w.u16(p.symboly.length);for(const s of p.symboly){w.str(s.name);writeSymbol(w,s);}w.str(p.names[1]);writeObraz(w,p);w.str(p.names[2]);b=encode(richEditLines(p.grammar)).slice(0,65535);w.u16(b.length);w.bytes(b);w.str(p.names[3]);writeEvokace(w,p);w.str(p.names[4]);writeGenerovani(w,p);w.str(p.names[5]);writeHodnoceni(w,p);return w.done();}
