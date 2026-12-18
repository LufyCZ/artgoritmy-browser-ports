import {asComplex, complex, componentType, isComplexType} from './numpy-complex.js';
import {castNumber, compactInteger, dtypeName, roundHalf} from './numpy-types.js';
import {stridesOf} from './array-layout.js';

const codes={b1:'bool', '?':'bool', i1:'int8', u1:'uint8', i2:'int16', u2:'uint16',
    i4:'int32', u4:'uint32', i8:'int64', u8:'uint64', f2:'float16', f4:'float32',
    f8:'float64', c8:'complex64', c16:'complex128'};
const access={int8:'Int8',uint8:'Uint8',int16:'Int16',uint16:'Uint16',int32:'Int32',uint32:'Uint32',
    int64:'BigInt64',uint64:'BigUint64',float32:'Float32',float64:'Float64'};
export const itemBytes=dtype=>dtype==='bool'?1:Number(dtype.match(/\d+$/)[0])/8;
export const defaultByteOrder=(dtype,little=true)=>itemBytes(dtype)===1?'|':little?'=':'>';
export function byteDtype(name){
    const order=name[0], prefixed='<>=|'.includes(order), code=prefixed?name.slice(1):name;
    const dtype=dtypeName(Object.hasOwn(codes,code)?codes[code]:code);
    return {dtype,little:itemBytes(dtype)===1||order!=='>'};
}

export function newByteOrder(type,order) {
    const recognized={'<':'<','>':'>','=':'=','|':'|',l:'<',b:'>',n:'=',i:'|',s:'swap'};
    if(!Object.hasOwn(recognized,order[0]?.toLowerCase()))throw new Error('byteorder not recognized');
    let byteOrder=recognized[order[0].toLowerCase()];
    if(byteOrder==='|'||type.byteOrder==='|')return type;
    if(byteOrder==='swap')byteOrder=type.little?'>':'<';
    return {...type,byteOrder,little:byteOrder!=='>'};
}

function fromHalf(bits){
    const sign=bits&0x8000?-1:1, exp=bits>>10&31, mant=bits&1023;
    if(exp===31)return mant?NaN:sign*Infinity;
    return exp?sign*(1024+mant)*2**(exp-25):sign*mant*2**-24;
}
function toHalf(number){
    const value=roundHalf(number), sign=value<0||Object.is(value,-0)?0x8000:0, abs=Math.abs(value);
    if(Number.isNaN(value))return 0x7e00;
    if(!Number.isFinite(value))return sign|0x7c00;
    if(abs<2**-14)return sign|abs*2**24;
    const exp=Math.floor(Math.log2(abs));
    return sign|((exp+15)<<10)|(abs*2**(10-exp)-1024);
}

function decode(view,offset,dtype,little){
    if(dtype==='bool')return Number(view.getUint8(offset)!==0);
    if(dtype==='float16')return fromHalf(view.getUint16(offset,little));
    if(isComplexType(dtype)){
        const part=componentType(dtype);
        return complex(decode(view,offset,part,little),decode(view,offset+itemBytes(part),part,little));
    }
    const value=view['get'+access[dtype]](offset,little);
    return typeof value==='bigint'?compactInteger(value):value;
}
function encode(view,offset,dtype,little,value){
    if(dtype==='bool'){view.setUint8(offset,value);return;}
    if(dtype==='float16'){view.setUint16(offset,toHalf(value),little);return;}
    if(isComplexType(dtype)){
        const part=componentType(dtype), {real,imag}=asComplex(value);
        encode(view,offset,part,little,real);
        encode(view,offset+itemBytes(part),part,little,imag);
    }else view['set'+access[dtype]](offset,dtype.endsWith('int64')?BigInt(value):value,little);
}
export function encodeSample(value,dtype,little=true){
    const out=new Uint8Array(itemBytes(dtype));
    encode(new DataView(out.buffer),0,dtype,little,castNumber(value,dtype));
    return out;
}
export function decodeSample(raw,dtype,little=true){
    return decode(new DataView(raw.buffer,raw.byteOffset,raw.byteLength),0,dtype,little);
}
export const readSample=(array,index)=>array.readBytes
    ?array.readBytes(index):encodeSample(array.at(index),array.dtype,array.little);
const writeSample=(array,index,raw)=>array.writeBytes
    ?array.writeBytes(index,raw):array.put(index,decodeSample(raw,array.dtype,array.little));

function typedByteView(array,shape,strides,dtype,little,readBytes,writeBytes){
    const raw={shape,strides,little,base:array.base??array,
        offset:(array.offset??0)*itemBytes(array.dtype)/itemBytes(dtype),
        readOnly:array.readOnly,readBytes,hasRawBytes:()=>true,
        at:index=>decodeSample(readBytes(index),dtype,little)};
    if(array.put){
        raw.writeBytes=writeBytes;
        raw.put=(index,value)=>writeBytes(index,encodeSample(value,dtype,little));
    }
    return raw;
}

export function fieldView(array,dtype,little,offset,byteOrder){
    const source=itemBytes(array.dtype), size=itemBytes(dtype);
    if(offset<0)throw new Error('offset is negative');
    if(size>source)throw new Error('new type is larger than original type');
    if(size+offset>source)throw new Error('new type plus offset is larger than original type');
    const strides=stridesOf(array).map(stride=>stride*source/size);
    const view=typedByteView(array,array.shape,strides,dtype,little,
        index=>readSample(array,index).subarray(offset,offset+size),
        (index,input)=>{
            const sample=readSample(array,index);
            sample.set(input,offset);
            writeSample(array,index,sample);
        });
    view.byteOrder=byteOrder;
    view.offset+=offset/size;
    return view;
}

export function viewBytes(array,dtype,little,byteOrder){
    const source=itemBytes(array.dtype), size=itemBytes(dtype), shape=array.shape.slice(), strides=stridesOf(array).slice();
    const last=shape.length-1;
    if(source!==size){
        if(last<0)throw new Error('Changing the dtype of a 0d array is only supported if the itemsize is unchanged');
        if(strides[last]!==1&&shape[last]>1&&!shape.includes(0))
            throw new Error('To change to a dtype of a different size, the last axis must be contiguous');
        if(shape[last]*source%size)
            throw new Error('The new item size must divide the total byte size of the last axis');
        shape[last]=shape[last]*source/size;
        for(let i=0;i<last;i++)strides[i]=strides[i]*source/size;
        strides[last]=1;
    }
    const visit=(index,transfer)=>{
        // Each target element may span several samples of the old dtype.
        const old=index.slice(), start=index[last]*size;
        for(let done=0;done<size;){
            const position=start+done, lane=position%source;
            old[last]=Math.floor(position/source);
            const bytes=Math.min(source-lane,size-done);
            transfer(old,lane,bytes,done);
            done+=bytes;
        }
    };
    const readBytes=source===size?index=>readSample(array,index):index=>{
        const out=new Uint8Array(size);
        visit(index,(old,lane,bytes,done)=>out.set(readSample(array,old).subarray(lane,lane+bytes),done));
        return out;
    };
    const writeBytes=source===size?(index,bytes)=>writeSample(array,index,bytes):(index,input)=>{
        visit(index,(old,lane,bytes,done)=>{
            const sample=readSample(array,old);
            sample.set(input.subarray(done,done+bytes),lane);
            writeSample(array,old,sample);
        });
    };
    return {...typedByteView(array,shape,strides,dtype,little,readBytes,writeBytes),byteOrder};
}

export function swappedSample(array,index){
    const raw=readSample(array,index);
    // Complex swaps each float component, not the order of the components.
    const lane=itemBytes(componentType(array.dtype));
    for(let i=0;i<raw.length;i+=lane)raw.subarray(i,i+lane).reverse();
    return raw;
}
