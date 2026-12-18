import {castNumber, compactInteger, integerArithmetic, isIntegerType, promoteTypes} from './numpy-types.js';
import {compareComplexOrder, complex, complexNaN, complexOperation, componentType, isComplexType, nonzero} from './numpy-complex.js';
import {computedStrides, contiguousStrides, copyStrides, flattenInOrder, isContiguous, mappedView, resolveOrder, stridesOf, viewReshapeStrides} from './array-layout.js';
import {decodeSample, encodeSample, itemBytes, readSample, swappedSample} from './numpy-bytes.js';
import {partitionOrder} from './numpy-partition.js';
import {x86ArgPartition,x86Partition} from './numpy-x86-partition.js';
import {windowsNthElement} from './numpy-windows-sort.js';

export const shapeSize = shape => shape.reduce((size, length) => size * length, 1);
export const shapeText = shape => '(' + shape.join(',') + (shape.length === 1 ? ',' : '') + ')';

export function broadcastShape(shapes) {
    const rank = Math.max(0, ...shapes.map(shape => shape.length));
    const result = Array(rank).fill(1);
    for (const shape of shapes) {
        const offset = rank - shape.length;
        shape.forEach((length, i) => {
            const axis = i + offset;
            if (result[axis] === 1) result[axis] = length;
            else if (length !== 1 && length !== result[axis]) {
                throw new Error('operands could not be broadcast together with shapes ' + shapes.map(shapeText).join(' '));
            }
        });
    }
    return result;
}

export const projectIndex = (index, shape) =>
    shape.map((length, i) => length === 1 ? 0 : index[index.length - shape.length + i]);

export const flatIndex = (index, shape) => index.reduce((flat, i, axis) => flat * shape[axis] + i, 0);

function visitIndices(shape, visit) {
    const index = Array(shape.length).fill(0), length = shapeSize(shape);
    for (let flat = 0; flat < length; flat++) {
        visit(index, flat);
        for (let axis = shape.length - 1; axis >= 0; axis--) {
            if (++index[axis] < shape[axis]) break;
            index[axis] = 0;
        }
    }
}

function normalizeIndex(i, length) {
    if (!Number.isSafeInteger(i) || i < -length || i >= length) throw new Error('index out of bounds');
    return i < 0 ? i + length : i;
}

export function sliceRange(length, start, stop, step = 1) {
    if (!step) throw new Error('slice step cannot be zero');
    const clip = n => {
        if (n < 0) n += length;
        return step > 0 ? Math.max(0, Math.min(n, length)) : Math.max(-1, Math.min(n, length - 1));
    };
    start = start === undefined ? step > 0 ? 0 : length - 1 : clip(start);
    stop = stop === undefined ? step > 0 ? length : -1 : clip(stop);
    return {start, step, length: Math.max(0, Math.ceil((stop - start) / step))};
}

export function arrayView(array, keys, write = false) {
    if (keys.some(key => Array.isArray(key?.shape))) return advancedView(array, keys, write);
    const consumed = keys.filter(key => key !== 'newaxis' && key !== 'ellipsis').length;
    const ellipses = keys.filter(key => key === 'ellipsis').length;
    if (consumed > array.shape.length || ellipses > 1) throw new Error('too many indices for array');
    const full = () => Array.from({length: array.shape.length - consumed}, () => ({}));
    const indices = ellipses ? keys.flatMap(key => key === 'ellipsis' ? full() : [key]) : [...keys, ...full()];
    const shape = [], mappings = [], strides = [], inputStrides = stridesOf(array);
    let sourceAxis = 0;
    for (const key of indices) {
        if (key === 'newaxis') { shape.push(1); strides.push(0); continue; }
        const length = array.shape[sourceAxis++];
        if (typeof key === 'number') {
            const index = normalizeIndex(key, length);
            mappings.push(() => index);
        } else {
            const axis = shape.length, range = sliceRange(length, key.start, key.stop, key.step);
            shape.push(range.length);
            strides.push(inputStrides[sourceAxis-1]*(range.length?range.step:1));
            mappings.push(index => range.start + index[axis] * range.step);
        }
    }
    return mappedView(array,shape,strides,index=>mappings.map(read=>read(index)));
}

function advancedView(array, keys, write) {
    const isAdvanced = key => Array.isArray(key?.shape);
    const rank = array.shape.length;
    const consumed = keys.reduce((n, key) => n + (key === 'newaxis' || key === 'ellipsis' ? 0 :
        isAdvanced(key) && key.dtype === 'bool' ? key.shape.length : 1), 0);
    const ellipses = keys.filter(key => key === 'ellipsis').length;
    if (consumed > rank || ellipses > 1) throw new Error('too many indices for array');
    const implicit = Array.from({length: rank-consumed}, () => ({}));
    // An ellipsis separates groups even if it stands for no dimensions.
    const indices = ellipses ? keys.flatMap(key => key === 'ellipsis' ? [key, ...implicit] : [key]) : [...keys, ...implicit];
    const joins = [], basic = [], advanced = [], rules = [];
    let axis = 0;
    for (const [position,key] of indices.entries()) {
        if (key === 'ellipsis') continue;
        if (key === 'newaxis') { basic.push({position,length:1}); continue; }
        if (isAdvanced(key)) {
            joins.push(position);
            if (key.dtype === 'bool') {
                if (!key.shape.length) {
                    advanced.push({shape:[key.at([]) ? 1 : 0]});
                    continue;
                }
                if (key.shape.some((length,i)=>length!==0&&length!==array.shape[axis+i]))
                    throw new Error('boolean index did not match indexed array');
                const coordinates = key.shape.map(()=>[]);
                visitIndices(key.shape, index => {
                    if (key.at(index)) index.forEach((value,i)=>coordinates[i].push(value));
                });
                for (const values of coordinates) advanced.push({axis:axis++,shape:[values.length],values});
            } else {
                if (!isIntegerType(key.dtype)) throw new Error('arrays used as indices must be integers or booleans');
                advanced.push({axis:axis++,shape:key.shape,indices:key});
            }
        } else if (typeof key === 'number') {
            joins.push(position);
            rules.push({axis,value:normalizeIndex(key,array.shape[axis])});
            axis++;
        } else {
            const range = sliceRange(array.shape[axis],key.start,key.stop,key.step);
            basic.push({position,axis:axis++,...range});
        }
    }
    const first = joins[0], contiguous = joins.at(-1)-first+1 === joins.length;
    const insertion = contiguous ? basic.filter(item=>item.position<first).length : 0;
    const merged = broadcastShape(advanced.map(item=>item.shape));
    // An empty broadcast of the index arrays has no index values to
    // validate. A zero-length basic slice is a different case.
    if(shapeSize(merged))for(const item of advanced){
        if(!item.indices)continue;
        const length=array.shape[item.axis], values=new Int32Array(shapeSize(item.shape));
        visitIndices(item.shape,(index,flat)=>{
            const value=item.indices.at(index);
            // Index arrays are cast to NumPy's signed 64-bit intp.
            const signed=typeof value==='bigint'?Number(BigInt.asIntN(64,value)):value;
            values[flat]=normalizeIndex(signed,length);
        });
        item.values=values;
    }
    const shape = basic.map(item=>item.length);
    shape.splice(insertion,0,...merged);
    const locate = index => {
        const source = new Array(rank);
        const lookup = index.slice(insertion,insertion+merged.length);
        for (const {axis,shape,values} of advanced) {
            if (axis!==undefined) source[axis]=values[flatIndex(projectIndex(lookup,shape),shape)];
        }
        for (const {axis,value} of rules) source[axis]=value;
        for (const [i,{axis,start,step}] of basic.entries()) {
            if (axis!==undefined) source[axis]=start+index[i+(i>=insertion?merged.length:0)]*step;
        }
        return source;
    };
    // NumPy allocates the gathered axes first, then moves that block back
    // into the position of a consecutive group of advanced indices.
    const basicShape=basic.map(item=>item.length);
    const inputStrides=stridesOf(array);
    const strides=copyStrides({shape:basicShape,
        strides:basic.map(({axis,step})=>axis===undefined?0:inputStrides[axis]*step)},'K');
    const blockSize=shapeSize(basicShape);
    strides.splice(insertion,0,...contiguousStrides(merged).map(stride=>stride*blockSize));
    if(write){
        const view=mappedView(array,shape,strides,locate);
        const operands=advanced.map(({shape,indices})=>indices??{shape});
        // With a nontrivial basic subspace, MapIter walks the advanced
        // axes in C order. A lone one-dimensional index is never reversed.
        if(blockSize===1&&(merged.length>1||operands.length>1))
            view.assignmentVisit=(source,visit)=>visitAdvancedAssignment(array,shape,insertion,merged,operands,source,visit);
        return view;
    }
    const result=array.hasRawBytes?.()
        ? copyRawArray({...mappedView(array,shape,strides,locate),dtype:array.dtype},strides)
        : {shape,strides,byteOrder:array.byteOrder,at:index=>array.at(locate(index))};
    return insertion>0&&merged.length ? {...result,base:result} : result;
}

function mayShareStorage(array, operand) {
    if ((array.base??array)!==(operand.base??operand)||array.shape.includes(0)||operand.shape.includes(0)) return false;
    const bounds=value=>{
        const width=itemBytes(value.dtype), start=(value.offset??0)*width;
        return stridesOf(value).reduce(([low,high],stride,axis)=>{
            const extent=stride*(value.shape[axis]-1)*width;
            return [low+Math.min(0,extent),high+Math.max(0,extent)];
        },[start,start+width]);
    };
    const [low,high]=bounds(array), [start,end]=bounds(operand);
    return start<high&&low<end;
}

function visitAdvancedAssignment(array, shape, insertion, merged, operands, source, visit) {
    const indexStrides=operands.map(operand=>{
        const strides=mayShareStorage(array,operand)?copyStrides(operand,'C'):stridesOf(operand);
        return merged.map((_,axis)=>{
            const indexAxis=axis+operand.shape.length-merged.length;
            return operand.shape[indexAxis]>1?strides[indexAxis]:0;
        });
    });
    const valueStrides=mayShareStorage(array,source)
        ? copyStrides(source,isContiguous(source,'F')?'F':'C') : stridesOf(source);
    indexStrides.push(merged.map((_,axis)=>{
        const valueAxis=insertion+axis+source.shape.length-shape.length;
        return source.shape[valueAxis]>1?valueStrides[valueAxis]:0;
    }));
    const order=computedStrides(merged,indexStrides.map(strides=>({shape:merged,strides})));
    const axes=merged.map((_,axis)=>axis).sort((a,b)=>order[b]-order[a]);
    const reverse=merged.map((_,axis)=>indexStrides.some(strides=>strides[axis]<0)&&
        indexStrides.every(strides=>strides[axis]<=0));
    const target=shape.map(()=>0);
    visitIndices(axes.map(axis=>merged[axis]),index=>{
        axes.forEach((axis,i)=>{target[insertion+axis]=reverse[axis]?merged[axis]-1-index[i]:index[i];});
        visit(target);
    });
}

export function tupleIndex(tuple, key) {
    return tuple[normalizeIndex(key, tuple.length)];
}

export function sliceSequence(values, {start, stop, step}) {
    const range=sliceRange(values.length,start,stop,step);
    return Array.from({length:range.length},(_,i)=>values[range.start+i*range.step]);
}

export function transpose(array, order) {
    if (!order.length) order = array.shape.map((_, i) => array.shape.length - 1 - i);
    order = order.map(axis => normalizeIndex(axis, array.shape.length));
    if (order.length !== array.shape.length || new Set(order).size !== order.length) throw new Error('axes do not match array');
    const strides=stridesOf(array);
    return mappedView(array,order.map(axis=>array.shape[axis]),order.map(axis=>strides[axis]),
        index=>array.shape.map((_,i)=>index[order.indexOf(i)]));
}

export function swapAxes(array, first, second) {
    const rank = array.shape.length, axes = array.shape.map((_,i)=>i);
    first = normalizeIndex(first,rank); second = normalizeIndex(second,rank);
    [axes[first],axes[second]] = [axes[second],axes[first]];
    return transpose(array,axes);
}

export function squeeze(array, requested) {
    const axes = requested===undefined ? array.shape.flatMap((n,i)=>n===1?[i]:[]) :
        requested.map(axis=>normalizeIndex(axis,array.shape.length));
    const removed = new Set(axes);
    if (removed.size!==axes.length || axes.some(axis=>array.shape[axis]!==1))
        throw new Error('cannot squeeze requested axis');
    const shape = array.shape.filter((_,i)=>!removed.has(i));
    return mappedView(array,shape,stridesOf(array).filter((_,i)=>!removed.has(i)),index=>{
        let next=0;
        return array.shape.map((_,i)=>removed.has(i)?0:index[next++]);
    });
}

export function diagonal(array, offset, first, second) {
    const rank = array.shape.length;
    if (rank < 2) throw new Error('diag requires an array of at least two dimensions');
    first = normalizeIndex(first, rank);
    second = normalizeIndex(second, rank);
    if (first === second) throw new Error('axis1 and axis2 cannot be the same');
    const a = Math.max(0, -offset), b = Math.max(0, offset);
    const shape = array.shape.filter((_, axis) => axis !== first && axis !== second);
    const inputStrides=stridesOf(array), strides=inputStrides.filter((_,axis)=>axis!==first&&axis!==second);
    shape.push(Math.max(0, Math.min(array.shape[first] - a, array.shape[second] - b)));
    strides.push(inputStrides[first]+inputStrides[second]);
    const view=mappedView(array,shape,strides,index=>{
        let next = 0;
        const step = index.at(-1);
        return array.shape.map((_, axis) => axis === first ? a + step : axis === second ? b + step : index[next++]);
    });
    view.readOnly=true;
    return view;
}

function axisInput(array, axis) {
    if (axis === undefined) return [flatten(array, 'C'), 0];
    return [array, normalizeIndex(axis, array.shape.length)];
}

export function repeat(array, counts, axis) {
    [array, axis] = axisInput(array, axis);
    const length = array.shape[axis], shape = [...array.shape];
    if (counts.shape.length > 1 || counts.shape.length === 1 && counts.shape[0] !== 1 && counts.shape[0] !== length)
        throw new Error('repeat counts could not be broadcast');
    const count = index => {
        const n = Number(counts.at(counts.shape.length ? [index] : []));
        if (!Number.isSafeInteger(n) || n < 0) throw new Error('invalid repeat count');
        return n;
    };
    let coordinate;
    if (!counts.shape.length || counts.shape[0] === 1) {
        const copies = count(0);
        shape[axis] = length * copies;
        coordinate = index => Math.floor(index / copies);
    } else {
        const ends = new Float64Array(length);
        let size = 0;
        for (let i = 0; i < length; i++) ends[i] = size += count(i);
        shape[axis] = size;
        coordinate = index => {
            let lo = 0, hi = ends.length;
            while (lo < hi) {
                const mid = Math.floor((lo + hi) / 2);
                if (ends[mid] <= index) lo = mid + 1;
                else hi = mid;
            }
            return lo;
        };
    }
    if (!Number.isSafeInteger(shapeSize(shape))) throw new Error('repeated array is too large');
    return {shape, at: index => {
        const source = index.slice();
        source[axis] = coordinate(index[axis]);
        return array.at(source);
    }};
}

export function takeAxis(array, indices, axis, mode) {
    [array, axis] = axisInput(array, axis);
    const length = array.shape[axis];
    const values = new Float64Array(shapeSize(indices.shape));
    const extent = BigInt(length);
    visitIndices(indices.shape, (index, flat) => {
        const n = BigInt(indices.at(index));
        if (!length) throw new Error('cannot take from an empty axis');
        if (mode === 'clip') values[flat] = n < 0n ? 0 : n >= extent ? length - 1 : Number(n);
        else if (mode === 'wrap') values[flat] = Number((n % extent + extent) % extent);
        else values[flat] = normalizeIndex(Number(n), length);
    });
    const rank = indices.shape.length;
    const shape = [...array.shape.slice(0, axis), ...indices.shape, ...array.shape.slice(axis + 1)];
    return {shape, at: index => {
        const value = values[flatIndex(index.slice(axis, axis + rank), indices.shape)];
        return array.at([...index.slice(0, axis), value, ...index.slice(axis + rank)]);
    }};
}

export function chooseArray(indices,choices,mode,dtype) {
    if (!choices.length) throw new Error('choose requires at least one choice');
    const shape=broadcastShape([indices.shape,...choices.map(choice=>choice.shape)]);
    const count=BigInt(choices.length);
    const selected=new Int32Array(shapeSize(indices.shape));
    // Validate before writing to out, including when it aliases a choice.
    if (shapeSize(shape)) visitIndices(indices.shape,(index,flat)=>{
        const value=BigInt(indices.at(index));
        if (mode==='raise' && (value<0n || value>=count)) throw new Error('invalid entry in choice array');
        selected[flat]=mode==='wrap'?Number((value%count+count)%count):
            value<0n?0:value>=count?choices.length-1:Number(value);
    });
    return {shape,at:index=>{
        const choice=choices[selected[flatIndex(projectIndex(index,indices.shape),indices.shape)]];
        return castNumber(choice.at(projectIndex(index,choice.shape)),dtype);
    }};
}

// These ndarray methods execute in NumPy's C core even with an empty
// builtins dictionary. Python-dispatched reducers such as sum do not.
function scanAxis(array, axis) {
    if (!array.shape.length && (axis === 0 || axis === -1)) return [flatten(array, 'C'), 0];
    return axisInput(array, axis);
}

const storage = {
    bool:Uint8Array, int8:Int8Array, uint8:Uint8Array, int16:Int16Array, uint16:Uint16Array,
    int32:Int32Array, uint32:Uint32Array, int64:BigInt64Array, uint64:BigUint64Array,
    float16:Float32Array, float32:Float32Array, float64:Float64Array,
};
const nativeLittle = new Uint8Array(new Uint16Array([1]).buffer)[0]===1;

// Only expressions capable of writes require real storage. Snapshot each
// allocated result before a later operand can mutate one of its inputs.
export function ownedArray(shape,dtype,at,strides,little=true) {
    const count=shapeSize(shape), wide=dtype==='int64'||dtype==='uint64';
    const values=isComplexType(dtype)?new Array(count):new storage[dtype](count);
    const width=itemBytes(dtype);
    const buffer=values.buffer&&dtype!=='float16'&&little===nativeLittle?new Uint8Array(values.buffer):null;
    let raw, wroteBytes=false;
    const store=(flat,value)=>{
        const sample=castNumber(value,dtype);
        values[flat]=wide?BigInt(sample):sample;
    };
    visitIndices(shape,(index,flat)=>store(flat,at(index)));
    const read=flat=>{
        const bytes=raw?.get(flat);
        if(bytes)return decodeSample(bytes,dtype,little);
        const value=values[flat];
        return wide?compactInteger(value):dtype==='bool'?Number(Boolean(value)):value;
    };
    return {shape,strides,little,at:index=>read(flatIndex(index,shape)),put:(index,value)=>{
        const flat=flatIndex(index,shape);
        raw?.delete(flat);
        store(flat,value);
    },hasRawBytes:()=>wroteBytes||!little,
    readBytes:index=>{
        const flat=flatIndex(index,shape);
        if(buffer)return buffer.slice(flat*width,(flat+1)*width);
        return raw?.get(flat)?.slice()??encodeSample(read(flat),dtype,little);
    },writeBytes:(index,bytes)=>{
        const flat=flatIndex(index,shape);
        wroteBytes=true;
        if(buffer)buffer.set(bytes,flat*width);
        else (raw??=new Map()).set(flat,bytes.slice());
    }};
}

export function copyRawArray(array,strides,swap=false,little=array.little,byteOrder=little===array.little?array.byteOrder:undefined) {
    const {shape,dtype}=array, width=itemBytes(dtype);
    const raw=new Uint8Array(shapeSize(shape)*width);
    const begin=index=>flatIndex(index,shape)*width;
    visitIndices(shape,(index,i)=>raw.set(swap?swappedSample(array,index):readSample(array,index),i*width));
    const readBytes=index=>{const offset=begin(index);return raw.slice(offset,offset+width);};
    const writeBytes=(index,bytes)=>raw.set(bytes,begin(index));
    return {shape,strides,little,byteOrder,readBytes,writeBytes,hasRawBytes:()=>true,
        at:index=>decodeSample(readBytes(index),dtype,little),
        put:(index,value)=>writeBytes(index,encodeSample(value,dtype,little))};
}

export function byteSwap(array,inplace) {
    if(!inplace)return copyRawArray(array,copyStrides(array,'K'),true);
    if(!array.writeBytes||array.readOnly)throw new Error('array to be byte-swapped is read-only');
    visitIndices(array.shape,index=>array.writeBytes(index,swappedSample(array,index)));
    return array;
}

export function writeArray(target, read, readBytes, visit = callback=>visitIndices(target.shape,callback)) {
    // A caller can pass a reversed view of the input as its output.
    // Read every input first, before any destination element changes.
    if(readBytes&&target.writeBytes){
        const copy=copyRawArray({...target,readBytes});
        visit(index=>target.writeBytes(index,copy.readBytes(index)));
        return;
    }
    const copy=ownedArray(target.shape,target.dtype,read);
    visit(index=>target.put(index,copy.at(index)));
}

export function fillArray(target,value) {
    visitIndices(target.shape,index=>target.put(index,value));
}

export function putElements(target,indices,values,mode) {
    const keys=flatten(indices,'C'),data=flatten(values,'C');
    const size=shapeSize(target.shape),n=data.shape[0];
    if(!n||!keys.shape[0])return;
    if(!size)throw new Error('cannot put into an empty array');
    const limit=BigInt(size);
    const normalized=Array.from({length:keys.shape[0]},(_,i)=>{
        let value=BigInt(keys.at([i]));
        if(mode==='wrap')value=(value%limit+limit)%limit;
        else if(mode==='clip')value=value<0n?0n:value>=limit?limit-1n:value;
        else{
            if(value<0n)value+=limit;
            if(value<0n||value>=limit)throw new Error('put index out of bounds');
        }
        return Number(value);
    });
    const right=Array.from({length:Math.min(n,normalized.length)},(_,i)=>castNumber(data.at([i]),target.dtype));
    const point=Array(target.shape.length);
    for(let i=0;i<normalized.length;i++){
        let flat=normalized[i];
        for(let axis=point.length-1;axis>=0;axis--){
            point[axis]=flat%target.shape[axis];
            flat=Math.floor(flat/target.shape[axis]);
        }
        target.put(point,right[i%right.length]);
    }
}

function heapOrder(order,less) {
    function sift(root,end) {
        while(root*2+1<end){
            let child=root*2+1;
            if(child+1<end&&less(order[child],order[child+1]))child++;
            if(!less(order[root],order[child]))break;
            [order[root],order[child]]=[order[child],order[root]];
            root=child;
        }
    }
    for(let root=Math.floor(order.length/2)-1;root>=0;root--)sift(root,order.length);
    for(let n=order.length-1;n>0;n--){
        [order[0],order[n]]=[order[n],order[0]];
        sift(0,n);
    }
}

// NumPy 2.4.1 selects its default order even for the explicit heapsort
// flag on these dtypes. Use the scalar introsort's tie order.
function quickOrder(order,less) {
    const swap=(i,j)=>{[order[i],order[j]]=[order[j],order[i]];};
    function sort(lo,hi,depth) {
        while(hi>lo){
            if(depth<0){
                const lane=order.slice(lo,hi+1);
                heapOrder(lane,less);
                for(let i=0;i<lane.length;i++)order[lo+i]=lane[i];
                return;
            }
            if(hi-lo<=15){
                for(let i=lo+1;i<=hi;i++){
                    const value=order[i];
                    let j=i;
                    while(j>lo&&less(value,order[j-1])){order[j]=order[j-1];j--;}
                    order[j]=value;
                }
                return;
            }
            const mid=lo+Math.floor((hi-lo)/2);
            if(less(order[mid],order[lo]))swap(mid,lo);
            if(less(order[hi],order[mid]))swap(hi,mid);
            if(less(order[mid],order[lo]))swap(mid,lo);
            const pivot=order[mid],slot=hi-1;
            swap(mid,slot);
            let i=lo,j=slot;
            for(;;){
                do{i++;}while(less(order[i],pivot));
                do{j--;}while(less(pivot,order[j]));
                if(i>=j)break;
                swap(i,j);
            }
            swap(i,slot);
            depth--;
            if(i-lo<hi-i){sort(lo,i-1,depth);lo=i+1;}
            else{sort(i+1,hi,depth);hi=i-1;}
        }
    }
    sort(0,order.length-1,2*Math.floor(Math.log2(order.length)));
}

function reorderAxis(array,axis,indices,prepare) {
    [array,axis]=axisInput(array,axis);
    const shape=array.shape,length=shape[axis];
    const reorder=prepare(length,shapeSize(shape));
    const output=ownedArray(shape,indices?'int64':array.dtype,()=>0);
    const lanes=shape.filter((_,i)=>i!==axis);
    const compare=isComplexType(array.dtype)?compareComplexOrder:
        (a,b)=>a===b||Number.isNaN(a)&&Number.isNaN(b)?0:Number.isNaN(a)?1:Number.isNaN(b)?-1:a<b?-1:1;
    visitIndices(lanes,index=>{
        const point=[...index.slice(0,axis),0,...index.slice(axis)];
        const values=Array.from({length},(_,i)=>{point[axis]=i;return array.at(point);});
        const order=Array.from({length},(_,i)=>i);
        reorder(order,(i,j)=>compare(values[i],values[j]),values);
        for(let i=0;i<length;i++){
            point[axis]=i;
            output.put(point,indices?order[i]:values[order[i]]);
        }
    });
    return output;
}

export function sortArray(array,axis,kind,indices) {
    return reorderAxis(array,axis,indices,()=>kind==='stable'
        ? (order,compare)=>order.sort(compare)
        : (order,compare)=>quickOrder(order,(i,j)=>compare(i,j)<0));
}

export function partitionArray(array,axis,kths,indices) {
    return reorderAxis(array,axis,indices,(length,size)=>{
        const positions=size===0?[]:kths.map(kth=>{
            if(kth<0n)kth+=BigInt(length);
            if(kth<0n||kth>=BigInt(length))throw new Error('partition index out of bounds');
            return Number(kth);
        }).sort((a,b)=>a-b);
        const dtype=array.dtype,inexact=dtype!=='bool'&&!isIntegerType(dtype);
        const wide=/^(?:u?int|float)(32|64)$/.exec(dtype);
        const single=positions.length===1;
        return (order,compare,values)=>{
            if(single&&indices&&wide){
                if(inexact&&values.some(Number.isNaN)) windowsNthElement(order,compare,positions[0]);
                else x86ArgPartition(order,compare,positions[0]);
                return;
            }
            if(single&&!indices&&wide){
                const mixedZeros=inexact&&values.some(v=>Object.is(v,-0))&&values.some(v=>Object.is(v,0));
                x86Partition(order,compare,positions[0],wide[1]==='64',inexact?i=>Number.isNaN(values[i]):null,mixedZeros);
                return;
            }
            partitionOrder(order,positions,compare,inexact);
        };
    });
}

export function updateIndexed(target, keys, right, apply) {
    const selection=arrayView({shape:target.shape,at:index=>index},keys);
    if(right){
        const shape=broadcastShape([selection.shape,right.shape]);
        if(shape.length!==selection.shape.length||shape.some((n,i)=>n!==selection.shape[i]))
            throw new Error('indexed operands could not be broadcast');
    }
    // Validate all indices and snapshot the right-hand operand before
    // touching the source. Repeated indices still read each prior write.
    const updates=[];
    visitIndices(selection.shape,index=>updates.push([selection.at(index.slice()),
        right?.at(projectIndex(index,right.shape))]));
    for(const [index,value] of updates)target.put(index,apply(target.at(index),value));
}

export function reduceBinary(array,dtype,apply,{axes,keepdims,initial,enabled}){
    if(axes===null)axes=array.shape.map((_,i)=>i);
    if(!array.shape.length&&axes.length===1&&(axes[0]===0||axes[0]===-1))axes=[];
    if(axes.length>1)throw new Error('this reduction is not reorderable');
    const axis=axes.length?normalizeIndex(axes[0],array.shape.length):-1;
    const length=axis<0?1:array.shape[axis];
    if(initial===undefined&&(enabled||!length))throw new Error('reduction has no identity');
    const shape=axis<0?array.shape:keepdims?array.shape.map((n,i)=>i===axis?1:n):array.shape.filter((_,i)=>i!==axis);
    return ownedArray(shape,dtype,index=>{
        const source=axis<0||keepdims?index.slice():[...index.slice(0,axis),0,...index.slice(axis)];
        let value=initial;
        for(let i=0;i<length;i++){
            if(axis>=0)source[axis]=i;
            if(enabled&&!enabled(source))continue;
            const next=castNumber(array.at(source),dtype);
            value=value===undefined?next:apply(value,next);
        }
        return value;
    });
}

export function scanBinary(array,dtype,apply,axis,segments=null){
    if(!array.shape.length)throw new Error('cannot scan a scalar');
    axis=normalizeIndex(axis,array.shape.length);
    const length=array.shape[axis];
    const indices=segments&&Array.from({length:segments.shape[0]},(_,i)=>{
        const n=segments.at([i]);
        // Unlike ordinary array indexing, reduceat rejects negative starts.
        if(n<0||n>=length)throw new Error('reduceat index out of bounds');
        return Number(n);
    });
    const shape=array.shape.map((n,i)=>indices&&i===axis?indices.length:n);
    const output=ownedArray(shape,dtype,()=>0);
    const lanes=array.shape.filter((_,i)=>i!==axis);
    visitIndices(lanes,index=>{
        const source=[...index.slice(0,axis),0,...index.slice(axis)];
        const dest=source.slice();
        if(indices){
            for(let i=0;i<indices.length;i++){
                const start=indices[i],end=Math.max(start+1,indices[i+1]??length);
                source[axis]=start;
                let value=castNumber(array.at(source),dtype);
                for(let j=start+1;j<end;j++){
                    source[axis]=j;
                    value=apply(value,castNumber(array.at(source),dtype));
                }
                dest[axis]=i;
                output.put(dest,value);
            }
        }else{
            let value;
            for(let i=0;i<length;i++){
                source[axis]=dest[axis]=i;
                const next=castNumber(array.at(source),dtype);
                value=i?apply(value,next):next;
                output.put(dest,value);
            }
        }
    });
    return output;
}

export function accumulationType(dtype) {
    if (dtype === 'bool' || /^int(?:8|16|32)$/.test(dtype)) return 'int64';
    if (/^uint(?:8|16|32)$/.test(dtype)) return 'uint64';
    return dtype;
}

export function accumulate(array, axis, dtype, product) {
    [array, axis] = scanAxis(array, axis);
    const shape = array.shape, length = shape[axis], wide = dtype === 'int64' || dtype === 'uint64';
    const values = isComplexType(dtype) ? new Array(shapeSize(shape)) : new storage[dtype](shapeSize(shape));
    const stride = shapeSize(shape.slice(axis + 1));
    const outer = shape.filter((_, n) => n !== axis);
    const op = product ? '*' : '+';
    visitIndices(outer, index => {
        const point = [...index.slice(0, axis), 0, ...index.slice(axis)];
        const offset = flatIndex(point, shape);
        let value;
        for (let k = 0; k < length; k++) {
            point[axis] = k;
            const input = castNumber(array.at(point), dtype);
            if (!k) value = input;
            else value = arithmetic(op, dtype, value, input);
            values[offset + k * stride] = wide ? BigInt(value) : value;
        }
    });
    return {shape, at: index => {
        const value = values[flatIndex(index, shape)];
        return wide ? compactInteger(value) : value;
    }};
}

export function extremumIndex(array, axis, keepdims, maximum) {
    const original = array.shape, flat = axis === undefined;
    [array, axis] = scanAxis(array, axis);
    const length = array.shape[axis];
    if (!length) throw new Error('attempt to get arg' + (maximum ? 'max' : 'min') + ' of an empty sequence');
    const outer = array.shape.filter((_, n) => axis !== n), values = new Float64Array(shapeSize(outer));
    const isComplex = isComplexType(array.dtype);
    const isNaN = isComplex ? complexNaN : Number.isNaN;
    visitIndices(outer, (index, cursor) => {
        const point = [...index.slice(0, axis), 0, ...index.slice(axis)];
        let best = array.at(point), picked = 0;
        for (let k = 1; k < length && !isNaN(best); k++) {
            point[axis] = k;
            const candidate = array.at(point);
            const better = isComplex ? (maximum ? compareComplexOrder(candidate,best)>0 : compareComplexOrder(candidate,best)<0)
                : maximum ? candidate > best : candidate < best;
            if (isNaN(candidate) || better) {
                best = candidate;
                picked = k;
            }
        }
        values[cursor] = picked;
    });
    const shape = !keepdims || !original.length ? outer :
        flat ? original.map(() => 1) : original.map((n, i) => axis === i ? 1 : n);
    return {shape, at: index => {
        if (flat || !original.length) return values[0];
        return values[flatIndex(keepdims ? index.filter((_, n) => n !== axis) : index, outer)];
    }};
}

export function compressAxis(array, condition, axis) {
    if (condition.shape.length !== 1) throw new Error('condition must be a 1-d array');
    [array, axis] = scanAxis(array, axis);
    const selected = [];
    for (let n = 0; n < condition.shape[0]; n++) {
        const value = condition.at([n]);
        if (nonzero(value)) {
            if (n >= array.shape[axis]) throw new Error('index out of bounds');
            selected.push(n);
        }
    }
    const shape = [...array.shape];
    shape[axis] = selected.length;
    return {shape, at: index => {
        const source = index.slice();
        source[axis] = selected[index[axis]];
        return array.at(source);
    }};
}

export function nonzeroIndices(array) {
    if (!array.shape.length) throw new Error('nonzero is not defined on a 0-d array');
    const axes = array.shape.map(() => []);
    visitIndices(array.shape, index => {
        const value = array.at(index);
        if (nonzero(value)) index.forEach((v, axis) => axes[axis].push(v));
    });
    return axes.map(values => ({shape:[values.length], at: ([i]) => values[i]}));
}

export function arrayItem(array, indices) {
    if (!indices.length) {
        if (shapeSize(array.shape) !== 1) throw new Error('can only convert an array of size 1 to a Python scalar');
        return array.at(array.shape.map(() => 0));
    }
    if (indices.length === 1) {
        const flat = flatten(array, 'C');
        return flat.at([normalizeIndex(indices[0], flat.shape[0])]);
    }
    if (indices.length !== array.shape.length) throw new Error('incorrect number of item indices');
    return array.at(indices.map((i, axis) => normalizeIndex(i, array.shape[axis])));
}

export function searchSorted(array, keys, right, sorter) {
    if (array.shape.length !== 1) throw new Error('searchsorted expects a one-dimensional array');
    const [length] = array.shape;
    if (sorter && (sorter.shape.length !== 1 || sorter.shape[0] !== length ||
        !isIntegerType(sorter.dtype) || sorter.dtype === 'uint64'))
        throw new Error('sorter must be a one-dimensional integer array of matching length');
    const dtype = promoteTypes(array.dtype, keys.dtype);
    const isComplex = isComplexType(dtype);
    const ordered = Array.from({length}, (_, i) => castNumber(array.at([i]), dtype));
    const order = sorter && Array.from({length}, (_, i) => Number(sorter.at([i])));
    const result = new Float64Array(shapeSize(keys.shape));
    visitIndices(keys.shape, (index, flat) => {
        const key = castNumber(keys.at(index), dtype), keyNaN = Number.isNaN(key);
        let lo = 0, hi = length;
        while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            const slot = order ? order[mid] : mid;
            if (slot < 0 || slot >= length) throw new Error('sorter index out of range');
            const value = ordered[slot], valueNaN = Number.isNaN(value);
            // NumPy's real sort order places NaNs after +Infinity.
            const before = isComplex ? compareComplexOrder(value,key) < (right ? 1 : 0) :
                keyNaN ? !valueNaN || right : !valueNaN && (right ? value <= key : value < key);
            if (before) lo = mid + 1;
            else hi = mid;
        }
        result[flat] = lo;
    });
    return {shape:keys.shape, at:index => result[flatIndex(index, keys.shape)]};
}

function arithmetic(op, dtype, a, b) {
    if (isComplexType(dtype)) return complexOperation(op,dtype,a,b);
    if (isIntegerType(dtype)) return integerArithmetic(op, a, b, dtype);
    return castNumber(op === '*' ? a * b : a + b, dtype);
}

function contract(dtype, length, term) {
    // NumPy's half-precision dot accumulates in float32, then casts once.
    const working = dtype === 'float16' ? 'float32' : dtype;
    let sum = 0;
    for (let k = 0; k < length; k++) {
        const [a, b] = term(k);
        const mul = arithmetic('*', working, castNumber(a,dtype), castNumber(b,dtype));
        sum = arithmetic('+', working, sum, mul);
    }
    return castNumber(sum,dtype);
}

export function arrayProduct(a, b, dtype, matmul) {
    const ar = a.shape.length, br = b.shape.length;
    if (!ar || !br) {
        if (matmul) throw new Error('matmul operands must have at least one dimension');
        return {shape:ar ? a.shape : b.shape, at:index=>{
            const x = castNumber(a.at(ar ? index : []),dtype), y = castNumber(b.at(br ? index : []),dtype);
            return arithmetic('*',dtype,x,y);
        }};
    }
    const length = a.shape[ar-1];
    if (length !== b.shape[Math.max(0,br-2)]) throw new Error('product dimensions do not align');
    if (!matmul) {
        const bAxis = Math.max(0,br-2);
        const shape = [...a.shape.slice(0,-1), ...b.shape.slice(0,bAxis), ...(br>1 ? [b.shape[br-1]] : [])];
        return {shape, at:index=>{
            const left = [...index.slice(0,ar-1),0];
            const right = [...index.slice(ar-1,ar-1+bAxis),0,...(br>1 ? [index.at(-1)] : [])];
            return contract(dtype,length,k=>{
                left[ar-1] = right[bAxis] = k;
                return [a.at(left),b.at(right)];
            });
        }};
    }
    const aBatch = ar>1 ? a.shape.slice(0,-2) : [], bBatch = br>1 ? b.shape.slice(0,-2) : [];
    const batch = broadcastShape([aBatch,bBatch]);
    const shape = [...batch,...(ar>1 ? [a.shape[ar-2]] : []),...(br>1 ? [b.shape[br-1]] : [])];
    return {shape, at:index=>{
        const prefix = index.slice(0,batch.length);
        const left = [...projectIndex(prefix,aBatch),...(ar>1 ? [index[batch.length],0] : [0])];
        const right = [...projectIndex(prefix,bBatch),...(br>1 ? [0,index.at(-1)] : [0])];
        return contract(dtype,length,k=>{
            left[ar-1] = right[Math.max(0,br-2)] = k;
            return [a.at(left),b.at(right)];
        });
    }};
}

function pairwiseSum(read, start, length, round) {
    if (length < 8) {
        let sum = -0;
        for (let i=0;i<length;i++) sum = round(sum+read(start+i));
        return sum;
    }
    if (length <= 128) {
        const sums = Array.from({length:8},(_,i)=>read(start+i));
        let i=8;
        for (;i+7<length;i+=8)
            for (let j=0;j<8;j++) sums[j]=round(sums[j]+read(start+i+j));
        const first=round(round(sums[0]+sums[1])+round(sums[2]+sums[3]));
        const second=round(round(sums[4]+sums[5])+round(sums[6]+sums[7]));
        let sum=round(first+second);
        for (;i<length;i++) sum=round(sum+read(start+i));
        return sum;
    }
    let half=Math.floor(length/2);
    half-=half%8;
    return round(pairwiseSum(read,start,half,round)+pairwiseSum(read,start+half,length-half,round));
}

export function traceArray(array, offset, first, second, dtype) {
    const view=diagonal(array,offset,first,second);
    const shape=view.shape.slice(0,-1), length=view.shape.at(-1);
    return {shape, at:index=>{
        const read=k=>castNumber(view.at([...index,k]),dtype);
        if (!length) return castNumber(0,dtype);
        if (isComplexType(dtype)) {
            const round=n=>castNumber(n,componentType(dtype));
            const sum=part=>0+pairwiseSum(k=>read(k)[part],0,length,round);
            return complex(sum('real'),sum('imag'));
        }
        if (dtype.startsWith('float')) {
            const working=dtype==='float16'?'float32':dtype;
            return castNumber(0+pairwiseSum(read,0,length,n=>castNumber(n,working)),dtype);
        }
        let sum=0;
        for (let k=0;k<length;k++) sum=arithmetic('+',dtype,sum,read(k));
        return sum;
    }};
}

export function flatten(array, order, share = false) {
    const view=flattenInOrder(array,order,share);
    return view.rawCopy?copyRawArray({...view.rawCopy,dtype:array.dtype},[1]):view;
}

export function reshape(array, dimensions, order='C', copy=null) {
    order=resolveOrder(array,order);
    if(order==='K')throw new Error("order 'K' is not permitted for reshaping");
    const size = shapeSize(array.shape);
    let unknown = -1;
    const shape = dimensions.map((length, i) => {
        if (length < 0) {
            if (unknown !== -1) throw new Error('can only specify one unknown dimension');
            unknown = i;
            return 1;
        }
        return length;
    });
    let count = shapeSize(shape);
    if (unknown >= 0) {
        if (!count || size % count) throw new Error('cannot reshape array');
        shape[unknown] = size / count;
        count = size;
    }
    if (size !== count) throw new Error('cannot reshape array');
    const layout=copy===true?null:viewReshapeStrides(array,shape,order);
    if(copy===false&&!layout)throw new Error('Unable to avoid creating a copy while reshaping.');
    const input=contiguousStrides(array.shape,order), output=contiguousStrides(shape,order);
    const locate = index => {
        const q=index.reduce((flat,value,axis)=>flat+output[axis]*value,0);
        return array.shape.map((length,axis)=>Math.floor(q/input[axis])%length);
    };
    if(layout)return mappedView(array,shape,layout,locate);
    const result=array.hasRawBytes?.()
        ? copyRawArray({...mappedView(array,shape,output,locate),dtype:array.dtype},output)
        : {shape,strides:output,byteOrder:array.byteOrder,at:index=>array.at(locate(index))};
    // Reshape exposes a view even when its backing allocation needed a copy.
    return {...result,base:result};
}
