import {isContiguous,stridesOf} from './array-layout.js';
import {componentType} from './numpy-complex.js';
import {itemBytes} from './numpy-bytes.js';

const C = 1, F = 2, OWN = 4, ALIGNED = 256, WRITEABLE = 1024;
const attributes = new Set(['c_contiguous','f_contiguous','owndata','aligned','writeable',
    'writebackifcopy','fnc','forc','behaved','carray','farray','num']);
const aliases = new Map([
    ['C','c_contiguous'],['CONTIGUOUS','c_contiguous'],['F','f_contiguous'],['FORTRAN','f_contiguous'],
    ['O','owndata'],['A','aligned'],['W','writeable'],['X','writebackifcopy'],
    ['B','behaved'],['CA','carray'],['FA','farray'],
]);

export function flagName(key) {
    const name=aliases.get(key)??key.toLowerCase();
    if(key!==key.toUpperCase()||!attributes.has(name)||name==='num')throw new Error('Unknown flag');
    return name;
}

function isAligned(array) {
    if(array.shape.includes(0))return true;
    const bytes=itemBytes(array.dtype), alignment=itemBytes(componentType(array.dtype));
    const strides=stridesOf(array);
    return ((array.offset??0)*bytes)%alignment===0&&
        array.shape.every((length,axis)=>length===1||strides[axis]*bytes%alignment===0);
}

export function snapshotFlags(array) {
    if(array.kind==='numpy')return C|F|OWN|ALIGNED;
    return (isContiguous(array,'C')?C:0) | (isContiguous(array,'F')?F:0) |
        (array.base?0:OWN) | ((array.aligned??isAligned(array))?ALIGNED:0) |
        (array.readOnly?0:WRITEABLE);
}

export function readFlag(bits,name) {
    const c=Boolean(bits&C), f=Boolean(bits&F), behaved=(bits&(WRITEABLE|ALIGNED))===(WRITEABLE|ALIGNED);
    switch(name){
        case 'num': return bits;
        case 'c_contiguous': return c;
        case 'f_contiguous': return f;
        case 'owndata': return Boolean(bits&OWN);
        case 'aligned': return Boolean(bits&ALIGNED);
        case 'writeable': return Boolean(bits&WRITEABLE);
        case 'writebackifcopy': return false;
        case 'fnc': return f&&!c;
        case 'forc': return f||c;
        case 'behaved': return behaved;
        case 'carray': return behaved&&c;
        case 'farray': return behaved&&f&&!c;
        default: throw new Error('flags attribute is not available');
    }
}

export function setArrayFlags(array,{write,align,uic}) {
    if(array.kind!=='array')throw new Error('Cannot set flags on array scalars.');
    if(align!==undefined){
        if(align&&!isAligned(array))throw new Error('cannot set aligned flag of mis-aligned array to True');
        array.aligned=align;
    }
    if(uic)throw new Error('cannot set WRITEBACKIFCOPY flag to True');
    if(write!==undefined){
        if(write&&array.base?.readOnly)throw new Error('cannot set WRITEABLE flag to True of this array');
        array.readOnly=!write;
    }
}
