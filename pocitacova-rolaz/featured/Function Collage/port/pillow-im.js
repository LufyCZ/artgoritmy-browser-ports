const text = new TextDecoder('latin1');
const encoder = new TextEncoder();
const knownTags = /^(?:Image type|Image size \(x\*y\)|File size \(no of images\)|Lut|Name|Comment|Date|Scale \(x,y\)|Digitalization equipment):/m;
const layouts = new Map([
    ['0 1 image', {mode:'1', bits:1}],
    ['L 1 image', {mode:'1', bits:1}],
    ['B1 image', {mode:'1', bits:1}],
    ['Greyscale image', {mode:'L', bands:1}],
    ['Grayscale image', {mode:'L', bands:1}],
    ['LA image', {mode:'LA', bands:2, planar:true}],
    ['PA image', {mode:'LA', bands:2, planar:true}],
    ['RGB image', {mode:'RGB', bands:3, planar:true}],
    ['X 24 image', {mode:'RGB', bands:3}],
    ['RGBA image', {mode:'RGBA', bands:4, planar:true}],
    ['RGBX image', {mode:'RGBX', bands:4, planar:true}],
    ['CMYK image', {mode:'CMYK', bands:4, planar:true}],
    ['YCC image', {mode:'YCbCr', bands:3, planar:true}],
    ['L 16 image', {mode:'I16', bands:1, sample:'getUint16', spacing:2}],
    ['L 16L image', {mode:'I16', bands:1, sample:'getUint16', spacing:2}],
    ['L 16B image', {mode:'I16', bands:1, sample:'getUint16', spacing:2, bigEndian:true}],
    ['L 32S image', {mode:'I', bands:1, sample:'getInt32', spacing:4}],
    ['L 32 S image', {mode:'I', bands:1, sample:'getUint32', spacing:4}],
    ['L 32F image', {mode:'F', bands:1, sample:'getFloat32', spacing:4}],
    ['L 32 F image', {mode:'F', bands:1, sample:'getFloat32', spacing:4}],
]);

export function isIM(bytes) {
    const prefix = bytes.subarray(0,100);
    return prefix.includes(10) && knownTags.test(text.decode(prefix));
}

export function decodeIM(bytes, filename) {
    const invalid = () => { throw new Error(`cannot identify image file '${filename}'`); };
    const tags = new Map();
    let pos = 0;
    while (pos < bytes.length && bytes[pos] !== 0 && bytes[pos] !== 26) {
        if (bytes[pos] === 13) { pos++; continue; }
        const end = bytes.indexOf(10,pos);
        if (end < 0 || end-pos >= 100) invalid();
        const match = /^([A-Za-z][^:]*):[ \t]*(.*)$/.exec(text.decode(bytes.subarray(pos,end)).replace(/\r$/,''));
        if (!match) invalid();
        tags.set(match[1],match[2]);
        pos = end+1;
    }
    const layout = layouts.get(tags.get('Image type') ?? 'Greyscale image');
    const size = /^\s*(\d+)\s*[*,]\s*(\d+)\s*$/.exec(tags.get('Image size (x*y)') ?? '512*512');
    if (!layout || !size) invalid();
    const width=Number(size[1]), height=Number(size[2]), count=width*height;
    if (!width || !height || !Number.isSafeInteger(count)) invalid();
    const marker=bytes.indexOf(26,pos);
    if (marker < 0) invalid();
    pos=marker+1;

    let {mode}=layout;
    const {bands=1,spacing=1,planar,bits,bigEndian,sample}=layout;
    let palette;
    if (tags.has('Lut')) {
        if (pos+768>bytes.length) invalid();
        if (mode==='L'||mode==='LA') {
            const colors=new Uint8Array(768);
            let colored=false;
            for (let i=0;i<256;i++) {
                const r=bytes[pos+i],g=bytes[pos+256+i],b=bytes[pos+512+i];
                colors.set([r,g,b],i*3);
                colored ||= r!==g||r!==b;
            }
            if (colored) {
                mode=mode==='L'?'P':'PA';
                palette=colors;
            }
        }
        pos+=768;
    }
    const stride=bits?Math.ceil(width/8):width*bands*spacing;
    if (pos+stride*height>bytes.length) {
        throw new Error(`image file is truncated (${(bytes.length-pos)%stride} bytes not processed)`);
    }
    const Samples={I16:Uint16Array,I:Int32Array,F:Float32Array}[mode]??Uint8Array;
    const data=new Samples(count*bands);
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    for (let y=0;y<height;y++) {
        const src=pos+(height-1-y)*stride, dst=y*width*bands;
        if (bits) {
            for (let x=0;x<width;x++) data[dst+x]=bytes[src+(x>>3)]&(0x80>>(x&7))?255:0;
        } else if (sample) {
            for (let x=0;x<width;x++) data[dst+x]=view[sample](src+x*spacing,!bigEndian);
        } else if (planar) {
            // Each bottom-up row stores one complete row per channel.
            for (let x=0;x<width;x++) for (let band=0;band<bands;band++)
                data[dst+x*bands+band]=bytes[src+band*width+x];
        } else data.set(bytes.subarray(src,src+stride),dst);
    }
    return {width,height,mode,data,palette,bigEndian};
}

export function encodeIM({width,height,mode,data},filename) {
    if (mode!=='RGB') throw new Error(`Cannot save ${mode} images as IM`);
    const basename=filename.split(/[\\/]/).at(-1);
    const dot=basename.lastIndexOf('.');
    const suffix=dot>0?basename.slice(dot):'';
    const name=Array.from(dot>0?basename.slice(0,dot):basename).slice(0,92-suffix.length).join('')+suffix;
    const namedLine='Name: '+name+'\r\n';
    const bad=/[^\x00-\x7f]+/u.exec(namedLine);
    if (bad) {
        const chars=Array.from(bad[0]), start=bad.index;
        const code=chars[0].codePointAt(0);
        const escape=code<=0xff?'x':code<=0xffff?'u':'U';
        const hex=code.toString(16).padStart({x:2,u:4,U:8}[escape],'0');
        const detail=chars.length===1?`character '\\${escape}${hex}' in position ${start}`
            :`characters in position ${start}-${start+chars.length-1}`;
        throw new Error(`'ascii' codec can't encode ${detail}: ordinal not in range(128)`);
    }
    const header=encoder.encode('Image type: RGB image\r\n'+namedLine+
        `Image size (x*y): ${width}*${height}\r\nFile size (no of images): 1\r\n`);
    const bytes=new Uint8Array(512+width*height*3);
    bytes.set(header);
    bytes[511]=26;
    let pos=512;
    for (let y=height-1;y>=0;y--) for (let band=0;band<3;band++)
        for (let x=0;x<width;x++) bytes[pos++]=data[(y*width+x)*3+band];
    return bytes;
}
