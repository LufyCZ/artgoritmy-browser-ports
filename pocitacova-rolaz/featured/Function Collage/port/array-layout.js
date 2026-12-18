// Strides are measured in elements, independent of the array's dtype.
// Views retain the source strides even though values are read lazily.
const axesOf = shape => shape.map((_,axis)=>axis);

function compact(shape, fastAxes) {
    const strides = new Array(shape.length);
    let stride = 1;
    for (const axis of fastAxes) {
        strides[axis] = stride;
        stride *= shape[axis];
    }
    return strides;
}

export function contiguousStrides(shape, order = 'C') {
    const axes = axesOf(shape);
    return compact(shape, order === 'F' ? axes : axes.reverse());
}

export const stridesOf = array => array.strides ?? contiguousStrides(array.shape);

export function mappedView(array, shape, strides, locate) {
    const inputStrides=stridesOf(array);
    const offset=shape.includes(0)?array.offset??0:
        locate(shape.map(()=>0)).reduce((sum,index,axis)=>sum+index*inputStrides[axis],array.offset??0);
    // Keep storage and the view's own write flag separate. A view created
    // before its owner is locked retains the write permission it inherited.
    const view={shape,strides,offset,base:array.base??array,byteOrder:array.byteOrder,at:index=>array.at(locate(index))};
    if(array.put)view.put=(index,value)=>array.put(locate(index),value);
    if(array.readOnly)view.readOnly=true;
    if(array.readBytes){
        view.little=array.little;
        view.hasRawBytes=array.hasRawBytes;
        view.readBytes=index=>array.readBytes(locate(index));
        if(array.writeBytes)view.writeBytes=(index,raw)=>array.writeBytes(locate(index),raw);
    }
    return view;
}

export function isContiguous(array, order) {
    const {shape}=array, strides=stridesOf(array);
    if(shape.includes(0))return true;
    const compact=contiguousStrides(shape,order);
    return shape.every((size,axis)=>size===1 || strides[axis]===compact[axis]);
}

export function resolveOrder(array, order) {
    if (order === 'A') return isContiguous(array,'F') && !isContiguous(array,'C') ? 'F' : 'C';
    if (order === 'C' || order === 'F' || order === 'K') return order;
    throw new Error('invalid memory order');
}

function keepAxes(array) {
    const strides=stridesOf(array);
    return axesOf(array.shape).reverse().sort((a,b)=>Math.abs(strides[a])-Math.abs(strides[b]));
}

export function copyStrides(array, order) {
    const resolved=resolveOrder(array,order);
    return resolved==='K'?compact(array.shape,keepAxes(array)):contiguousStrides(array.shape,resolved);
}

export function flattenInOrder(array, order, share = false) {
    const {shape}=array, resolved=resolveOrder(array,order);
    const strides=copyStrides(array,resolved);
    const length=[shape.reduce((n,value)=>n*value,1)];
    const locate=([i])=>shape.map((size,axis)=>Math.floor(i/strides[axis])%size);
    const previous=stridesOf(array);
    if(share&&shape.every((size,axis)=>size===1||strides[axis]===previous[axis]))
        return mappedView(array,length,[1],locate);
    if(array.hasRawBytes?.())return {rawCopy:mappedView(array,length,[1],locate)};
    return {shape:length,strides:[1],byteOrder:array.byteOrder,at:index=>array.at(locate(index))};
}

// NumPy's keep-order iterator starts in C order and moves an axis only
// when the non-broadcast operands agree which of the pair is faster.
export function computedStrides(shape, operands) {
    const strides=operands.map(array=>{
        const source=stridesOf(array), offset=shape.length-array.shape.length;
        return shape.map((length,axis)=>axis<offset||array.shape[axis-offset]===1&&length!==1
            ? 0 : Math.abs(source[axis-offset]));
    });
    const axes=axesOf(shape).reverse();
    for(let i=1;i<axes.length;i++){
        const axis=axes[i];
        let move=i;
        for(let j=i-1;j>=0;j--){
            let before=false, after=false;
            for(const operand of strides){
                const a=operand[axis], b=operand[axes[j]];
                if(!a||!b)continue;
                if(a<b)before=true;
                if(a>b)after=true;
            }
            if(after)break;
            if(before)move=j;
        }
        if(move!==i)axes.splice(move,0,...axes.splice(i,1));
    }
    return compact(shape,axes);
}

export function viewReshapeStrides(array, shape, order) {
    const strides=stridesOf(array), old=array.shape.flatMap((size,axis)=>size===1?[]:[{size,stride:strides[axis]}]);
    if(shape.includes(0))return contiguousStrides(shape,order);
    const next=new Array(shape.length);
    let i=0, j=0;
    while(i<old.length&&j<shape.length){
        let oi=i+1, nj=j+1, left=old[i].size, right=shape[j];
        while(left!==right){
            if(left<right){
                if(oi===old.length)return null;
                left*=old[oi++].size;
            }else{
                if(nj===shape.length)return null;
                right*=shape[nj++];
            }
        }
        const fortran=order==='F';
        for(let k=i;k<oi-1;k++){
            const a=old[k], b=old[k+1];
            if(fortran?a.size*a.stride!==b.stride:a.stride!==b.size*b.stride)return null;
        }
        if(fortran){
            next[j]=old[i].stride;
            for(let k=j+1;k<nj;k++)next[k]=next[k-1]*shape[k-1];
        }else{
            next[nj-1]=old[oi-1].stride;
            for(let k=nj-2;k>=j;k--)next[k]=next[k+1]*shape[k+1];
        }
        i=oi;j=nj;
    }
    if(i<old.length)return null;
    const trailing=j?(next[j-1]*(order==='F'?shape[j-1]:1)):1;
    for(;j<shape.length;j++)next[j]=trailing;
    return next;
}
