// Pillow 12.1.0 uses the signed sum of PNG residuals, keeping the
// first filter in order None, Up, Sub, Paeth on ties.
let wasmPromise;
export const compressorURL = new URL('./3rdparty/pillow-zlib/pillow-zlib-ng.wasm',import.meta.url);

function install(binary) {
    return WebAssembly.instantiate(binary).then(({instance}) => {
        instance.exports._initialize();
        return instance.exports;
    });
}
export function initializePillowZlib(binary) {
    wasmPromise ??= install(binary);
    return wasmPromise;
}

function paeth(left,above,diagonal) {
    const a=Math.abs(above-diagonal), b=Math.abs(left-diagonal), c=Math.abs(left+above-2*diagonal);
    return a<=b&&a<=c?left:b<=c?above:diagonal;
}
const signedMagnitude = value => value < 128 ? value : 256-value;

export function pillowRows(rgb,width,height) {
    const stride=width*3, rowSize=stride+1;
    const result=new Uint8Array(rowSize*height);
    const filters=[2,1,4].map(type=>({type,data:new Uint8Array(stride)}));
    for(let y=0;y<height;y++) {
        const base=y*stride, row=rgb.subarray(base,base+stride), at=y*rowSize;
        let best=0, selected=row, score=0;
        for(const value of row)score+=signedMagnitude(value);
        for(const {type,data} of filters) {
            if(!score)break;
            let total=0;
            for(let x=0;x<stride;x++){
                const left=x>=3?row[x-3]:0, above=y?rgb[base+x-stride]:0;
                const diagonal=y&&x>=3?rgb[base+x-stride-3]:0;
                const predictor=type===2?above:type===1?left:paeth(left,above,diagonal);
                const residual=(row[x]-predictor)&255;
                data[x]=residual;total+=signedMagnitude(residual);
            }
            if(total<score){best=type;score=total;selected=data;}
        }
        result[at]=best;result.set(selected,at+1);
    }
    return result;
}

export async function compressPillowRows(rows,rowSize,outputBlockSize) {
    wasmPromise ??= (async()=>{
        const response=await fetch(compressorURL);
        if(!response.ok)throw Error('PNG encoder unavailable');
        return install(await response.arrayBuffer());
    })();
    const codec=await wasmPromise;
    const capacity=codec.png_zlib_bound(rows.length);
    if(!capacity)throw Error('encoder error');
    const source=codec.malloc(rows.length), target=codec.malloc(capacity);
    try {
        if(!source||!target)throw Error('out of memory');
        new Uint8Array(codec.memory.buffer,source,rows.length).set(rows);
        const length=codec.png_zlib_rows(source,rows.length,rowSize,target,capacity,outputBlockSize);
        if(!length)throw Error('encoder error');
        return new Uint8Array(codec.memory.buffer,target,length).slice();
    } finally {
        codec.free(source);
        codec.free(target);
    }
}
