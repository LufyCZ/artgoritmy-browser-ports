import {fromHsvF} from './color.mjs';
import {readTexture,serializeTexture} from './texture.mjs';
import {penDashSequence} from './qdashstroker.mjs';
export class Reader {
  constructor(bytes) {this.bytes=new Uint8Array(bytes.buffer||bytes,bytes.byteOffset||0,bytes.byteLength);this.view=new DataView(this.bytes.buffer,this.bytes.byteOffset,this.bytes.byteLength);this.pos=0;}
  read(method,n) {if(this.pos+n>this.bytes.length)throw Error('QDataStream: ReadPastEnd');const v=this.view[method](this.pos);this.pos+=n;return v;}
  u8(){return this.read('getUint8',1);} u16(){return this.read('getUint16',2);} i32(){return this.read('getInt32',4);} u32(){return this.read('getUint32',4);} u64(){return this.read('getBigUint64',8);} f64(){return this.read('getFloat64',8);}
  data(){const n=this.u32();if(n===0xffffffff)return new Uint8Array();if(this.pos+n>this.bytes.length)throw Error('QDataStream: ReadPastEnd');const b=this.bytes.slice(this.pos,this.pos+n);this.pos+=n;return b;}
  string(){const b=this.data();let s='';for(let i=0;i<b.length;i+=2)s+=String.fromCharCode(b[i]*256+b[i+1]);return s;}
  point(){return {x:this.i32(),y:this.i32()};} pointF(){return {x:this.f64(),y:this.f64()};}
  color(){const spec=this.u8(),a=this.u16(),r=this.u16(),g=this.u16(),b=this.u16(),pad=this.u16();const c=spec===2?fromHsvF(r===65535?-1:r/36000,g/65535,b/65535,a/65535):[r,g,b,a];return {spec,values:[a,r,g,b,pad],rgba:c};}
  brush(){
    const style=this.u8(),col=this.color(),brush={style,color:col.rgba,colorData:col};
    if(style>=15 && style<=17){
      const type=this.i32(),spread=this.i32(),coordinateMode=this.i32(),interpolationMode=this.i32(),n=this.u32(),stops=[];
      if(n>this.bytes.length/19)throw Error('QDataStream: ReadPastEnd');
      for(let i=0;i<n;i++){const pos=this.f64(),color=this.color();stops.push({pos,color:color.rgba,colorData:color});}
      const gradient={type,spread,coordinateMode,interpolationMode,stops};
      if(type===0){gradient.start=this.pointF();gradient.end=this.pointF();}
      else if(type===1){gradient.center=this.pointF();gradient.focal=this.pointF();gradient.radius=this.f64();}
      else if(type===2){gradient.center=this.pointF();gradient.angle=this.f64();}
      else throw Error('QGradient: Invalid type');
      brush.gradient=gradient;
      // QDataStream constructs a new QBrush from the gradient. Its separate
      // QColor field is not part of the gradient and is left invalid.
      brush.color=[0,0,0,65535];brush.colorData={spec:0,values:[65535,0,0,0,0]};
    } else if(style===24){
      brush.texture=this.i32()?readTexture(this):null;
      if(!brush.texture)brush.style=0;
    }
    brush.transform=Array.from({length:9},()=>this.f64());return brush;
  }
  pen(){const flags=this.u16(),cosmetic=this.u8(),width=this.f64(),brush=this.brush(),miterLimit=this.f64(),n=this.u32(),dash=[];if(n>this.bytes.length/8)throw Error('QDataStream: ReadPastEnd');for(let i=0;i<n;i++)dash.push(this.f64());const dashOffset=this.f64();return {flags,cosmetic,width,brush,miterLimit,dash,dashOffset};}
}
export class Writer {
  constructor(){this.bytes=[];}
  write(method,n,value){const b=new ArrayBuffer(n);new DataView(b)[method](0,value);this.bytes.push(...new Uint8Array(b));return this;}
  u8(v){return this.write('setUint8',1,v);}u16(v){return this.write('setUint16',2,v);}i32(v){return this.write('setInt32',4,v);}u32(v){return this.write('setUint32',4,v);}u64(v){return this.write('setBigUint64',8,BigInt(v));}f64(v){return this.write('setFloat64',8,v);}
  data(b){this.u32(b.length);for(const v of b)this.bytes.push(v);return this;}
  string(s){this.u32(s.length*2);for(let i=0;i<s.length;i++)this.u16(s.charCodeAt(i));return this;}
  point(p){this.i32(p.x);this.i32(p.y);return this;}pointF(p){this.f64(p.x);this.f64(p.y);return this;}
  color(c,raw){raw??=c.qcolor;this.u8(raw?.spec??1);for(const v of raw?.values??[c[3],c[0],c[1],c[2],0])this.u16(v);return this;}
  brush(b){this.u8(b.style);this.color(b.color,b.colorData);if(b.style===24){this.i32(b.texture?1:0);for(const v of b.texture?serializeTexture(b.texture):[])this.bytes.push(v);}else if(b.gradient){const g=b.gradient;this.i32(g.type);this.i32(g.spread);this.i32(g.coordinateMode);this.i32(g.interpolationMode);this.u32(g.stops.length);for(const s of g.stops){this.f64(s.pos);this.color(s.color,s.colorData);}if(g.type===0){this.pointF(g.start);this.pointF(g.end);}else if(g.type===1){this.pointF(g.center);this.pointF(g.focal);this.f64(g.radius);}else{this.pointF(g.center);this.f64(g.angle);}}for(const n of b.transform??[1,0,0,0,1,0,0,0,1])this.f64(n);return this;}
  pen(p){const dash=penDashSequence(p);this.u16(p.flags);this.u8(p.cosmetic);this.f64(p.width);this.brush(p.brush);this.f64(p.miterLimit);this.u32(dash.length);for(const n of dash)this.f64(n);this.f64(p.dashOffset);return this;}
  result(){return new Uint8Array(this.bytes);}
}
export const makePen=(brush,width)=>({flags:0x51,cosmetic:0,width,brush,miterLimit:2,dash:[],dashOffset:0,defaultWidth:0});
