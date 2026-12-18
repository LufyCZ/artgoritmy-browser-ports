import { parse } from '../../../../../_runtime/acorn-es5/acorn.mjs';
import { JavaRandom } from '../utils/JavaRandom.js';

const mathRandom = new JavaRandom();
const compiled = new Map();
const browserNames = ['window','self','globalThis','document','navigator','console','performance',
    'fetch','XMLHttpRequest','setTimeout','setInterval','clearTimeout','clearInterval','URL',
    'Map','Set','WeakMap','WeakSet','Promise','Symbol','Proxy','Reflect','BigInt'];
const globalNames = ['Object','Function','Array','String','Boolean','Number','Date','RegExp',
    'Error','EvalError','RangeError','ReferenceError','SyntaxError','TypeError','URIError','JSON',
    'eval','parseInt','parseFloat','isNaN','isFinite','decodeURI','decodeURIComponent','encodeURI',
    'encodeURIComponent','escape','unescape'];

function scriptBindings(node, names) {
    if (node.type === 'FunctionExpression') return;
    if (node.type === 'FunctionDeclaration' || node.type === 'VariableDeclarator') names.add(node.id.name);
    if (node.type === 'FunctionDeclaration') return;
    for (const value of Object.values(node)) {
        if (value?.type) scriptBindings(value,names);
        else if (Array.isArray(value)) for (const child of value) if (child?.type) scriptBindings(child,names);
    }
}

function equationFunction(code) {
    if (!compiled.has(code)) {
        let run = null;
        try {
            // Nashorn evaluates a script, so validate before adding the
            // browser wrapper's return statement.
            const script=parse(code, {ecmaVersion:5});
            const names=new Set();
            scriptBindings(script,names);
            // A script declaration is a property of Nashorn's global object.
            // Hoist top-level functions into that object before the statements.
            const functions=script.body.filter(node=>node.type==='FunctionDeclaration');
            let body=code, hoisted='';
            for (const node of functions) hoisted+=node.id.name+' = ('+code.slice(node.start,node.end)+');\n';
            for (const node of functions.reverse()) body=body.slice(0,node.start)+'\n'+body.slice(node.end);
            run={names,execute:new Function(...browserNames,
                'with (this) {\n'+hoisted+body+'\nreturn __internal_result;\n}')};
        } catch { /* Invalid equations leave the canvas blank. */ }
        if (compiled.size === 16) compiled.delete(compiled.keys().next().value);
        compiled.set(code, run);
    }
    return compiled.get(code);
}

function scriptGlobal(math, names) {
    const root={};
    for (const name of globalNames) {
        Object.defineProperty(root,name,{value:globalThis[name],writable:true,configurable:true});
    }
    Object.defineProperties(root,{
        Math:{value:math,writable:true,configurable:true},
        arguments:{value:[],writable:true,configurable:true},
        undefined:{value:undefined},NaN:{value:NaN},Infinity:{value:Infinity},
        [Symbol.toStringTag]:{value:'global'},
    });
    for (const name of names) if (!Object.hasOwn(root,name)) {
        Object.defineProperty(root,name,{value:undefined,writable:true,enumerable:true});
    }
    return root;
}

export function getEquationResult(stepSize, paramSize, equation, random = mathRandom) {
    const math = {};
    for (const name of ['E','LN10','LN2','LOG2E','LOG10E','PI','SQRT1_2','SQRT2','abs','acos','asin','atan','atan2','ceil','cos','exp','floor','log','max','min','pow','round','sin','sqrt','tan']) {
        const descriptor = Object.getOwnPropertyDescriptor(Math, name);
        Object.defineProperty(math, name, descriptor);
    }
    Object.defineProperty(math, 'random', {value: function randomValue() { return random.nextDouble(); },
        writable:true, configurable:true});
    Object.defineProperty(math, Symbol.toStringTag, {value:'Math'});
    // Nashorn's ES5 Math has no cosh/sinh/tanh/signum. Keep these aliases undefined.
    const code = `var PI = Math.PI;
var pi = Math.PI;
var Pi = Math.PI;
var cos = Math.cos;
var cosh = Math.cosh;
var sin = Math.sin;
var sinh = Math.sinh;
var tan = Math.tan;
var tanh = Math.tanh;
var asin = Math.asin;
var atan = Math.atan;
var exp = Math.exp;
var log = Math.log;
var pow = Math.pow;
var abs = Math.abs;
var sqrt = Math.sqrt;
var random = Math.random();
var signum = Math.signum;
var __internal_paramSize = ${paramSize};
var __internal_stepSize = ${stepSize};
var __internal_result = new Array();
for(var t = 0.0; t < __internal_paramSize; t += __internal_stepSize){
    var __internal_tmp = ${equation};
    __internal_result.push(__internal_tmp);
}
`;
    try {
        const run = equationFunction(code);
        if (!run) return null;
        const scope=scriptGlobal(math,run.names);
        const result=run.execute.call(scope);
        if (result===null || (typeof result!=='object'&&typeof result!=='function')) return null;
        // ScriptObjectMirror.values visits enumerable properties,
        // including named and inherited entries, and skips array holes.
        const values=[];
        for (const key in result) {
            const value=result[key];
            if (typeof value!=='number'||!Number.isFinite(value)) return null;
            values.push(value);
        }
        return values;
    } catch { return null; }
}
