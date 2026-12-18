import {floorDivideFloat,mod} from './python.js';
import {scalarTrigFloat32} from './numpy-trig.js';
import {complex, complexOperation, componentType, imagPart, isComplex, isComplexType, nonzero, realPart} from './numpy-complex.js';
import {accumulate, accumulationType, arrayItem, arrayProduct, arrayView, broadcastShape, byteSwap, chooseArray, compressAxis, copyRawArray, diagonal, extremumIndex, fillArray, flatten, nonzeroIndices, ownedArray, partitionArray, projectIndex, putElements, reduceBinary, repeat, reshape, scanBinary, searchSorted, shapeSize, sliceSequence, sortArray, squeeze, swapAxes, takeAxis, traceArray, transpose, tupleIndex, updateIndexed, writeArray} from './expression-grid.js';
import {canCastType,castNumber,compactInteger,exactIntegerOp,fitsInteger,integerArithmetic,isFloatType,isIntegerType,operationType,promoteTypes} from './numpy-types.js';
import {decimalRound, roundingInto} from './numpy-round.js';
import {computedStrides, copyStrides, isContiguous, stridesOf} from './array-layout.js';
import {copyFlat, flatCoordinates, flatIterator, writeFlat} from './flat-iterator.js';
import {byteDtype, defaultByteOrder, fieldView, itemBytes, newByteOrder, swappedSample, viewBytes} from './numpy-bytes.js';
import {flagName, readFlag, setArrayFlags, snapshotFlags} from './numpy-flags.js';
import {PythonSet} from './python-set.js';

const isSequence = value => value.kind === 'tuple' || value.kind === 'list';
const arrayNode = (shape, dtype, at, strides, byteOrder) => ({kind:'array',shape,dtype,at,strides,byteOrder});
const outputSlots = Object.freeze({round:1,take:2,choose:1,compress:2,argmin:1,argmax:1,cumsum:2,cumprod:2,trace:4,dot:1,conj:0,conjugate:0,
    reduce:3,accumulate:3,reduceat:4});
const ufuncNames=new Set(['sin','cos','tan','sqrt','abs','mod']);
const transcendental=new Set(['sin','cos','tan','sqrt']);
const mutationMethods=new Set(['at','fill','put','sort','partition','setfield','setflags','__setitem__']);

function sequenceArray(value, indexLiteral = false) {
    if (value.error) throw value.error;
    if (!isSequence(value)) {
        if(value.kind==='flatiter'){
            const contiguous=isContiguous(value.base,'C');
            const view=contiguous?value.view:copyFlat(value);
            return {kind:'array',dtype:value.view.dtype,...view,readOnly:!contiguous||view.readOnly};
        }
        if (value.kind==='array' && value.shape) return value;
        if (value.kind!=='scalar' && value.kind!=='numpy') throw new Error('not a numeric sequence');
        return arrayNode([],value.dtype,()=>value.value);
    }
    if (!value.values.length) return arrayNode([0],indexLiteral?'int64':'float64',()=>undefined);
    const children = value.values.map(item=>sequenceArray(item,indexLiteral));
    const tail = children[0].shape;
    if (!children.every(item=>item.shape.length===tail.length&&item.shape.every((n,i)=>n===tail[i])))
        throw new Error('inhomogeneous shape in sequence');
    const dtype = children.map(item=>item.dtype).reduce(promoteTypes,'bool');
    return arrayNode([children.length,...tail],dtype,index=>castNumber(children[index[0]].at(index.slice(1)),dtype));
}

// Parse Python arithmetic instead of executing user input as JavaScript.
export function compile_mask(expr, scalarValues = null, grid = null, float32Trig = scalarTrigFloat32) {
    const tokens = [];
    const scan = /\s*(?:(0[xX](?:_?[0-9a-fA-F])+|0[oO](?:_?[0-7])+|0[bB](?:_?[01])+|(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?(?:[eE][+-]?\d(?:_?\d)*)?|\.\d(?:_?\d)*(?:[eE][+-]?\d(?:_?\d)*)?)[jJ]?)|([A-Za-z_]\w*)|('(?:[^'\\\r\n]|\\[^\r\n])*'|"(?:[^"\\\r\n]|\\[^\r\n])*")|(\.\.\.|\*\*|\/\/|<<|>>|<=|>=|==|!=|[+\-*/%@(),<>~&|^.[\]:={}]))/gy;
    let p = 0;
    while (p < expr.length) {
        scan.lastIndex = p;
        const m = scan.exec(expr);
        if (!m) { if (!expr.slice(p).trim()) break; throw new Error('invalid syntax'); }
        if (m[1]) {
            const raw=m[1].replace(/_/g,''), based=/^0[xob]/i.test(raw);
            const imaginary=!based && /[jJ]$/.test(raw);
            const integer=based || !imaginary && !/[.eE]/.test(raw);
            if (integer && !based && /^0\d*[1-9]/.test(raw)) throw new Error('leading zeros in decimal integer');
            tokens.push({number:imaginary?complex(0,Number(raw.slice(0,-1))):integer?compactInteger(BigInt(raw)):Number(raw),integer});
        } else tokens.push(m[3] ? {string:m[3].slice(1,-1).replace(/\\(['"\\])/g,'$1')} : m[2] || m[4]);
        p = scan.lastIndex;
    }
    let pos = 0, mutable = false, scope = null;
    const take = t => tokens[pos] === t ? (pos++, true) : false;
    const expect = t => { if (!take(t)) throw new Error('invalid syntax'); };
    const constant = (value, kind = 'scalar', integer = false) => ({
        kind, value, integer, dtype: isComplex(value) ? 'complex128' : integer ? 'int64' : 'float64', get: () => value,
    });
    const failure = message => {
        const error = message instanceof Error ? message : new Error(message);
        return {kind: 'scalar', dtype: 'float64', error, get: () => { throw error; }};
    };
    const read = evaluate => {
        const value=evaluate();
        if(value.error)throw value.error;
        return value;
    };
    const ambiguous = 'The truth value of an array with more than one element is ambiguous. Use a.any() or a.all()';
    const none = {kind: 'none'};
    const tuple = values => ({kind: 'tuple', values});
    const dictionary = () => ({kind: 'dict', values:new Map()});
    const mapping = value => {
        if(value.kind!=='dict')throw new Error('keyword expansion requires a dictionary');
        return value.values.values();
    };
    const stringKey = value => {
        if(value.kind!=='string')throw new Error('keyword names must be strings');
        return value.value;
    };
    const nanKeys=new WeakMap();
    let nextNanKey=0;
    function dictKey(key){
        if(key.kind==='string')return 'string:'+key.value;
        if(key.kind==='none'||key.kind==='ellipsis')return key.kind;
        if(key.kind==='tuple')return 'tuple:'+JSON.stringify(key.values.map(dictKey));
        if(key.kind==='scalar'||key.kind==='numpy'){
            const real=realPart(key.value);
            const imaginary=imagPart(key.value);
            if(Number.isNaN(real)||Number.isNaN(imaginary)){
                if(!nanKeys.has(key))nanKeys.set(key,'nan:'+nextNanKey++);
                return nanKeys.get(key);
            }
            // Python equates integral floats, integers, booleans and
            // complex values with zero imaginary part at the same value.
            const numericPart=value=>String(Number.isInteger(value)?BigInt(value):value);
            return imaginary===0?'number:'+numericPart(real):
                'complex:'+numericPart(real)+','+numericPart(imaginary);
        }
        throw new Error('unhashable dictionary key');
    }
    function setDictItem(dict,key,value){
        const id=dictKey(key), previous=dict.values.get(id);
        dict.values.set(id,{key:previous?previous.key:key,value});
    }
    const setValue = (table = new PythonSet(dictKey)) => ({kind:'set',table});
    const boolean = value => ({...constant(Number(value),'scalar',true),dtype:'bool'});
    const dtypeNode = (v, dtype) => ({...constant(v, 'numpy', dtype==='bool' || isIntegerType(dtype)),dtype});
    const gridArray = (shape,dtype,at,strides,byteOrder) => mutable
        ? {kind:'array',dtype,...ownedArray(shape,dtype,at,strides),byteOrder}
        : arrayNode(shape,dtype,at,strides,byteOrder);
    const wrapView = (view,dtype,scalar=false) => {
        if(!view.shape.length&&scalar){
            const result=dtypeNode(view.at([]),dtype);
            // A NumPy scalar snapshots its bytes in native order.
            if(view.hasRawBytes?.())result.rawBytes=view.little===false?
                swappedSample({...view,dtype},[]):view.readBytes([]);
            return result;
        }
        if(view.readBytes||view.put||view.readOnly||view.base&&!mutable)return {kind:'array',dtype,...view};
        const array=gridArray(view.shape,dtype,view.at,view.strides,view.byteOrder);
        if(view.base)array.base=view.base;
        return array;
    };
    const truth = a => {
        if (a.error) throw a.error;
        if (a.kind === 'array') {
            if (!a.shape || shapeSize(a.shape) !== 1) throw new Error(ambiguous);
            const value=a.at(a.shape.map(() => 0));
            return nonzero(value);
        }
        if (a.kind==='set') return a.table.size !== 0;
        if (a.kind==='flatiter') return a.size !== 0;
        return isSequence(a) ? !!a.values.length : a.kind==='dict' ? !!a.values.size : a.kind==='none' ? false :
            ['ellipsis','lambda','ufunc','generator','dtype','flags'].includes(a.kind) ? true : a.kind==='string' ? Boolean(a.value) : nonzero(a.value);
    };
    const isNumeric = value => value.kind==='scalar'||value.kind==='numpy';
    function equalForMembership(a,b) {
        if (a===b) return true;
        if (a.kind==='flags'||b.kind==='flags')return a.kind===b.kind&&a.bits===b.bits;
        if (a.kind==='dtype'||b.kind==='dtype') return equalDtypes(a,b);
        if (a.kind==='array'||b.kind==='array') return truth(node('==',[a,b]));
        if (isNumeric(a)&&isNumeric(b)) return dictKey(a)===dictKey(b);
        if (a.kind!==b.kind) return false;
        if (a.kind==='string') return a.value===b.value;
        if (a.kind==='ellipsis') return true;
        if (isSequence(a)) return a.values.length===b.values.length&&
            a.values.every((item,i)=>equalForMembership(item,b.values[i]));
        if (a.kind==='set') return a.table.size===b.table.size&&a.table.isSubsetOf(b.table);
        if (a.kind==='dict') return a.values.size===b.values.size&&
            [...a.values].every(([id,item])=>b.values.has(id)&&equalForMembership(item.value,b.values.get(id).value));
        return false;
    }
    function contains(item, container) {
        if (container.kind==='set') return item.kind!=='set'&&container.table.has(item);
        if (container.kind==='dict') return container.values.has(dictKey(item));
        if (container.kind==='string') {
            if (item.kind!=='string') throw new Error('string membership requires a string');
            return container.value.includes(item.value);
        }
        if (container.kind==='array') {
            const comparison=read(()=>node('==',[item,container]));
            const any=index=>{
                if (index.length===comparison.shape.length) return nonzero(comparison.at(index));
                for (let i=0;i<comparison.shape[index.length];i++) if (any([...index,i])) return true;
                return false;
            };
            return any([]);
        }
        for (const member of iterate(container)) if (equalForMembership(member,item)) return true;
        return false;
    }
    function setOperator(op,a,b) {
        if (op==='=='||op==='!=') return boolean(equalForMembership(a,b)===(op==='=='));
        if (a.kind!=='set'||b?.kind!=='set') throw new Error('set operands are required');
        const left=a.table,right=b.table;
        switch (op) {
            case '<':return boolean(left.size<right.size&&left.isSubsetOf(right));
            case '<=':return boolean(left.isSubsetOf(right));
            case '>':return boolean(left.size>right.size&&right.isSubsetOf(left));
            case '>=':return boolean(right.isSubsetOf(left));
            case '|':{
                const merged=left.copy();
                merged.merge(right);
                return setValue(merged);
            }
            case '&':return setValue(left.intersect(right));
            case '-':return setValue(left.subtract(right));
            case '^':return setValue(left.symmetricDifference(right));
            default:throw new Error('unsupported set operation');
        }
    }
    function product(a,b,matmul,out) {
        if(!a||!b || ![a,b].some(value=>value.kind==='array')) throw new Error('unsupported matrix operands');
        a=sequenceArray(a);b=sequenceArray(b);
        const dtype=promoteTypes(a.dtype,b.dtype);
        return arrayResult(arrayProduct(a,b,dtype,matmul),dtype,out,true,'dot');
    }
    function node(op, args, loopType, resolveOnly=false) {
        if (args.some(a => a.error)) return args.find(a => a.error);
        if (op==='in'||op==='not in'||args.some(a=>a.kind==='set')&&op!=='not') {
            try {
                if (op==='in'||op==='not in')return boolean(contains(args[0],args[1])===(op==='in'));
                return setOperator(op,...args);
            } catch (error) { return failure(error); }
        }
        if (op==='@') {try {return product(args[0],args[1],true);} catch(e) {return failure(e);}}
        if (op === 'not') {
            try { return {...constant(Number(!truth(args[0])),'scalar',true),dtype:'bool'}; }
            catch (e) { return failure(e); }
        }
        if(args.some(a=>a.kind==='flags')){
            if(op==='=='||op==='!=')return boolean(equalForMembership(...args)===(op==='=='));
            return failure('unsupported array flags operation');
        }
        if(args.some(a=>a.kind==='dtype')){
            if(op==='=='||op==='!=')return boolean(equalDtypes(...args)===(op==='=='));
            return failure('unsupported dtype operation');
        }
        if((op==='=='||op==='!=')&&(args.every(a=>a.kind==='string')||args.every(isSequence)))
            return boolean(equalForMembership(...args)===(op==='=='));
        if(args.some(a=>a.kind==='flatiter')){
            if(!args.some(a=>a.kind==='array')&&!['sin','cos','tan','sqrt','abs','mod','==','!=','<','>','<=','>='].includes(op))
                return failure('unsupported flat iterator operand');
            args=args.map(a=>a.kind==='flatiter'?sequenceArray(a):a);
        }
        if (args.some(a => isSequence(a))) {
            if (!grid || !(args.some(a=>a.kind==='array') || ['sin','cos','tan','sqrt','abs','mod'].includes(op)))
                return failure('non-numeric operand');
            try { args = args.map(a=>isSequence(a)?sequenceArray(a):a); }
            catch (e) { return failure(e); }
        }
        if (args.some(a => ['none','ellipsis','string','dict','generator'].includes(a.kind))) return failure('non-numeric operand');
        const array = args.some(a => a.kind === 'array');
        const kind = array ? 'array' : args.some(a => a.kind === 'numpy') || (!scalarValues && ['sin', 'cos', 'tan', 'sqrt', 'abs', 'mod'].includes(op)) ? 'numpy' : 'scalar';
        const integer = args.every(a=>a.integer) && exactIntegerOp(op) && !(op==='**' && args[1].value<0);
        const typed = kind!=='scalar';
        const operandType = typed ? loopType??operationType(args,op) :
            args.some(a=>isComplexType(a.dtype))?'complex128':integer?'int64':'float64';
        const compare = ['<','>','<=','>=','==','!='].includes(op);
        const complexOperand = isComplexType(operandType);
        const dtype = compare?'bool':op==='abs'?componentType(operandType):operandType;
        if (complexOperand && (!['+','-','*','/','**','neg','pos','abs','conj','sin','cos','tan','sqrt','==','!=','<','>','<=','>='].includes(op) ||
            !typed && ['<','>','<=','>='].includes(op) || scalarValues && ['sin','cos','tan','sqrt'].includes(op)))
            return failure('unsupported complex operation');
        const typedInt = typed && isIntegerType(dtype);
        const divmodPrecision = operandType === 'float16' || operandType === 'float32' ? Math.fround : undefined;
        if (typedInt && args.some(a=>a.kind==='scalar' && a.dtype==='int64' && !fitsInteger(a.value,dtype)))
            return failure('Python integer out of bounds for '+dtype);
        if (['&','|','^','~','<<','>>'].includes(op) && (isFloatType(operandType) || !typed && !integer))
            return failure('ufunc not supported for the input types');
        if (typed && operandType==='bool' && ['-','neg','pos'].includes(op))
            return failure('numpy boolean arithmetic is not supported for this operand');
        const calc = values => {
            let [a, b] = values;
            if (complexOperand)
                return complexOperation(op,operandType,castNumber(a,operandType),
                    values.length>1?castNumber(b,operandType):undefined,!typed);
            if (scalarValues && (['sin','cos','tan'].includes(op)&&!Number.isFinite(Number(a)) || op==='sqrt'&&a<0))
                throw new Error('math domain error');
            if ((typedInt || !typed && integer) && exactIntegerOp(op))
                return integerArithmetic(op,a,b,typed?dtype:undefined);
            if (isFloatType(operandType) && (typed || !compare)) {
                a=castNumber(a,operandType);
                if (values.length>1) b=castNumber(b,operandType);
            }
            let v;
            switch (op) {
                case '+': v = a + b; break;
                case '-': v = a - b; break;
                case '*': v = a*b; break;
                case '/': if (!array && kind === 'scalar' && b === 0) throw new Error('division by zero'); v = a / b; break;
                case '//': if (!typed && b===0) throw new Error('float floor division by zero'); v = floorDivideFloat(a,b,divmodPrecision); break;
                case '%': case 'mod': if (!typed && b===0) throw new Error('float modulo'); v = mod(a,b,divmodPrecision); break;
                case '**': if (!array && kind === 'scalar' && a === 0 && b < 0) throw new Error('0.0 cannot be raised to a negative power'); v = a ** b; break;
                case 'neg': v = -a; break;
                case 'pos': case 'conj': v = a; break;
                case 'sin': v = operandType==='float32' ? float32Trig(a) : Math.sin(a); break;
                case 'cos': v = operandType==='float32' ? float32Trig(a,true) : Math.cos(a); break;
                case 'tan': v = Math.tan(a); break;
                case 'sqrt': v = Math.sqrt(a); break;
                case 'abs': v = Math.abs(a); break;
                case '<': v = a < b ? 1 : 0; break;
                case '>': v = a > b ? 1 : 0; break;
                case '<=': v = a <= b ? 1 : 0; break;
                case '>=': v = a >= b ? 1 : 0; break;
                // At this point both operands are numeric. Loose equality
                // compares mixed BigInt/Number without rounding the integer.
                case '==': v = a == b ? 1 : 0; break;
                case '!=': v = a != b ? 1 : 0; break;
                case '&': v = a & b; break;
                case '|': v = a | b; break;
                case '^': v = a ^ b; break;
                case '~': v = dtype === 'bool' ? Number(!a) : ~a; break;
                default: throw new Error('invalid syntax');
            }
            return typed || compare ? castNumber(v,dtype) : v;
        };
        if(resolveOnly)return calc;
        if (!array) {
            try { return {...constant(calc(args.map(a => a.value)), kind, integer), dtype}; }
            catch (e) { return failure(e); }
        }
        if (grid) {
            try {
                const arrays = args.filter(a => a.kind === 'array');
                const shape = broadcastShape(arrays.map(a => a.shape));
                const read = args.map(a => a.kind !== 'array' ? () => a.value
                    : a.shape.length === shape.length && a.shape.every((n, i) => n === shape[i]) ? a.at
                    : index => a.at(projectIndex(index, a.shape)));
                return gridArray(shape, dtype, index => calc(read.map(get => get(index))), computedStrides(shape,arrays));
            } catch (e) { return failure(e); }
        }
        return {kind, dtype, get: (x, y) => calc(args.map(a => a.get(x, y)))};
    }
    const numericInt = value => {
        if (!value || value.kind === 'array' || !value.integer || !Number.isSafeInteger(value.value)) throw new Error('an integer is required');
        return value.value;
    };
    const intList = value => (isSequence(value) ? value.values : [value]).map(numericInt);
    const literalString = value => {
        if (value?.kind!=='string') throw new Error('a string literal is required');
        return value.value;
    };
    const memoryOrder = (argument, fallback='C') => argument===undefined||argument===none?fallback:literalString(argument).toUpperCase();
    const copyFlag = argument => {
        if(argument===undefined||argument===none)return null;
        if((argument.kind==='scalar'||argument.kind==='numpy')&&(argument.value===0||argument.value===1))
            return Boolean(argument.value);
        throw new Error('invalid copy option');
    };
    const methodArguments = (call, names) => {
        const {positional, keywords} = call;
        if (positional.length > names.length || [...keywords].some(([name]) => !names.includes(name) || names.indexOf(name) < positional.length))
            throw new Error('invalid ndarray arguments');
        return names.map((name, i) => positional[i] ?? keywords.get(name));
    };
    const optionalAxis = value => {
        if (value === undefined || value === none) return undefined;
        if (value.dtype === 'bool') throw new Error('an integer is required for the axis');
        return numericInt(value);
    };
    function integerInput(value) {
        if (!value) throw new Error('an integer or integer sequence is required');
        const array = sequenceArray(value);
        if (value.kind === 'array' && ((!isIntegerType(value.dtype) && value.dtype !== 'bool') || value.dtype === 'uint64'))
            throw new Error('cannot cast an array to native indices');
        return {...array, at: index => {
            const v = array.at(index);
            if (typeof v === 'bigint') {
                if (!fitsInteger(v, 'int64')) throw new Error('index is out of range');
                return v;
            }
            const n = Math.trunc(v);
            if (!Number.isFinite(n) || n < -(2 ** 63) || n >= 2 ** 63) throw new Error('index is out of range');
            return n;
        }};
    }
    function clipMode(argument) {
        const modes=['clip','wrap','raise'];
        const mode=argument===undefined||argument===none?'raise':argument.kind==='string'?argument.value:
            argument.dtype==='bool'?undefined:modes[numericInt(argument)];
        if(!modes.includes(mode))throw new Error('invalid clip mode');
        return mode;
    }

    function fillValue(argument,dtype) {
        let value;
        if(argument.kind==='array'&&argument.shape.length===0)value=argument.at([]);
        else if(argument===none){
            if(isIntegerType(dtype))throw new Error('cannot fill integer array with None');
            value=isComplexType(dtype)?complex(NaN,NaN):dtype==='bool'?0:NaN;
        }else if(argument.kind==='scalar'||argument.kind==='numpy')value=argument.value;
        else throw new Error('fill requires a scalar');
        if(isComplex(value)&&!isComplexType(dtype)&&dtype!=='bool'&&argument.kind==='scalar')
            throw new Error('cannot store a Python complex value in a real array');
        if(isIntegerType(dtype)&&argument.kind==='scalar'){
            if(argument.integer&&!fitsInteger(value,dtype))throw new Error('Python integer out of bounds');
            if(!isComplex(value)&&typeof value==='number'&&!Number.isFinite(value))
                throw new Error('cannot convert nonfinite value to integer');
        }
        return castNumber(value,dtype);
    }
    function pythonValue(value,dtype){
        const result=constant(value,'scalar',dtype==='bool'||isIntegerType(dtype));
        if(dtype==='bool')result.dtype=dtype;
        return result;
    }
    function toPythonList(array,index=[]){
        if(index.length===array.shape.length)return pythonValue(array.at(index),array.dtype);
        const values=Array.from({length:array.shape[index.length]},(_,i)=>toPythonList(array,[...index,i]));
        return {kind:'list',values};
    }
    function fieldType(argument){
        if(argument===undefined)throw new Error('dtype is required');
        if(argument.kind==='dtype')return argument;
        return byteDtype(argument===none?'float64':literalString(argument));
    }
    function equalDtypes(a,b){
        try {
            const left=fieldType(a),right=fieldType(b);
            return left.dtype===right.dtype&&left.little===right.little;
        } catch {return false;}
    }
    function ufuncDtype(argument){
        const {dtype,little}=fieldType(argument);
        if(!little)throw new Error('ufunc dtype must use native byte order');
        return dtype;
    }
    function dtypeMember(type,name,call){
        const {dtype,little,byteOrder}=type;
        const size=itemBytes(dtype), kind=dtype==='bool'?'b':dtype[0];
        if(call){
            if(name==='newbyteorder'&&!call.keywords.size&&call.positional.length<=1)
                return newByteOrder(type,call.positional.length?literalString(call.positional[0]):'S');
            return failure('unsupported dtype method');
        }
        if(name==='itemsize')return constant(size,'scalar',true);
        if(name==='alignment')return constant(itemBytes(componentType(dtype)),'scalar',true);
        if(name==='ndim')return constant(0,'scalar',true);
        if(name==='shape')return tuple([]);
        if(name==='isnative')return boolean(little);
        if(name==='hasobject')return boolean(false);
        // NumPy's name getter needs __import__, which the mask globals omit.
        const values={kind,byteorder:byteOrder,str:(byteOrder==='|'?'|':little?'<':'>')+kind+size};
        return Object.hasOwn(values,name)?constant(values[name],'string'):failure('unsupported dtype attribute');
    }
    function fieldOffset(argument){
        let value=argument;
        if(value?.kind==='array'&&!value.shape.length&&isIntegerType(value.dtype))
            value=dtypeNode(value.at([]),value.dtype);
        if(value?.kind==='numpy'&&value.dtype==='bool')throw new Error('an integer field offset is required');
        const offset=value===undefined?0:numericInt(value);
        if(offset< -2147483648||offset>2147483647)throw new Error('field offset out of range');
        return offset;
    }
    function fieldScalar(value,dtype){
        if(value.kind==='string'){
            if(dtype==='bool')return Number(Boolean(value.value));
            const s=value.value.trim();
            if(isIntegerType(dtype)&&/^[+-]?\d+(?:_\d+)*$/.test(s)){
                value=constant(compactInteger(BigInt(s.replaceAll('_',''))),'scalar',true);
            }else if(!isIntegerType(dtype)&&(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)||/^[+-]?(?:nan|inf(?:inity)?)$/i.test(s))){
                value=constant(/inf/i.test(s)?(s.startsWith('-')?-Infinity:Infinity):Number(s));
            }else throw new Error('invalid numeric field value');
        }
        if(value.kind==='scalar'&&isIntegerType(dtype)&&!value.integer&&typeof value.value==='number'&&
           Number.isFinite(value.value)&&!fitsInteger(Math.trunc(value.value),dtype))
            throw new Error('Python integer out of bounds');
        return fillValue(value,dtype);
    }
    function fieldInput(value,dtype,maxRank){
        if(value.kind==='array'&&value.shape){
            if(value.shape.length>maxRank)throw new Error('sequence exceeds the destination dimensions');
            return value;
        }
        if(!isSequence(value)){
            const sample=fieldScalar(value,dtype);
            const scalar=arrayNode([],dtype,()=>sample);
            if(value.dtype===dtype&&value.rawBytes)scalar.readBytes=()=>value.rawBytes.slice();
            return scalar;
        }
        if(maxRank<=0)throw new Error('sequence exceeds the destination dimensions');
        const children=value.values.map(item=>fieldInput(item,dtype,maxRank-1));
        if(!children.length)return arrayNode([0],dtype,()=>undefined);
        const tail=children[0].shape;
        if(children.some(item=>item.shape.length!==tail.length||item.shape.some((n,i)=>n!==tail[i])))
            throw new Error('inhomogeneous shape in sequence');
        return arrayNode([children.length,...tail],dtype,index=>children[index[0]].at(index.slice(1)));
    }
    function assignArray(target,source){
        arrayOutput(target);
        const drop=Math.max(0,source.shape.length-target.shape.length);
        const tail=source.shape.slice(drop), broadcast=broadcastShape([target.shape,tail]);
        if(source.shape.slice(0,drop).some(n=>n!==1)||broadcast.some((n,i)=>n!==target.shape[i]))
            throw new Error('field values could not be broadcast');
        // Snapshot aliased input before any byte of the destination changes.
        const prefix=Array(drop).fill(0);
        const position=index=>[...prefix,...projectIndex(index,tail)];
        const byteOrderChanges=(source.little??true)!==(target.little??true);
        const raw=source.dtype===target.dtype&&source.readBytes?
            index=>byteOrderChanges?swappedSample(source,position(index)):source.readBytes(position(index)):
            undefined;
        const visit=target.assignmentVisit&&(callback=>target.assignmentVisit(source,callback));
        writeArray(target,index=>source.at(position(index)),raw,visit);
    }

    function setItem(array,call){
        const {positional,keywords}=call;
        if(positional.length!==2||keywords.size)throw new Error('array assignment requires a positional index and value');
        arrayOutput(array);
        const [index,value]=positional;
        const keys=(index.kind==='tuple'?index.values:[index]).map(value=>{
            const key=arrayIndex(value);
            return key?.shape?.length===0&&isIntegerType(key.dtype)?Number(key.at([])):key;
        });
        const destination=wrapView(arrayView(array,keys,true),array.dtype);
        const advanced=keys.some(key=>Array.isArray(key?.shape));
        const mask=keys.length===1&&keys[0]?.dtype==='bool'&&keys[0].shape.length>0&&
            keys[0].shape.length===array.shape.length&&keys[0].shape.every((n,i)=>n===array.shape[i]);
        const maximumRank=mask?1:advanced?Infinity:destination.shape.length;
        const source=value.kind==='array'?value:fieldInput(value,array.dtype,maximumRank);
        const scalar=keys.length===array.shape.length&&keys.every(Number.isInteger);
        if(mask&&source.shape.length>1||scalar&&source.shape.length)throw new Error('invalid assignment value shape');
        assignArray(destination,source);
        return none;
    }
    function callArguments() {
        const positional = [], keywords = [], named = new Set();
        let unpacked = false, expandedKeywords = false;
        if (take(')')) return {positional, keywords, named, unpacked};
        for (;;) {
            if (take('**')) {
                keywords.push({value: parse(0)});
                unpacked = expandedKeywords = true;
            } else if (take('*')) {
                if (expandedKeywords) throw new Error('iterable expansion follows keyword expansion');
                positional.push({value: parse(0), spread: true});
                unpacked = true;
            } else if (tokens[pos + 1] === '=') {
                const name = identifier();
                expect('=');
                if (named.has(name)) throw new Error('repeated keyword argument');
                named.add(name);
                keywords.push({name, value: parse(0)});
            } else {
                if (keywords.length) throw new Error('positional argument follows keyword argument');
                const value=parse(0);
                if(!positional.length&&take('for')){
                    positional.push({value:comprehension(value,')','generator')});
                    return {positional,keywords,named,unpacked};
                }
                positional.push({value});
            }
            if (!take(',')) { expect(')'); break; }
            if (take(')')) break;
        }
        return {positional, keywords, named, unpacked};
    }
    function evaluateCall(call) {
        if (!call) return null;
        const positional = [], keywords = new Map();
        // CPython keeps a single starred iterable as-is until calling the
        // function. A mixed positional list is assembled before keywords.
        // A keyword expression may write through an aliased NumPy view.
        const deferred = call.positional.length===1&&call.positional[0].spread?
            read(call.positional[0].value):null;
        if(!deferred){
            for (const {value, spread} of call.positional) {
                const arg = read(value);
                if (spread) for (const item of iterate(arg)) positional.push(item);
                else positional.push(arg);
            }
        }
        const assign = (name, value) => {
            if (keywords.has(name)) throw new Error('multiple values for keyword '+name);
            keywords.set(name, value);
        };
        for (const {name, value} of call.keywords) {
            const arg = read(value);
            if (name !== undefined) assign(name, arg);
            else for (const {key, value:item} of mapping(arg)) assign(stringKey(key), item);
        }
        if(deferred)for(const item of iterate(deferred))positional.push(item);
        return {positional, keywords};
    }
    function indexArgument() {
        if (take('...')) return ()=>'ellipsis';
        const value = tokens[pos] === ':' ? undefined : parse(0);
        if (!take(':')) return value;
        const stop = [':', ',', ']'].includes(tokens[pos]) ? undefined : parse(0);
        const step = take(':') && ![',', ']'].includes(tokens[pos]) ? parse(0) : undefined;
        const bound = evaluate => {
            const value=evaluate && read(evaluate);
            return value===undefined||value===none?undefined:numericInt(value);
        };
        return ()=>({kind:'slice-key',start:bound(value),stop:bound(stop),step:bound(step)});
    }
    function arrayIndex(value) {
        if (typeof value === 'string') return value;
        if (value === none) return 'newaxis';
        if (value?.kind==='ellipsis') return 'ellipsis';
        if (value?.error) throw value.error;
        if (value?.kind==='slice-key' || value?.kind==='array' && value.shape) return value;
        if (value && isSequence(value)) return sequenceArray(value,true);
        if (value?.dtype==='bool') return arrayNode([],'bool',()=>value.value);
        return numericInt(value);
    }

    function flatIndexKey(value) {
        if(value==='ellipsis')return {kind:'slice-key'};
        if(value.kind==='tuple'){
            if(value.values.length>1)throw new Error('too many indices for flat iterator');
            value=value.values[0]??{kind:'ellipsis'};
        }
        if(value.kind==='ellipsis')return {kind:'slice-key'};
        if(value.kind==='slice-key'||value.kind==='array'&&value.shape)return value;
        if(value.dtype==='bool'){
            if(value.kind==='numpy')throw new Error('invalid NumPy boolean flat index');
            return {kind:'boolean',value:Boolean(value.value)};
        }
        if(isSequence(value)){
            const indices=sequenceArray(value,true);
            if(indices.dtype==='bool')throw new Error('invalid boolean sequence flat index');
            return {...indices,dtype:'int64',at:index=>castNumber(realPart(indices.at(index)),'int64')};
        }
        if(value.kind==='string'&&/^[+-]?\d(?:_?\d)*$/.test(value.value.trim()))
            return {kind:'integer',value:BigInt(value.value.trim().replaceAll('_',''))};
        if(isNumeric(value)&&!isComplex(value.value))return {kind:'integer',value:value.value};
        throw new Error('invalid flat iterator index');
    }

    function nextFlat(iterator) {
        if(iterator.index>=iterator.size)return {done:true};
        const view=arrayView(iterator.view,[iterator.index++]);
        return {done:false,value:wrapView(view,iterator.view.dtype,true)};
    }

    function flatMember(iterator,name,call) {
        const dtype=iterator.view.dtype;
        if(!call){
            if(name==='base')return iterator.base;
            if(name==='index')return constant(iterator.index,'scalar',true);
            if(name==='coords')return tuple(flatCoordinates(iterator).map(n=>constant(n,'scalar',true)));
            return failure('flat iterator attribute is not available');
        }
        const {positional:p,keywords}=call;
        if(!keywords.size){
            if(!p.length&&name==='__iter__')return iterator;
            if(!p.length&&name==='__next__'){
                const next=nextFlat(iterator);
                return next.done?failure('StopIteration'):next.value;
            }
            if(!p.length&&name==='copy')return wrapView(copyFlat(iterator),dtype);
            if(p.length===1&&name==='__getitem__')return wrapView(copyFlat(iterator,flatIndexKey(p[0])),dtype,true);
            if(p.length===2&&name==='__setitem__'){
                writeFlat(iterator,flatIndexKey(p[0]),scalar=>p[1].kind==='flatiter'
                    ? sequenceArray(p[1]):fieldInput(p[1],dtype,scalar?0:Infinity));
                return none;
            }
        }
        return failure('invalid flat iterator arguments');
    }
    function arrayOutput(out) {
        if(out===undefined||out===none)return null;
        if(out.kind!=='array'||!out.shape||!out.put||out.readOnly)throw new Error('output array is not writable');
        return out;
    }

    function arrayResult(view,dtype,out,scalar=false,policy='cast') {
        const target=arrayOutput(out);
        if(!target)return wrapView(view,dtype,scalar);
        if(target.shape.length!==view.shape.length||target.shape.some((n,i)=>n!==view.shape[i]))
            throw new Error('invalid output shape');
        if(policy==='dot'&&(target.dtype!==dtype||!isContiguous(target,'C')))
            throw new Error('dot output requires the result dtype and a C-contiguous array');
        // Gather and index methods open the output as a writeback array
        // of the result dtype. The incoming conversion must be safe.
        if(policy==='writeback'&&promoteTypes(target.dtype,dtype)!==dtype)
            throw new Error('cannot safely cast the output array to the result type');
        writeArray(target,view.at);
        return target;
    }

    function ufuncOutput(out) {
        if(out?.kind==='tuple'){
            if(out.values.length!==1)throw new Error('invalid output tuple');
            [out]=out.values;
        }
        return arrayOutput(out);
    }

    function whereMask(where) {
        if(where?.kind==='array'&&where.dtype!=='bool')throw new Error('cannot cast where mask to bool');
        return where&&(where.kind==='array'||isSequence(where))?sequenceArray(where):null;
    }

    function ufunc(op,args,options,outArgument) {
        if(!options.size&&outArgument===undefined)return node(op,args);
        if(!grid||[...options.keys()].some(key=>!['out','where','dtype','casting'].includes(key)))
            return failure('unsupported ufunc arguments');
        if(options.has('out')&&outArgument!==undefined)throw new Error('output specified twice');
        const target=ufuncOutput(options.get('out')??outArgument);
        const casting=options.has('casting')?literalString(options.get('casting')):'same_kind';
        if(!['no','equiv','safe','same_kind','unsafe'].includes(casting))throw new Error('invalid casting rule');
        args=args.map(a=>isSequence(a)?sequenceArray(a):a);
        if(args.some(a=>!['array','scalar','numpy'].includes(a.kind)))throw new Error('non-numeric operand');
        const inferred=operationType(args,op),requested=options.get('dtype');
        const explicit=requested!==undefined&&requested!==none?ufuncDtype(requested):null;
        let loop=explicit??inferred;
        if(op==='abs'&&explicit&&isComplexType(inferred)){
            // Absolute has complex-input loops with real output dtypes.
            if(explicit==='float32')loop='complex64';
            else if(explicit==='float64')loop='complex128';
        }
        if(transcendental.has(op)&&!isFloatType(loop)&&!isComplexType(loop)||
            op==='mod'&&(loop==='bool'||isComplexType(loop))||
            op==='abs'&&explicit&&componentType(loop)!==explicit)
            throw new Error('no matching ufunc loop');
        if((explicit||casting!=='same_kind')&&args.some(a=>!canCastType(a.dtype,loop,casting)))
            throw new Error('cannot cast ufunc input');

        const where=options.get('where');
        const mask=whereMask(where);
        const masked=where!==undefined;
        const enabled=mask?index=>nonzero(mask.at(projectIndex(index,mask.shape))):
            ()=>(!masked||truth(where));
        const result=node(op,args,loop);
        if(result.error)throw result.error;
        const shape=broadcastShape([result.shape??[],target?.shape??[],mask?.shape??[]]);
        const readValue=result.shape?index=>result.at(projectIndex(index,result.shape)):()=>result.value;
        if(target){
            if(shape.length!==target.shape.length||shape.some((n,i)=>n!==target.shape[i]))
                throw new Error('invalid ufunc output shape');
            if(!canCastType(result.dtype,target.dtype,casting))throw new Error('cannot cast ufunc output');
            writeArray(target,index=>enabled(index)?readValue(index):target.at(index));
            return target;
        }
        if(!masked)return result;
        // NumPy leaves false positions of a fresh output uninitialized.
        // Keep the computed positions, using zero for unspecified bytes.
        return wrapView({shape,at:index=>enabled(index)?readValue(index):0},result.dtype,true);
    }

    function ufuncMethod(op,name,call) {
        if(!call)throw new Error('ufunc method requires a call');
        if(name==='at'){
            const values=call.positional, count=op==='mod'?3:2;
            if(call.keywords.size||values.length!==count)throw new Error('invalid ufunc at arguments');
            const [target,indices,rhs]=values;
            if(target.kind!=='array'||!target.put||target.readOnly)throw new Error('output array is not writable');
            const keys=(indices.kind==='tuple'?indices.values:[indices]).map(arrayIndex);
            const right=rhs&&sequenceArray(rhs);
            const input=rhs&&isSequence(rhs)?right:rhs;
            const calc=node(op,input?[target,input]:[target],undefined,true);
            if(calc.error)throw calc.error;
            updateIndexed(target,keys,right,(a,b)=>calc(input?[a,b]:[a]));
            return none;
        }
        if(op!=='mod')throw new Error('this ufunc method requires a binary function');
        // The bundled NumPy's outer method faults in the original app's
        // empty-builtins evaluator. The browser reports a masked error.
        if(name==='outer')throw new Error('outer unavailable in the original evaluator');
        const segmented=name==='reduceat';
        const names=name==='reduce'?['array','axis','dtype','out','keepdims','initial','where']:
            segmented?['array','indices','axis','dtype','out']:
            name==='accumulate'?['array','axis','dtype','out']:null;
        if(!names)throw new Error('unsupported ufunc method');
        const [input,...args]=methodArguments(call,names);
        const indexArgument=segmented?args.shift():null;
        const [axis,dtype,out,keep,initial,where]=args;
        if(!input)throw new Error('an input array is required');
        const array=sequenceArray(input),dest=ufuncOutput(out);
        // The archived evaluator returned the zero-mask fallback for
        // reduceat with a supplied array, including contiguous outputs.
        if(segmented&&dest)throw new Error('reduceat output unavailable in the original evaluator');
        const base=operationType([array],op);
        const type=dtype!==undefined&&dtype!==none?ufuncDtype(dtype):
            dest?promoteTypes(base,dest.dtype):base;
        if(type==='bool'||isComplexType(type))throw new Error('no matching ufunc loop');
        const apply=isIntegerType(type)?(a,b)=>integerArithmetic('mod',a,b,type):(a,b)=>castNumber(mod(a,b),type);
        if(name==='reduce'){
            const axes=axis===none?null:axis===undefined?[0]:
                axis.kind==='tuple'?axis.values.map(optionalAxis):[optionalAxis(axis)];
            const seed=initial===undefined||initial===none?undefined:
                initial.kind==='array'&&initial.shape.length===0?castNumber(initial.at([]),type):
                initial.kind==='scalar'||initial.kind==='numpy'?castNumber(initial.value,type):undefined;
            if(initial!==undefined&&initial!==none&&seed===undefined)throw new Error('invalid initial value');
            const mask=whereMask(where);
            if(mask){
                const shape=broadcastShape([array.shape,mask.shape]);
                if(shape.length!==array.shape.length||shape.some((n,i)=>n!==array.shape[i]))
                    throw new Error('reduction mask could not be broadcast');
            }
            const enabled=mask?index=>nonzero(mask.at(projectIndex(index,mask.shape))):
                where===undefined||where.kind==='scalar'&&where.dtype==='bool'&&where.value?null:()=>truth(where);
            return arrayResult(reduceBinary(array,type,apply,{axes,keepdims:keep===undefined?false:truth(keep),initial:seed,enabled}),type,dest??undefined,true);
        }
        const segments=segmented?integerInput(indexArgument):null;
        if(segments&&segments.shape.length!==1)throw new Error('reduceat indices must be one-dimensional');
        if(axis===none&&array.shape.length!==1)throw new Error('this scan requires a single axis');
        const dimension=axis===undefined||axis===none?0:optionalAxis(axis);
        return arrayResult(scanBinary(array,type,apply,dimension,segments),type,dest??undefined);
    }

    function reductionDtype(input,dtype,out) {
        if(dtype!==undefined&&dtype!==none)return fieldType(dtype).dtype;
        const target=arrayOutput(out);
        // A supplied output participates in loop resolution. Default
        // integer widening applies only when neither dtype nor out is set.
        return target?promoteTypes(input,target.dtype):accumulationType(input);
    }

    function roundTo(source, decimals, out) {
        arrayOutput(out);
        const input=source.shape??[];
        if(shapeSize(input)!==shapeSize(out.shape))throw new Error('invalid output shape');
        const assignment=isComplexType(source.dtype)||isIntegerType(source.dtype)&&decimals>=0;
        const drop=assignment?Math.max(0,input.length-out.shape.length):0;
        const expanded=input.slice(0,drop);
        if(expanded.some(size=>size!==1))throw new Error('invalid output shape');
        const shape=input.slice(drop), broadcast=broadcastShape([shape,out.shape]);
        if(broadcast.length!==out.shape.length||broadcast.some((n,i)=>n!==out.shape[i]))
            throw new Error('invalid output shape');
        const apply=roundingInto(source.dtype,decimals,out.dtype);
        writeArray(out,index=>apply(source.shape
            ? source.at([...expanded.map(()=>0),...projectIndex(index,shape)]) : source.value));
        return out;
    }
    function updateSet(table, value) {
        if (value.kind==='set') table.merge(value.table);
        else {
            if (value.kind==='dict') table.reserve(value.values.size);
            for (const item of iterate(value)) table.add(item);
        }
    }
    function intersectSet(table, value) {
        if (value.kind==='set') return table.intersect(value.table);
        const result=new PythonSet(dictKey);
        for (const item of iterate(value)) {
            if (!table.has(item)) continue;
            result.add(item);
            if (result.size===table.size) break;
        }
        return result;
    }
    function subtractFromSet(table, value) {
        if (value.kind==='set') table.subtractInPlace(value.table);
        else {
            for (const item of iterate(value)) table.discard(item);
            table.compactDeleted();
        }
    }
    function setMember(table, name, call) {
        if (!call||call.keywords.size) throw new Error('invalid set arguments');
        const items=call.positional;
        const requireCount=count=>{
            if (items.length!==count) throw new Error('invalid set arguments');
        };
        switch (name) {
            case 'add':requireCount(1);table.add(items[0]);return none;
            case 'discard':requireCount(1);if(items[0].kind!=='set')table.discard(items[0]);return none;
            case 'remove':
                requireCount(1);
                if(items[0].kind==='set'||!table.discard(items[0]))throw new Error('set key not found');
                return none;
            case 'clear':requireCount(0);table.clear();return none;
            case 'pop':requireCount(0);return table.pop();
            case 'copy':requireCount(0);return setValue(table.copy());
            case 'update':for(const item of items)updateSet(table,item);return none;
            case 'union':{
                const result=table.copy();
                for(const item of items)updateSet(result,item);
                return setValue(result);
            }
            case 'intersection':case 'intersection_update':{
                let result=table;
                for(const item of items)result=intersectSet(result,item);
                if(name==='intersection_update'){
                    if(items.length)table.replaceEntries(result);
                    return none;
                }
                return setValue(items.length?result:table.copy());
            }
            case 'difference':{
                const first=items[0];
                let result;
                if(first?.kind==='set')result=table.subtract(first.table);
                else if(first?.kind==='dict'){
                    const keys=new PythonSet(dictKey);
                    updateSet(keys,first);
                    result=table.subtract(keys);
                }else {
                    result=table.copy();
                    if(first)subtractFromSet(result,first);
                }
                for(const source of items.slice(1))subtractFromSet(result,source);
                return setValue(result);
            }
            case 'difference_update':
                for(const item of items)subtractFromSet(table,item);
                return none;
            case 'symmetric_difference':{
                requireCount(1);
                if(items[0].kind==='set')return setValue(table.symmetricDifference(items[0].table));
                const result=new PythonSet(dictKey);
                updateSet(result,items[0]);
                result.symmetricDifferenceInPlace(table);
                return setValue(result);
            }
            case 'symmetric_difference_update':{
                requireCount(1);
                const [other]=items;
                if(other.kind==='set')table.symmetricDifferenceInPlace(other.table);
                else if(other.kind==='dict')for(const item of iterate(other))table.toggle(item);
                else {
                    const keys=new PythonSet(dictKey);
                    updateSet(keys,other);
                    table.symmetricDifferenceInPlace(keys);
                }
                return none;
            }
            case 'issubset':
                requireCount(1);
                return boolean(items[0].kind==='set'?table.isSubsetOf(items[0].table):
                    intersectSet(table,items[0]).size===table.size);
            case 'issuperset':
                requireCount(1);
                for(const item of iterate(items[0]))if(!table.has(item))return boolean(false);
                return boolean(true);
            case 'isdisjoint':
                requireCount(1);
                for(const item of iterate(items[0]))if(table.has(item))return boolean(false);
                return boolean(true);
            default:throw new Error('set attribute is not available');
        }
    }
    function flagValue(flags,name) {
        const value=readFlag(flags.bits,name);
        return name==='num'?constant(value,'scalar',true):boolean(value);
    }

    function flagsMember(flags,name,call) {
        if(!call)return flagValue(flags,name);
        if(call.keywords.size)throw new Error('flags methods require positional arguments');
        if(name==='__getitem__'){
            const [key]=methodArguments(call,['key']);
            return flagValue(flags,flagName(stringKey(key)));
        }
        if(name==='__setitem__'){
            const [key,value]=methodArguments(call,['key','value']);
            const field=flagName(stringKey(key));
            const parameter={writeable:'write',aligned:'align',writebackifcopy:'uic'}[field];
            if(!parameter||value===undefined)throw new Error('array flag is not writable');
            setArrayFlags(flags.array,{[parameter]:truth(value)});
            return none;
        }
        throw new Error('flags attribute is not available');
    }

    function member(a, name, call) {
        if (a.error) return a;
        if(a.kind==='flags'){
            try{return flagsMember(a,name,call);}
            catch(error){return failure(error);}
        }
        if(a.kind==='dtype'){
            try{return dtypeMember(a,name,call);}
            catch(error){return failure(error);}
        }
        if(!call&&(a.kind==='numpy'||a.kind==='array'&&a.shape)){
            if(name==='flags')return {kind:'flags',array:a,bits:snapshotFlags(a)};
            const {dtype,shape=[],little=true,byteOrder=defaultByteOrder(dtype,little)}=a;
            if(name==='dtype')return {kind:'dtype',dtype,little,byteOrder};
            if(name==='itemsize')return constant(itemBytes(dtype),'scalar',true);
            if(name==='nbytes')return constant(itemBytes(dtype)*shapeSize(shape),'scalar',true);
            if(name==='strides')return tuple((a.shape?stridesOf(a):[]).map(n=>constant(n*itemBytes(dtype),'scalar',true)));
        }
        if(a.kind==='flatiter'){
            try{return flatMember(a,name,call);}
            catch(error){return failure(error);}
        }
        if(a.kind==='set'){
            try{return setMember(a.table,name,call);}
            catch(error){return failure(error);}
        }
        if(a.kind==='dict'){
            if(name!=='get'||!call||call.keywords.size||![1,2].includes(call.positional.length))
                return failure('dictionary attribute is not available');
            const [key,fallback=none]=call.positional;
            return a.values.get(dictKey(key))?.value??fallback;
        }
        if(a.kind==='ufunc'){
            if(!grid)return failure('function attribute is not available');
            try{return ufuncMethod(a.name,name,call);}
            catch(error){return failure(error);}
        }
        if(call&&(name==='getfield'||name==='tolist')&&(a.kind==='numpy'||a.kind==='array'&&a.shape))try{
            if(name==='tolist'){
                methodArguments(call,[]);
                return a.kind==='numpy'?pythonValue(a.value,a.dtype):toPythonList(a);
            }
            const [argument,offset]=methodArguments(call,['dtype','offset']);
            const {dtype,little,byteOrder}=fieldType(argument);
            if(a.kind==='array')return wrapView(fieldView(a,dtype,little,fieldOffset(offset),byteOrder),dtype);
            const scalar=arrayNode([],a.dtype,()=>a.value);
            if(a.rawBytes)scalar.readBytes=()=>a.rawBytes.slice();
            return wrapView(fieldView(scalar,dtype,little,fieldOffset(offset)),dtype,true);
        }catch(e){return failure(e);}
        if (name==='round' && call && (a.kind==='numpy' || a.kind==='array' && a.shape)) try {
            const [argument,out] = methodArguments(call,['decimals','out']);
            let places=argument;
            if (places?.kind==='array' && !places.shape?.length && isIntegerType(places.dtype))
                places=dtypeNode(places.at([]),places.dtype);
            if (places?.kind==='numpy' && places.dtype==='bool') throw new Error('an integer is required');
            const decimals=places===undefined ? 0 : numericInt(places);
            if (decimals < -2147483648 || decimals > 2147483647) throw new Error('decimal count is out of range');
            if(out!==undefined&&out!==none)return roundTo(a,decimals,out);
            const {dtype,apply}=decimalRound(a.dtype,decimals);
            if (a.kind==='numpy') return dtypeNode(apply(a.value),dtype);
            const order=isComplexType(a.dtype)||decimals===0||isIntegerType(a.dtype)&&decimals>=0?'K':'A';
            return wrapView({shape:a.shape,strides:copyStrides(a,order),at:index=>apply(a.at(index))},dtype,true);
        } catch (e) { return failure(e); }
        const conjugate = call && (name==='conjugate'||name==='conj'&&a.kind!=='scalar');
        const component = !call && (name==='real'||name==='imag');
        if ((conjugate||component)&&(a.kind==='array'||isNumeric(a))) {
            const complexType=isComplexType(a.dtype);
            if(conjugate){
                const [out]=call.positional;
                if(call.keywords.size||call.positional.length>(a.kind==='scalar'?0:1))
                    return failure('invalid conjugate arguments');
                if(out!==undefined&&out!==none){
                    if(out.kind!=='array'||!out.shape)return failure('conjugate output must be an array');
                    // The real-array copy path can discard leading unit axes.
                    const leading=a.shape&&!complexType?a.shape.slice(0,Math.max(0,a.shape.length-out.shape.length)):[];
                    const source=leading.length&&leading.every(n=>n===1)
                        ? arrayNode(a.shape.slice(leading.length),a.dtype,index=>a.at([...leading.map(()=>0),...index])) : a;
                    try{return ufunc('conj',[source],call.keywords,out);}
                    catch(error){return failure(error);}
                }
            }
            const dtype=conjugate?a.dtype:componentType(a.dtype);
            const read=conjugate?value=>complexOperation('conj',a.dtype,value):name==='real'?realPart:imagPart;
            if(a.kind==='array'){
                if(!complexType){
                    if(name!=='imag')return a;
                    // This is a separate read-only array, in F order only
                    // when the source is F-contiguous and not C-contiguous.
                    if(!a.shape)return {kind:'array',dtype,get:()=>0};
                    const zero=new Uint8Array(itemBytes(dtype));
                    if(mutable)return {...ownedArray(a.shape,dtype,()=>0,copyStrides(a,'A'),a.little),
                        kind:'array',dtype,byteOrder:a.byteOrder,readOnly:true};
                    return {...arrayNode(a.shape,dtype,()=>0,copyStrides(a,'A')),
                        little:a.little??true,readOnly:true,readBytes:()=>zero.slice()};
                }
                if(!a.shape)return {kind:'array',dtype,get:(x,y)=>read(a.get(x,y))};
                if(conjugate)return gridArray(a.shape,dtype,index=>read(a.at(index)),copyStrides(a,'K'));
                const view=fieldView(a,dtype,a.little??true,name==='real'?0:itemBytes(dtype));
                view.at=index=>read(a.at(index));
                return wrapView(view,dtype);
            }
            if(complexType){
                const value=read(a.value);
                return a.kind==='numpy'?dtypeNode(value,dtype):constant(value);
            }
            if(a.kind==='numpy')return name==='imag'?dtypeNode(0,dtype):a;
            if(a.dtype==='bool')return constant(name==='imag'?0:Number(a.value),'scalar',true);
            return name==='imag'?constant(0,'scalar',a.integer):a;
        }
        if (a.kind !== 'array' || !a.shape) return failure('attribute is not available');
        try {
            if (!call) {
                if (name === 'shape') return tuple(a.shape.map(n => constant(n, 'scalar', true)));
                if (name === 'size') return constant(shapeSize(a.shape), 'scalar', true);
                if (name === 'ndim') return constant(a.shape.length, 'scalar', true);
                if (name === 'T') return wrapView(transpose(a, []), a.dtype);
                if (name === 'flat') return flatIterator(a);
            } else {
                const {positional: p, keywords: kw} = call;
                if(name==='__setitem__')return setItem(a,call);
                if(name==='setflags'){
                    const [write,align,uic]=methodArguments(call,['write','align','uic']);
                    const flag=value=>value===undefined||value===none?undefined:truth(value);
                    setArrayFlags(a,{write:flag(write),align:flag(align),uic:flag(uic)});
                    return none;
                }
                if(name==='fill'){
                    if(p.length!==1||kw.size)throw new Error('fill requires one positional argument');
                    arrayOutput(a);
                    fillArray(a,fillValue(p[0],a.dtype));
                    return none;
                }
                if(name==='put'){
                    const [indices,values,mode]=methodArguments(call,['indices','values','mode']);
                    if(!indices||!values)throw new Error('put requires indices and values');
                    arrayOutput(a);
                    putElements(a,integerInput(indices),sequenceArray(values),clipMode(mode));
                    return none;
                }
                if(name==='sort'||name==='argsort'){
                    if(p.length>3)throw new Error('stable is keyword-only');
                    const [axis,kind,order,stable]=methodArguments(call,['axis','kind','order','stable']);
                    if(order!==undefined&&order!==none)throw new Error('array has no structured fields');
                    const explicit=kind!==undefined&&kind!==none;
                    if(explicit&&stable!==undefined&&stable!==none)throw new Error('kind and stable cannot both be given');
                    const modes={q:'quicksort',h:'heapsort',m:'stable',s:'stable'};
                    const method=explicit?modes[literalString(kind)[0]?.toLowerCase()]:
                        stable!==undefined&&truth(stable)?'stable':'quicksort';
                    if(!method)throw new Error('invalid sorting kind');
                    const dimension=axis===undefined?-1:optionalAxis(axis);
                    if(name==='argsort'){
                        const flattenScalar=!a.shape.length&&(dimension===-1||dimension===0);
                        return wrapView(sortArray(a,flattenScalar?undefined:dimension,method,true),'int64');
                    }
                    if(dimension===undefined)throw new Error('sort requires an integer axis');
                    arrayOutput(a);
                    writeArray(a,sortArray(a,dimension,method,false).at);
                    return none;
                }
                if(name==='partition'||name==='argpartition'){
                    const [kth,axis,kind,order]=methodArguments(call,['kth','axis','kind','order']);
                    if(!kth)throw new Error('partition requires kth');
                    if(kind!==undefined&&literalString(kind)!=='introselect')throw new Error('invalid partition kind');
                    if(order!==undefined&&order!==none)throw new Error('array has no structured fields');
                    const kths=sequenceArray(kth);
                    if(!isIntegerType(kths.dtype)||kths.shape.length>1)throw new Error('partition indices must be scalar or one-dimensional integers');
                    const positions=Array.from({length:shapeSize(kths.shape)},(_,i)=>
                        BigInt.asIntN(64,BigInt(kths.at(kths.shape.length?[i]:[]))));
                    const dimension=axis===undefined?-1:optionalAxis(axis);
                    if(name==='argpartition'){
                        const flattenScalar=!a.shape.length&&(dimension===-1||dimension===0);
                        return wrapView(partitionArray(a,flattenScalar?undefined:dimension,positions,true),'int64');
                    }
                    if(dimension===undefined)throw new Error('partition requires an integer axis');
                    arrayOutput(a);
                    writeArray(a,partitionArray(a,dimension,positions,false).at);
                    return none;
                }
                if (name === 'transpose' && !kw.size) {
                    const order = p.length === 1 && p[0] === none ? []
                        : p.length === 1 && isSequence(p[0]) ? intList(p[0]) : p.map(numericInt);
                    return wrapView(transpose(a, order), a.dtype);
                }
                if (name === 'reshape' && p.length && [...kw.keys()].every(key=>key==='order'||key==='copy')) {
                    const dims = p.length === 1 && isSequence(p[0]) ? intList(p[0]) : p.map(numericInt);
                    return wrapView(reshape(a,dims,memoryOrder(kw.get('order')),copyFlag(kw.get('copy'))),a.dtype);
                }
                if (name==='astype') {
                    const [argument,layout,rule,subok,copy]=methodArguments(call,['dtype','order','casting','subok','copy']);
                    const {dtype,little,byteOrder}=fieldType(argument);
                    const order=memoryOrder(layout,'K');
                    const casting=rule===undefined?'unsafe':literalString(rule);
                    if(!['no','equiv','safe','same_kind','unsafe'].includes(casting))throw new Error('invalid casting rule');
                    if(subok!==undefined){
                        // The evaluator exposes base ndarrays. NumPy still
                        // validates subok as an integer argument.
                        const flag=subok.kind==='array'&&!subok.shape.length&&isIntegerType(subok.dtype)
                            ? dtypeNode(subok.at([]),subok.dtype) : subok;
                        if(flag.kind==='numpy'&&flag.dtype==='bool')throw new Error('an integer is required for subok');
                        const value=numericInt(flag);
                        if(value < -2147483648 || value > 2147483647)throw new Error('subok is out of range');
                    }
                    const shouldCopy=copy===undefined||truth(copy);
                    const swap=little!==(a.little??true);
                    if(!canCastType(a.dtype,dtype,casting)||casting==='no'&&swap)
                        throw new Error('cannot cast array under the requested casting rule');
                    if(!shouldCopy&&dtype===a.dtype&&!swap&&(order==='K'||
                        (order==='C'||order==='A')&&isContiguous(a,'C')||
                        (order==='F'||order==='A')&&isContiguous(a,'F')))return a;
                    const strides=copyStrides(a,order);
                    if(dtype===a.dtype&&(swap||a.hasRawBytes?.()))
                        return wrapView(copyRawArray(a,strides,swap,little,byteOrder??defaultByteOrder(dtype,little)),dtype);
                    const read=index=>castNumber(a.at(index),dtype);
                    if(!little)return wrapView({...ownedArray(a.shape,dtype,read,strides,little),byteOrder},dtype);
                    return gridArray(a.shape,dtype,read,strides,byteOrder);
                }
                if(name==='view'){
                    const [argument]=methodArguments(call,['dtype']);
                    const {dtype,little=true,byteOrder}=argument===undefined?a:fieldType(argument);
                    return wrapView(viewBytes(a,dtype,little,byteOrder),dtype);
                }
                if(name==='setfield'){
                    const [value,argument,offset]=methodArguments(call,['value','dtype','offset']);
                    if(value===undefined)throw new Error('field value is required');
                    const {dtype,little}=fieldType(argument);
                    const target=wrapView(fieldView(a,dtype,little,fieldOffset(offset)),dtype);
                    const source=value.kind==='array'?value:fieldInput(value,dtype,target.shape.length);
                    assignArray(target,source);
                    return none;
                }
                if(name==='byteswap'){
                    const [inplace]=methodArguments(call,['inplace']);
                    return inplace!==undefined&&truth(inplace)?byteSwap(a,true):wrapView(byteSwap(a,false),a.dtype);
                }
                if (name==='copy') {
                    const [argument]=methodArguments(call,['order']);
                    const order=memoryOrder(argument);
                    const strides=copyStrides(a,order);
                    if(a.shape.includes(0))strides.fill(0);
                    if(a.hasRawBytes?.())return wrapView(copyRawArray(a,strides),a.dtype);
                    return gridArray(a.shape,a.dtype,a.at,strides,a.byteOrder);
                }
                if (name==='ravel' || name==='flatten') {
                    const [argument]=methodArguments(call,['order']);
                    return wrapView(flatten(a,memoryOrder(argument),name==='ravel'),a.dtype);
                }
                if (name==='swapaxes' && p.length===2 && !kw.size)
                    return wrapView(swapAxes(a,...p.map(numericInt)),a.dtype);
                if (name==='squeeze' && p.length+kw.size<=1 && [...kw.keys()].every(key=>key==='axis')) {
                    const axis=p[0] ?? kw.get('axis');
                    const axes=axis===undefined||axis===none?undefined:intList(axis);
                    return wrapView(squeeze(a,axes),a.dtype);
                }
                if (name==='diagonal') {
                    const [offset, first, second] = methodArguments(call, ['offset','axis1','axis2']);
                    const args = [offset, first, second].map((value, i) => value === undefined ? [0,0,1][i] : numericInt(value));
                    if (args.some(n => n < -2147483648 || n > 2147483647)) throw new Error('diagonal argument out of range');
                    return wrapView(diagonal(a, ...args), a.dtype);
                }
                if (name==='repeat') {
                    const [counts, axis] = methodArguments(call, ['repeats','axis']);
                    return wrapView(repeat(a, integerInput(counts), optionalAxis(axis)), a.dtype);
                }
                if (name==='choose') {
                    const [choices,out,mode] = methodArguments(call,['choices','out','mode']);
                    if (!choices) throw new Error('choose requires choices');
                    let options;
                    if (isSequence(choices)) options=choices.values.map(item=>sequenceArray(item));
                    else if (choices.kind==='array' && choices.shape?.length) {
                        const shape=choices.shape.slice(1);
                        options=Array.from({length:choices.shape[0]},(_,n)=>
                            arrayNode(shape,choices.dtype,index=>choices.at([n,...index])));
                    } else throw new Error('choices must be a sequence');
                    const dtype=options.map(item=>item.dtype).reduce(promoteTypes,'bool');
                    return arrayResult(chooseArray(integerInput(a),options,clipMode(mode),dtype),dtype,out,true);
                }
                if (name==='take') {
                    const [indices, axis, out, mode] = methodArguments(call, ['indices','axis','out','mode']);
                    return arrayResult(takeAxis(a,integerInput(indices),optionalAxis(axis),clipMode(mode)),a.dtype,out,true,'writeback');
                }
                if (name==='dot') {
                    const [b,out]=methodArguments(call,['b','out']);
                    return product(a,b,false,out);
                }
                if (name==='trace') {
                    const [offset,first,second,dtype,out]=methodArguments(call,['offset','axis1','axis2','dtype','out']);
                    const axes=[offset,first,second].map((value,i)=>value===undefined?[0,0,1][i]:numericInt(value));
                    if (axes.some(n=>n < -2147483648 || n > 2147483647)) throw new Error('trace argument out of range');
                    const type=reductionDtype(a.dtype,dtype,out);
                    return arrayResult(traceArray(a,...axes,type),type,out,true);
                }
                if (name==='cumsum'||name==='cumprod') {
                    const [axis,dtype,out] = methodArguments(call,['axis','dtype','out']);
                    const type=reductionDtype(a.dtype,dtype,out);
                    return arrayResult(accumulate(a,optionalAxis(axis),type,name==='cumprod'),type,out);
                }
                if (name==='argmin'||name==='argmax') {
                    if (p.length>2) throw new Error('keepdims is keyword-only');
                    const [axis,out,keepdims] = methodArguments(call,['axis','out','keepdims']);
                    const keep = keepdims === undefined ? false : truth(keepdims);
                    return arrayResult(extremumIndex(a,optionalAxis(axis),keep,name==='argmax'),'int64',out,true,'writeback');
                }
                if (name==='compress') {
                    const [condition,axis,out] = methodArguments(call,['condition','axis','out']);
                    if (!condition) throw new Error('condition is required');
                    return arrayResult(compressAxis(a,sequenceArray(condition),optionalAxis(axis)),a.dtype,out,false,'writeback');
                }
                if (name==='nonzero' && !p.length && !kw.size)
                    return tuple(nonzeroIndices(a).map(view=>wrapView(view,'int64')));
                if (name==='item' && !kw.size) {
                    const indices = p.length===1 && p[0].kind==='tuple' ? p[0].values : p;
                    const value = arrayItem(a,indices.map(index => {
                        if (index.dtype==='bool') throw new Error('an integer is required');
                        if (index.kind==='array' && !index.shape.length && isIntegerType(index.dtype))
                            return numericInt(dtypeNode(index.at([]),index.dtype));
                        return numericInt(index);
                    }));
                    return pythonValue(value,a.dtype);
                }
                if (name==='searchsorted') {
                    const [values,side,sorter] = methodArguments(call,['v','side','sorter']);
                    const direction = side===undefined ? 'left' : literalString(side);
                    if (!values || !['left','right'].includes(direction)) throw new Error('invalid searchsorted arguments');
                    const order = sorter===undefined || sorter===none ? null : sequenceArray(sorter);
                    return wrapView(searchSorted(a,sequenceArray(values),direction==='right',order),'int64',true);
                }
                // In the original's empty-builtins eval, these NumPy methods
                // fail while trying to import their implementation.
                if (['clip','min','max','sum','prod','mean','std','var','all','any'].includes(name)) return failure('__import__');
            }
        } catch (e) { return failure(e); }
        return failure('attribute is not available');
    }
    const coordinates = new Map();
    function coordinate(name) {
        if (scalarValues) return constant(scalarValues[name]);
        if (!grid) return {kind:'array',dtype:'float32',get:(x,y)=>name==='x'?x:y};
        if (!coordinates.has(name)) coordinates.set(name,gridArray(grid.shape,'float32',
            index=>Math.fround(Math.fround(index[name==='x'?1:0])/grid.scale)));
        return coordinates.get(name);
    }
    const identifiers=/^[A-Za-z_]\w*$/;
    const reserved=new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield').split(' '));
    const unbound=Symbol('unbound comprehension variable');
    function identifier(){
        const name=tokens[pos++];
        if(typeof name!=='string'||!identifiers.test(name)||reserved.has(name))throw new Error('invalid identifier');
        return name;
    }
    function inScope(frame, evaluate){
        const previous=scope;
        scope=frame;
        try{return evaluate();}
        finally{scope=previous;}
    }
    function lookup(name){
        // eval() receives the coordinate environment as locals, not globals.
        if(scope){
            for(let frame=scope;frame;frame=frame.parent){
                if(!frame.values.has(name))continue;
                const value=frame.values.get(name);
                if(value===unbound)return failure(`name '${name}' is not defined`);
                return value;
            }
        }
        if(!scope||scope.evalLocals){
            if(name==='x'||name==='y')return coordinate(name);
            if(name==='pi')return constant(Math.PI);
            if(ufuncNames.has(name))return {kind:'ufunc',name};
        }
        return failure(`name '${name}' is not defined`);
    }
    function applyCallable(target,{positional,keywords}){
        if(target.kind==='lambda'){
            const {parameters,variadic,extraKeywords}=target;
            const values=new Map(), extras=dictionary();
            const positionals=parameters.filter(param=>!param.keywordOnly);
            if(positional.length>positionals.length&&!variadic)throw new Error('too many positional arguments');
            for(let i=0;i<Math.min(positional.length,positionals.length);i++)
                values.set(positionals[i].name,positional[i]);
            if(variadic)values.set(variadic,tuple(positional.slice(positionals.length)));
            // Positional-only names can reappear in **kwargs. They cannot
            // bind or replace the corresponding positional parameter.
            const byName=new Set(parameters.filter(param=>!param.positionalOnly).map(param=>param.name));
            for(const [name,arg] of keywords){
                if(byName.has(name)){
                    if(values.has(name))throw new Error('multiple values for argument '+name);
                    values.set(name,arg);
                }else if(extraKeywords)setDictItem(extras,{kind:'string',value:name},arg);
                else throw new Error('unexpected keyword argument '+name);
            }
            for(let i=0;i<parameters.length;i++){
                const {name}=parameters[i];
                if(values.has(name))continue;
                if(target.defaults[i]===undefined)throw new Error('missing lambda argument '+name);
                values.set(name,target.defaults[i]);
            }
            if(extraKeywords)values.set(extraKeywords,extras);
            return inScope({values,parent:target.parent},()=>read(target.body));
        }
        if(target.kind!=='ufunc')return failure('object is not callable');
        const name=target.name,count=name==='mod'?2:1;
        if(positional.length<count||positional.length>count+1)return failure('invalid number of arguments');
        if(positional.length===count&&!keywords.size)return node(name,positional);
        return ufunc(name,positional.slice(0,count).map(a=>a.kind==='flatiter'?sequenceArray(a):a),keywords,positional[count]);
    }
    function lambda(){
        const parameters=[], names=new Set();
        let optional=false, keywordOnly=false, slash=false, bareStar=false;
        let variadic, extraKeywords;
        const parameterName=()=>{
            const name=identifier();
            if(names.has(name))throw new Error('duplicate lambda parameter');
            names.add(name);
            return name;
        };
        if(!take(':')){
            for(;;){
                if(take('/')){
                    if(slash||keywordOnly||!parameters.length)throw new Error('invalid positional-only marker');
                    slash=true;
                    for(const param of parameters)param.positionalOnly=true;
                }else if(take('**')){
                    extraKeywords=parameterName();
                    take(',');
                    break;
                }else if(take('*')){
                    if(keywordOnly)throw new Error('repeated keyword-only marker');
                    keywordOnly=true;
                    if(tokens[pos]===',')bareStar=true;
                    else variadic=parameterName();
                }else{
                    const name=parameterName();
                    const fallback=take('=')?parse(0):undefined;
                    if(!keywordOnly){
                        if(optional&&!fallback)throw new Error('required parameter follows default');
                        if(fallback)optional=true;
                    }
                    parameters.push({name,fallback,keywordOnly});
                }
                if(!take(',')||tokens[pos]===':')break;
            }
            if(bareStar&&!parameters.some(param=>param.keywordOnly))
                throw new Error('named keyword-only parameter must follow bare *');
            expect(':');
        }
        const body=parse(0);
        return ()=>({kind:'lambda',parameters,variadic,extraKeywords,body,parent:scope,
            defaults:parameters.map(({fallback})=>fallback?read(fallback):undefined)});
    }
    function iterate(value){
        if(isSequence(value))return value.values.values();
        if(value.kind==='set')return value.table.keys();
        if(value.kind==='generator')return {
            next:()=>value.cursor.next(),
            [Symbol.iterator](){return this;},
        };
        if(value.kind==='flatiter')return {
            next:()=>nextFlat(value),
            [Symbol.iterator](){return this;},
        };
        if(value.kind==='array'&&value.shape?.length)return (function*(){
            for(let i=0;i<value.shape[0];i++)yield wrapView(arrayView(value,[i]),value.dtype,true);
        })();
        if(value.kind==='string')return (function*(){
            for(const char of value.value)yield {kind:'string',value:char};
        })();
        if(value.kind==='dict')return (function*(){
            for(const {key} of mapping(value))yield key;
        })();
        throw new Error('object is not iterable');
    }
    function comprehensionTarget(){
        if(take('(')){
            const target=targetSequence(')',true);
            expect(')');
            return target;
        }
        if(take('[')){
            const target=targetSequence(']',false);
            expect(']');
            return target;
        }
        return identifier();
    }
    function targetSequence(end,grouped){
        const targets=[];
        let starred=-1, comma=false;
        while(tokens[pos]!==end){
            if(take('*')){
                if(starred!==-1)throw new Error('multiple starred assignment targets');
                starred=targets.length;
            }
            targets.push(comprehensionTarget());
            if(!take(','))break;
            comma=true;
        }
        if(grouped&&targets.length===1&&!comma){
            if(starred!==-1)throw new Error('starred assignment target requires a list or tuple');
            return targets[0];
        }
        return {targets,starred};
    }
    function bindTarget(target,value,locals){
        if(typeof target==='string'){
            locals.set(target,value);
            return;
        }
        const {targets,starred}=target;
        const iterator=iterate(value);
        const prefix=starred===-1?targets.length:starred;
        const values=[];
        for(let i=0;i<prefix;i++){
            const next=iterator.next();
            if(next.done)throw new Error('not enough values to unpack');
            values.push(next.value);
        }
        if(starred===-1){
            if(!iterator.next().done)throw new Error('too many values to unpack');
        }else{
            const rest=[...iterator];
            const middle=rest.length-(targets.length-starred-1);
            if(middle<0)throw new Error('not enough values to unpack');
            values.push({kind:'list',values:rest.slice(0,middle)},...rest.slice(middle));
        }
        targets.forEach((child,i)=>bindTarget(child,values[i],locals));
    }
    function comprehension(body, close, kind, key){
        const clauses=[];
        do{
            if(tokens[pos]==='in')throw new Error('missing assignment target');
            const target=targetSequence('in',true);
            expect('in');
            const iterable=parse(0,false),filters=[];
            while(take('if'))filters.push(parse(0,false));
            clauses.push({target,iterable,filters});
        }while(take('for'));
        expect(close);
        return ()=>{
            // Python evaluates the outermost iterable and obtains its
            // iterator before entering the comprehension's own scope.
            const first=expressionIterator(clauses[0].iterable),locals=new Map();
            const declare=target=>typeof target==='string'?locals.set(target,unbound):target.targets.forEach(declare);
            clauses.forEach(({target})=>declare(target));
            const lazy=kind==='generator';
            const frame={values:locals,parent:scope,evalLocals:!lazy&&(!scope||scope.evalLocals)};
            function* collect(i,source){
                const {target,filters}=clauses[i];
                for(const item of source){
                    const passes=inScope(frame,()=>{
                        bindTarget(target,item,locals);
                        return filters.every(filter=>truth(read(filter)));
                    });
                    if(!passes)continue;
                    if(i+1===clauses.length){
                        yield inScope(frame,()=>key?{key:read(key),value:read(body)}:read(body));
                    }else{
                        const next=inScope(frame,()=>expressionIterator(clauses[i+1].iterable));
                        yield* collect(i+1,next);
                    }
                }
            }
            const cursor=collect(0,first);
            // CPython 3.12 inlines list and dict comprehensions, but
            // the suspended generator body cannot see ordinary eval locals.
            if(lazy)return {kind,cursor};
            if(kind==='set'){
                const result=setValue();
                for(const item of cursor)result.table.add(item);
                return result;
            }
            if(!key)return {kind,values:[...cursor]};
            const result=dictionary();
            for(const {key,value} of cursor)setDictItem(result,key,value);
            return result;
        };
    }
    // CPython can iterate a constant set display directly as a frozenset.
    // Ordinary evaluation instead returns a mutable copy with its own slots.
    function expressionIterator(expression) {
        return iterate(read(expression.forIteration??expression));
    }
    function displayItem(){
        const spread=take('*');
        if(spread&&tokens[pos]==='not')throw new Error('invalid starred item');
        return {spread,value:parse(spread?4:0)};
    }
    function displayValues(items){
        const result=[];
        for(const {spread,value} of items){
            const item=read(value);
            if(spread)for(const element of iterate(item))result.push(element);
            else result.push(item);
        }
        return result;
    }
    const literal = evaluate => Object.assign(evaluate,{literal:true});
    function dictionaryDisplay(first) {
        const items=first?[first]:[];
        if(first&&!take(','))expect('}');
        else while(!take('}')){
            if(take('**'))items.push({value:parse(0)});
            else {
                const key=parse(0);
                expect(':');
                items.push({key,value:parse(0)});
            }
            if(!take(',')){expect('}');break;}
        }
        return ()=>{
            const result=dictionary();
            for(const {key,value} of items){
                if(key)setDictItem(result,read(key),read(value));
                else for(const entry of mapping(read(value)))setDictItem(result,entry.key,entry.value);
            }
            return result;
        };
    }
    function primary() {
        if (take('{')) {
            if(take('}'))return dictionary;
            if(tokens[pos]==='**')return dictionaryDisplay();
            const first=displayItem();
            if(!first.spread&&take(':')){
                const value=parse(0);
                if(take('for'))return comprehension(value,'}','dict',first.value);
                return dictionaryDisplay({key:first.value,value});
            }
            if(!first.spread&&take('for'))return comprehension(first.value,'}','set');
            const items=[first];
            while(take(',')&&tokens[pos]!=='}')items.push(displayItem());
            expect('}');
            const allLiteral=items.every(item=>!item.spread&&item.value.literal);
            const build=()=>{
                const result=setValue();
                for (const {spread,value} of items){
                    const item=read(value);
                    if(spread)updateSet(result.table,item);
                    else result.table.add(item);
                }
                return result;
            };
            if(!allLiteral)return build;
            const frozen=()=>{
                // CPython rebuilds a frozenset constant in slot order
                // while interning its elements in the compile-time cache.
                const result=setValue();
                for(const item of build().table.keys())result.table.add(item);
                return result;
            };
            const evaluate=items.length>=3?()=>setValue(frozen().table.copy()):build;
            evaluate.forIteration=frozen;
            return evaluate;
        }
        if (take('[')) {
            if(take(']'))return ()=>({kind:'list',values:[]});
            const first=displayItem();
            if(!first.spread&&take('for'))return comprehension(first.value,']','list');
            const values=[first];
            while(take(',')&&tokens[pos]!==']'){
                values.push(displayItem());
            }
            expect(']');
            return ()=>({kind:'list',values:displayValues(values)});
        }
        if (take('(')) {
            if (take(')')) return literal(()=>tuple([]));
            const first=displayItem();
            if(!first.spread&&take('for'))return comprehension(first.value,')','generator');
            if(!take(',')){
                if(first.spread)throw new Error('a starred tuple requires a comma');
                expect(')');
                return first.value;
            }
            const items=[first];
            while(!take(')')){
                items.push(displayItem());
                if(!take(',')){expect(')');break;}
            }
            const evaluate=()=>tuple(displayValues(items));
            return items.every(item=>!item.spread&&item.value.literal)?literal(evaluate):evaluate;
        }
        const t = tokens[pos++];
        if (t && typeof t==='object') return literal(() => 'string' in t ? {kind:'string',value:t.string} :
            constant(t.number,'scalar',t.integer));
        if (t === 'None') return literal(()=>none);
        if (t === '...') return literal(()=>({kind:'ellipsis'}));
        if (t === 'True' || t === 'False') return literal(()=>boolean(t==='True'));
        if(typeof t!=='string'||!identifiers.test(t)||reserved.has(t))throw new Error('invalid syntax');
        return Object.assign(()=>lookup(t),{directName:t});
    }
    function atom() {
        let a = primary();
        for (;;) {
            if(take('(')){
                const receiver=a,call=callArguments();
                if(grid&&(call.unpacked||call.named.has('out')||call.positional.length>(receiver.directName==='mod'?2:1)))mutable=true;
                a=()=>applyCallable(read(receiver),evaluateCall(call));
            } else if (take('.')) {
                const name = tokens[pos++];
                if (typeof name !== 'string' || !/^[A-Za-z_]\w*$/.test(name)) throw new Error('invalid syntax');
                const receiver=a, call=take('(')?callArguments():null;
                if(grid&&call&&(call.unpacked||mutationMethods.has(name)||name==='byteswap'&&(call.positional.length||call.named.has('inplace'))||Object.hasOwn(outputSlots,name)
                    &&(call.positional.length>outputSlots[name]||call.named.has('out'))))mutable=true;
                a = ()=>member(read(receiver),name,evaluateCall(call));
            } else if (take('[')) {
                const args = [indexArgument()];
                let comma = false;
                while (take(',')) {
                    comma = true;
                    if (tokens[pos] === ']') break;
                    args.push(indexArgument());
                }
                expect(']');
                const receiver=a;
                a = ()=>{
                    const target=read(receiver), indices=args.map(read);
                    if(target.kind==='flags'&&!comma)return flagValue(target,flagName(stringKey(indices[0])));
                    if(target.kind==='dict'){
                        const key=dictKey(comma?tuple(indices):indices[0]);
                        if(!target.values.has(key))throw new Error('dictionary key not found');
                        return target.values.get(key).value;
                    }
                    if(target.kind==='flatiter')return wrapView(
                        copyFlat(target,flatIndexKey(comma?tuple(indices):indices[0])),target.view.dtype,true);
                    const keys=(!comma&&indices[0]?.kind==='tuple'?indices[0].values:indices).map(arrayIndex);
                    if(isSequence(target)&&keys.length===1){
                        if(typeof keys[0]==='number')return tupleIndex(target.values,keys[0]);
                        if(keys[0]?.kind==='slice-key')return {...target,values:sliceSequence(target.values,keys[0])};
                    }
                    if(target.kind==='array'&&target.shape)
                        return wrapView(arrayView(target,keys),target.dtype,keys.every(Number.isInteger));
                    return failure('object is not subscriptable');
                };
            } else return a;
        }
    }
    const precedence = {or: 1, and: 2, '<': 3, '>': 3, '<=': 3, '>=': 3, '==': 3, '!=': 3, in:3, 'not in':3, '|': 4, '^': 5, '&': 6,
        '<<': 7, '>>': 7, '+': 8, '-': 8, '*': 9, '@': 9, '/': 9, '//': 9, '%': 9, '**': 11};
    const peekOperator=()=>tokens[pos]==='not'&&tokens[pos+1]==='in'?'not in':tokens[pos];
    function readOperator(){
        const operator=peekOperator();
        pos+=operator==='not in'?2:1;
        return operator;
    }
    function parse(min, conditional=true) {
        if(min===0&&take('lambda'))return lambda();
        let a;
        const op = tokens[pos];
        if (['+', '-', '~', 'not'].includes(op)) {
            pos++;
            const operand=parse(op==='not'?3:10), unary=({'+':'pos','-':'neg'})[op]||op;
            a=()=>node(unary,[read(operand)]);
            if(operand.literal)literal(a);
        }
        else a = atom();
        while (precedence[peekOperator()] >= min) {
            const op = readOperator(), rank = precedence[op];
            const left=a, right=parse(rank+(op==='**'?0:1));
            if (op==='and'||op==='or') a=()=>{
                const value=read(left);
                return (op==='and'?truth(value):!truth(value))?read(right):value;
            };
            else if(rank===3){
                const chain=[[op,right]];
                while(precedence[peekOperator()]===3)chain.push([readOperator(),parse(4)]);
                a=()=>{
                    let lhs=read(left), result;
                    for(const [index,[operation,rhs]] of chain.entries()){
                        const next=read(rhs);
                        result=node(operation,[lhs,next]);
                        if(index+1<chain.length&&!truth(result))break;
                        lhs=next;
                    }
                    return result;
                };
            }
            else a=()=>node(op,[read(left),read(right)]);
        }
        if (min === 0 && conditional && take('if')) {
            const consequent=a, condition=parse(0);
            expect('else');
            const alternative=parse(0);
            a=()=>read(truth(read(condition))?consequent:alternative);
        }
        return a;
    }
    // Parse the whole expression before reading arrays. A branch that
    // Python skips must not evaluate, particularly when it contains out=.
    const result = parse(0);
    if (pos !== tokens.length) throw new Error('invalid syntax');
    try {return result();}
    catch(e){return failure(e);}
}

export function mask_evaluator(expr) {
    try {
        const compiled = compile_mask(expr);
        if (compiled.error) throw compiled.error;
        // Both original mask routines replace scalar expressions with a float32 array.
        const dtype = compiled.kind === 'array' ? compiled.dtype : 'float32';
        const evaluate = dtype === 'float32' ? (x, y) => Math.fround(Number(realPart(compiled.get(x,y)))) : (x, y) => compiled.get(x, y);
        evaluate.dtype = dtype;
        return evaluate;
    } catch { return Object.assign(() => 0, {dtype: 'float32'}); } // The original catches eval failures and uses zeros_like(X).
}

// Keep actual grid dimensions for ndarray views, rather than evaluating each
// coordinate as if it were the only element of an array.
export function mask_grid(expr, width, height, scale, preview = false, float32Trig) {
    const shape = [height, width];
    let result;
    try {
        result = compile_mask(expr, null, {shape, scale: Math.fround(scale)}, float32Trig);
        if (result.error) throw result.error;
    } catch {
        return {shape, dtype: 'float32', at: () => 0};
    }
    if (result.kind === 'array') {
        if (!result.shape.length && preview) {
            const value = Math.fround(Number(realPart(result.at([]))));
            return {shape, dtype: 'float32', at: () => value};
        }
        return result;
    }
    if ((isSequence(result)||result.kind==='flatiter') && !preview) return sequenceArray(result);
    if(result.kind==='flatiter')throw new Error("'numpy.flatiter' object has no attribute 'ndim'");
    if(result.kind==='flags')throw new Error(preview ?
        "'numpy._core.multiarray.flagsobj' object has no attribute 'ndim'" :
        "bad operand type for abs(): 'numpy._core.multiarray.flagsobj'");
    if(result.kind==='dtype'){
        const type=result.dtype.replace(/^(uint|[a-z])/,part=>part==='uint'?'UInt':part.toUpperCase())+'DType';
        throw new Error(preview?`float() argument must be a string or a real number, not 'numpy.dtypes.${type}'`:
            `bad operand type for abs(): 'numpy.dtypes.${type}'`);
    }
    if (result.kind === 'none' || result.kind === 'ellipsis' || result.kind==='ufunc' || result.kind==='lambda' || result.kind==='dict' || result.kind==='generator' || result.kind==='set' || isSequence(result)) {
        const type = result.kind === 'none' ? 'NoneType' : result.kind==='lambda'?'function':result.kind;
        throw new Error(preview ? `'${type}' object has no attribute 'ndim'` : `bad operand type for abs(): '${type}'`);
    }
    if (result.kind==='string' && Number.isNaN(Number(result.value)) && !/^[-+]?nan$/i.test(result.value))
        throw new Error('could not convert string to float');
    const value = Math.fround(Number(realPart(result.value)));
    return {shape, dtype: 'float32', at: () => value};
}
