// Java Object Serialization, restricted to the data classes written by Project.save().
import {Tile} from '../model/Tile.js';
import {TilesModel} from '../model/TilesModel.js';
import {colorClass,swingColorClass,colorReference,newColor} from '../model/ColorReference.js';
const iccSpaceClass = 'java.awt.color.ICC_ColorSpace';
const iccProfileClass = 'java.awt.color.ICC_Profile';
const schema = {
  'model.TilesModel': {uid:-8848710875070060110n,fields:[['I','canvasHeight'],['I','canvasWidth'],['I','cols'],['I','rows'],['L','bgColor','Ljava/awt/Color;'],['[','tiles','[[Lmodel/Tile;']]},
  'model.Tile': {uid:-5798343985246813331n,fields:[...['canvasHeight','canvasWidth','canvasX','canvasY','contour','heightPercent','insideBlock','roundCorners','widthPercent'].map(k=>['F',k]),['L','align','Lmodel/TileAlign;'],['L','color','Ljava/awt/Color;'],['L','fill','Lmodel/TileFillStyle;']]},
  [colorClass]: {uid:118526816881161077n,fields:[['F','falpha'],['I','value'],['L','cs','Ljava/awt/color/ColorSpace;'],['[','frgbvalue','[F'],['[','fvalue','[F']]},
  [swingColorClass]: {uid:7733799450495870610n,fields:[],parent:colorClass},
  'model.TileAlign': {uid:0n,flags:18,fields:[],parent:'java.lang.Enum'},
  'model.TileFillStyle': {uid:0n,flags:18,fields:[],parent:'java.lang.Enum'},
  'java.lang.Enum': {uid:0n,flags:18,fields:[]},
  '[Lmodel.Tile;': {uid:-870959617689978442n,fields:[]},
  '[[Lmodel.Tile;': {uid:7994019121054317090n,fields:[]},
  '[F': {uid:836686056779680834n,fields:[]},
  '[B': {uid:-5984413125824719648n,fields:[]},
  'java.awt.color.ColorSpace': {uid:-409452704308689724n,fields:[['I','numComponents'],['I','type']]},
  [iccSpaceClass]: {uid:3455889114070431483n,parent:'java.awt.color.ColorSpace',fields:[
    ['Z','needScaleInit'], ...['diffMinMax','invDiffMinMax','maxVal','minVal'].map(key=>['[',key,'[F']),
    ['L','thisProfile','Ljava/awt/color/ICC_Profile;'],
  ]},
  [iccProfileClass]: {uid:-3938515861990936766n,flags:3,fields:[['I','iccProfileSerializedDataVersion']]},
  'java.awt.color.ICC_ProfileRGB': {uid:8505067385152579334n,parent:iccProfileClass,fields:[]},
  'java.awt.color.ICC_ProfileGray': {uid:-1124721290732002649n,parent:iccProfileClass,fields:[]},
};
const fields = name => {
  const {parent,fields:own} = schema[name];
  return parent ? [...fields(parent),...own] : own;
};
const isICCProfile = name => name===iccProfileClass||schema[name]?.parent===iccProfileClass;
function mutf8(s){const out=[];for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>0&&c<128)out.push(c);else if(c<2048)out.push(0xc0|(c>>6),0x80|(c&63));else out.push(0xe0|(c>>12),0x80|((c>>6)&63),0x80|(c&63));}return out;}
export function serialize(model){
  const bytes=[],refs=new Map(),descs=new Map(),strings=new Map(),enums=new Map();let handle=0x7e0000;
  const u8=v=>bytes.push(v&255),u16=v=>{u8(v>>8);u8(v);},i32=v=>{u16(v>>>16);u16(v);},long=v=>{v=BigInt.asUintN(64,v);i32(Number(v>>32n));i32(Number(v&0xffffffffn));};
  const utf=s=>{const b=mutf8(s);if(b.length>65535)throw new Error('java.io.UTFDataFormatException');u16(b.length);bytes.push(...b);};
  const reference=h=>{u8(0x71);i32(h);};
  const floatBits=new DataView(new ArrayBuffer(4));
  const float=v=>{floatBits.setFloat32(0,v);i32(Number.isNaN(v)?0x7fc00000:floatBits.getInt32(0));};
  function string(s){if(strings.has(s)){reference(strings.get(s));return;}u8(0x74);utf(s);strings.set(s,handle++);}
  function desc(name){if(descs.has(name)){reference(descs.get(name));return;}const d=schema[name];if(!d)throw new Error('java.io.NotSerializableException: '+name);u8(0x72);utf(name);long(d.uid);descs.set(name,handle++);u8(d.flags??2);u16(d.fields.length);for(const [type,key,signature]of d.fields){u8(type.charCodeAt());utf(key);if(signature)string(signature);}u8(0x78);if(d.parent)desc(d.parent);else u8(0x70);}
  function enumeration(name,value){const key=name+':'+value;if(!enums.has(key))enums.set(key,{className:name,value});return enums.get(key);}
  function object(o,name){
    if(o===null||o===undefined){u8(0x70);return;}if(refs.has(o)){reference(refs.get(o));return;}
    if(name?.startsWith('[')){
      u8(0x75);desc(name);refs.set(o,handle++);i32(o.length);
      if(name==='[F')for(const v of o)float(v);
      else if(name==='[B')for(const v of o)u8(v);
      else for(const v of o)object(v,name==='[[Lmodel.Tile;'?'[Lmodel.Tile;':'model.Tile');
      return;
    }
    name=o.className??name;
    if(schema[name]?.flags===18){u8(0x7e);desc(name);refs.set(o,handle++);string(o.value);return;}
    u8(0x73);desc(name);refs.set(o,handle++);
    for(const [type,key,signature]of fields(name)){let v=o[key];if(type==='I')i32(v);else if(type==='F')float(v);else if(type==='Z')u8(+v);else {
      let cls=type==='['?signature.replaceAll('/','.'):undefined;
      if(key==='bgColor'||key==='color'){v=colorReference(o,key);cls=colorClass;}
      else if(key==='align'){v=v===null?null:enumeration('model.TileAlign',v);cls='model.TileAlign';}
      else if(key==='fill'){v=v===null?null:enumeration('model.TileFillStyle',v);cls='model.TileFillStyle';}
      object(v,cls);
    }}
    if(isICCProfile(name)){
      if(o.profileName===null)u8(0x70);else string(o.profileName);
      object(o.profileData,'[B');
      u8(0x78);
    }
  }
  u16(0xaced);u16(5);object(model,'model.TilesModel');return new Uint8Array(bytes);
}
export function deserialize(input){
  const b=input instanceof Uint8Array?input:new Uint8Array(input),view=new DataView(b.buffer,b.byteOffset,b.byteLength),handles=[];let pos=0;
  const need=n=>{if(n<0||pos+n>b.length)throw new Error('java.io.EOFException');};
  const u8=()=>{need(1);return b[pos++];},u16=()=>{need(2);const v=view.getUint16(pos);pos+=2;return v;},i32=()=>{need(4);const v=view.getInt32(pos);pos+=4;return v;},long=()=>{need(8);const v=view.getBigInt64(pos);pos+=8;return v;};
  function utf(n=u16()){need(n);const end=pos+n,out=[];while(pos<end){const c=u8();if(c<128)out.push(c);else if((c&0xe0)===0xc0)out.push(((c&31)<<6)|(u8()&63));else if((c&0xf0)===0xe0)out.push(((c&15)<<12)|((u8()&63)<<6)|(u8()&63));else throw new Error('java.io.UTFDataFormatException');}return out.map(c=>String.fromCharCode(c)).join('');}
  function annotations(){while(b[pos]!==0x78){const t=b[pos];if(t===0x77){pos++;const len=u8();need(len);pos+=len;}else if(t===0x7a){pos++;const len=i32();need(len);pos+=len;}else read();}pos++;}
  function readField(type){
    switch(type){
      case 'I':return i32();
      case 'F':{need(4);const value=view.getFloat32(pos);pos+=4;return value;}
      case 'J':return long();
      case 'D':{need(8);const value=view.getFloat64(pos);pos+=8;return value;}
      case 'Z':return !!u8();
      case 'B':return (u8()<<24)>>24;
      case 'S':return (u16()<<16)>>16;
      case 'C':return u16();
      case 'L':case '[':return read();
      default:throw new Error('java.io.StreamCorruptedException');
    }
  }
  // ObjectInputStream does not validate array serialVersionUIDs. CheerpJ writes 0 for them.
  function read(){switch(u8()){
    case 0x70:return null;
    case 0x71:{const h=i32()-0x7e0000;if(h<0||h>=handles.length)throw new Error('java.io.StreamCorruptedException: invalid handle');return handles[h];}
    case 0x74:{const s=utf();handles.push(s);return s;}
    case 0x7c:{const n=long();if(n>BigInt(b.length))throw new Error('java.io.EOFException');const s=utf(Number(n));handles.push(s);return s;}
    case 0x72:{const name=utf(),uid=long(),d={name,uid};handles.push(d);d.flags=u8();d.fields=[];const count=u16();for(let i=0;i<count;i++){const type=String.fromCharCode(u8()),key=utf(),sig=(type==='L'||type==='[')?read():null;d.fields.push({type,key,sig});}annotations();d.parent=read();if(schema[name]&&!name.startsWith('[')&&schema[name].uid!==uid)throw new Error('java.io.InvalidClassException: '+name);return d;}
    case 0x73:{
      const d=read(),o={className:d.name};
      handles.push(o);
      const hierarchy=[];
      for(let c=d;c;c=c.parent)hierarchy.unshift(c);
      for(const c of hierarchy){
        if(c.flags&4)throw new Error('java.io.InvalidClassException');
        for(const {type,key}of c.fields)o[key]=readField(type);
        if(!(c.flags&1))continue;
        if(c.name!==iccProfileClass){annotations();continue;}
        o.profileName=read();
        o.profileData=read();
        if(u8()!==0x78||(o.profileName!==null&&typeof o.profileName!=='string')||
           (o.profileData!==null&&!(o.profileData instanceof Uint8Array)))
          throw new Error('java.io.StreamCorruptedException: ICC profile');
      }
      return o;
    }
    case 0x75:{const d=read(),n=i32();if(n<0||n>b.length)throw new Error('java.io.StreamCorruptedException: invalid array length');
      if(d.name==='[B'){
        need(n);
        const data=new Uint8Array(b.subarray(pos,pos+n));
        pos+=n;
        handles.push(data);
        return data;
      }
      const a=[];handles.push(a);for(let i=0;i<n;i++){if(d.name==='[F'){need(4);a.push(view.getFloat32(pos));pos+=4;}else if(d.name==='[I')a.push(i32());else a.push(read());}return a;}
    case 0x7e:{const d=read(),o={className:d.name};handles.push(o);o.value=read();return o;}
    case 0x79:handles.length=0;return read();
    default:throw new Error('java.io.StreamCorruptedException');
  }}
  if(u16()!==0xaced||u16()!==5)throw new Error('java.io.StreamCorruptedException: invalid stream header');const data=read();
  if(data===null)return null;
  if(data.className!=='model.TilesModel')throw new Error('java.lang.ClassCastException: '+data.className+' cannot be cast to model.TilesModel');
  const model=Object.setPrototypeOf(data,TilesModel.prototype);delete model.className;
  const fallbackColors=new Map();
  const color=c=>{
    if(c===null)return null;
    if(c.className!==colorClass&&c.className!==swingColorClass)throw new Error('java.io.InvalidObjectException: Color');
    if(c.cs===null||(c.cs?.className===iccSpaceClass&&isICCProfile(c.cs.thisProfile?.className)))return c;
    // An imported custom ColorSpace can be rendered from its packed RGB,
    // but its Java implementation is outside this stream schema.
    if(!fallbackColors.has(c))fallbackColors.set(c,newColor(c.value,c.className));
    return fallbackColors.get(c);
  };
  model.setBgColor(color(model.bgColor));
  for(const row of model.tiles??[])for(const tile of row??[]){
    if(tile===null||tile instanceof Tile)continue;
    if(tile.className!=='model.Tile')throw new Error('java.io.InvalidObjectException: Tile');
    Object.setPrototypeOf(tile,Tile.prototype);delete tile.className;
    tile.setColor(color(tile.color));tile.align=tile.align?.value??null;tile.fill=tile.fill?.value??null;
  }
  return model;
}
