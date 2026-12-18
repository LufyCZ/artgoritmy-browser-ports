import {contiguousStrides, mappedView} from './array-layout.js';
import {copyRawArray, ownedArray, shapeSize, sliceRange} from './expression-grid.js';
import {isIntegerType} from './numpy-types.js';

function linearIndices(shape) {
    const strides=contiguousStrides(shape);
    return index=>shape.map((length,axis)=>Math.floor(index/strides[axis])%length);
}

export function flatIterator(base) {
    const locate=linearIndices(base.shape),size=shapeSize(base.shape);
    const view={...mappedView(base,[size],[1],([i])=>locate(i)),dtype:base.dtype};
    return {kind:'flatiter',base,view,size,index:0,locate};
}

export function flatCoordinates(iterator) {
    if(!iterator.size)return iterator.base.shape.map(()=>0);
    if(iterator.index===iterator.size)return iterator.base.shape.map((n,axis)=>axis===0?n:0);
    return iterator.locate(iterator.index);
}

function itemPosition(index,size) {
    index=Math.trunc(Number(index));
    if(index<0)index+=size;
    if(!Number.isSafeInteger(index)||index<0||index>=size)throw new Error('flat index out of bounds');
    return index;
}

function selection(iterator,key,writing=false) {
    if(key.kind==='boolean'){
        const {index,size}=iterator;
        if(key.value&&index>=size)throw new Error('flat index out of bounds');
        return {shape:key.value?[]:[0],at:()=>index,preserve:true};
    }
    if(key.kind==='integer'){
        iterator.index=0;
        const index=itemPosition(key.value,iterator.size);
        return {shape:[],at:()=>index};
    }
    if(key.kind==='slice-key'){
        iterator.index=0;
        const {start,length,step}=sliceRange(iterator.size,key.start,key.stop,key.step);
        return {shape:[length],at:([i])=>start+i*step};
    }
    if(key.dtype==='bool'){
        if(!key.shape.length)return selection(iterator,{kind:'boolean',value:key.at([])});
        if(key.shape.length!==1||key.shape[0]!==iterator.size)throw new Error('boolean index did not match flat iterator');
        iterator.index=0;
        if(writing)return {shape:[iterator.size],at:([i])=>key.at([i])?i:undefined};
        const positions=[];
        for(let i=0;i<iterator.size;i++)if(key.at([i]))positions.push(i);
        return {shape:[positions.length],at:([i])=>positions[i]};
    }
    if(!isIntegerType(key.dtype))throw new Error('flat indices must be integers or booleans');
    iterator.index=0;
    if(writing&&(key.dtype!=='int64'||key.little===false))key=ownedArray(key.shape,'int64',key.at);
    return {shape:key.shape,at:index=>{
        const element=key.at(index);
        const signed=key.dtype==='uint64'?BigInt.asIntN(64,BigInt(element)):element;
        return itemPosition(signed,iterator.size);
    },move:key.shape.length>0};
}

export function copyFlat(iterator,key) {
    const {view}=iterator;
    if(!key)return view.hasRawBytes?.()?copyRawArray(view,[1]):
        {...ownedArray(view.shape,view.dtype,view.at),byteOrder:view.byteOrder};
    const {shape,at}=selection(iterator,key);
    const selected={...mappedView(view,shape,contiguousStrides(shape),index=>[at(index)]),dtype:view.dtype};
    return selected.hasRawBytes?.()?copyRawArray(selected):
        {...ownedArray(shape,view.dtype,selected.at),byteOrder:view.byteOrder};
}

export function writeFlat(iterator,key,readValue) {
    const {view}=iterator;
    if(!view.put||iterator.base.readOnly)throw new Error('flat iterator is read-only');
    const {shape,at,move,preserve}=selection(iterator,key,true);
    if(preserve&&shape.length)return;
    const value=readValue(!shape.length);
    if(!shape.length&&value.shape.length)throw new Error('setting one element requires a scalar');
    const length=shapeSize(value.shape);
    if(!length)return;

    // Same-dtype input is consumed in C order while the original array is
    // being written. Casting first creates an independent input buffer.
    const little=view.little??true;
    const sameDtype=value.dtype===view.dtype, swap=(value.little??true)!==little;
    let source=value;
    if(!sameDtype)source=ownedArray(value.shape,view.dtype,value.at,undefined,little);
    else if(swap)source=value.readBytes
        ? copyRawArray(value,contiguousStrides(value.shape),true,little)
        : ownedArray(value.shape,view.dtype,value.at,undefined,little);
    const raw=source.readBytes&&view.writeBytes;
    const destIndex=linearIndices(shape),srcIndex=linearIndices(source.shape);
    const size=shapeSize(shape);
    let written=0;
    for(let i=0;i<size;i++){
        const position=at(destIndex(i));
        if(position===undefined)continue;
        const item=srcIndex(written++%length);
        if(move)iterator.index=position;
        if(raw)view.writeBytes([position],source.readBytes(item));
        else view.put([position],source.at(item));
    }
}
