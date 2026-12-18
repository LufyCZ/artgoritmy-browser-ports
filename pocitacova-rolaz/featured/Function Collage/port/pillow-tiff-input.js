import {decodeFax} from '../../../../_runtime/tiff/ccitt.mjs';
import {decodePillowJpeg} from './pillow-jpeg.js';
import {decodeTiffWithLibtiff,unpackTiffCompression} from './pillow-tiff-jpeg.js';

function invalid() { throw new Error('unsupported or invalid TIFF image'); }
const bitmap = n => new Uint8Array(n);
const tags = new Set([256,257,258,259,262,266,273,274,277,278,279,284,292,293,317,320,322,323,324,325,338,339,347]);

export function isTIFF(bytes) {
    return (bytes[0] === 73 && bytes[1] === 73 && (bytes[2] === 42 || bytes[2] === 43) && bytes[3] === 0) ||
        (bytes[0] === 77 && bytes[1] === 77 && bytes[2] === 0 && (bytes[3] === 42 || bytes[3] === 43));
}

function fieldsOf(bytes) {
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), le = bytes[0] === 73;
    const u16 = at => view.getUint16(at,le), u32 = at => view.getUint32(at,le);
    const u64 = at => {
        const n = Number(view.getBigUint64(at,le));
        if (!Number.isSafeInteger(n)) invalid();
        return n;
    };
    const big = u16(2) === 43;
    if (big && (u16(4) !== 8 || u16(6) !== 0)) invalid();
    const offset = big ? u64 : u32, length = big ? u64 : u16;
    const slot = big ? 8 : 4, dir = offset(big ? 8 : 4);
    if (dir < (big ? 16 : 8) || dir + (big ? 8 : 2) > bytes.length) invalid();
    const n = length(dir), start = dir + (big ? 8 : 2), stride = 4 + 2 * slot;
    if (n > Math.floor((bytes.length - start - slot) / stride)) invalid();
    const fields = new Map();
    for (let i=0;i<n;i++) {
        const entry = start + i * stride, tag = u16(entry), kind = u16(entry + 2);
        if (!tags.has(tag)) continue;
        const count = offset(entry + 4), scalar = {1:1,3:2,4:4,7:1,16:8,18:8}[kind];
        if (!scalar || !count || count > Math.floor(bytes.length/scalar)) invalid();
        const at = entry + 4 + slot, data = count * scalar <= slot ? at : offset(at);
        if (data + count * scalar > bytes.length) invalid();
        const read = {1:p=>bytes[p],2:u16,4:u32,8:u64}[scalar];
        fields.set(tag,tag === 347 ? bytes.subarray(data,data+count) :
            Array.from({length:count},(_,j)=>read(data + j * scalar)));
    }
    return {get:(tag,defaultValue) => fields.get(tag)?.[0] ?? defaultValue,fields,le};
}

function unpackLZW(input,length) {
    const out = bitmap(length);
    let codes, pos = 0, size, next, prior, dest = 0;
    const reset = () => {
        codes = Array.from({length:256},(_,i)=>[i]);
        size = 9; next = 258; prior = null;
    };
    reset();
    while (pos + size <= input.length * 8 && dest < length) {
        let code = 0;
        for (let i=0;i<size;i++,pos++) code = (code << 1) | (input[pos >> 3] >> (7-(pos&7)) & 1);
        if (code === 256) { reset(); continue; }
        if (code === 257) break;
        const word = codes[code] || (code === next && prior ? [...prior,prior[0]] : null);
        if (!word || dest + word.length > length) invalid();
        out.set(word,dest); dest += word.length;
        if (prior && next < 4096) {
            codes[next++] = [...prior,word[0]];
            if (next === (1 << size)-1 && size < 12) size++;
        }
        prior = word;
    }
    if (dest !== length) invalid();
    return out;
}

function unpackBits(input,length) {
    const out = bitmap(length);
    let src = 0, dest = 0;
    while (src < input.length && dest < length) {
        const code = input[src++];
        if (code === 128) continue;
        const literal = code < 128, n = literal ? code + 1 : 257-code;
        if (src + (literal ? n : 1) > input.length || dest+n > length) invalid();
        if (literal) { out.set(input.subarray(src,src+n),dest); src += n; }
        else out.fill(input[src++],dest,dest+n);
        dest += n;
    }
    if (dest !== length) invalid();
    return out;
}

async function inflate(input,length) {
    const out = bitmap(length);
    const reader = new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    let dest = 0;
    try {
        while (true) {
            const {value,done} = await reader.read();
            if (done) break;
            if (dest+value.length > length) invalid();
            out.set(value,dest); dest += value.length;
        }
    } finally { await reader.cancel(); }
    if (dest !== length) invalid();
    return out;
}

function reverseByte(n) {
    n = (n>>4)|(n<<4 & 240); n = (n>>2 & 51)|(n<<2 & 204);
    return (n>>1 & 85)|(n<<1 & 170);
}

async function jpegBlock(block,tables,photo) {
    let jpeg = block;
    if (block[0] !== 255 || block[1] !== 216) invalid();
    if (tables) {
        if (tables[0] !== 255 || tables[1] !== 216 ||
            tables[tables.length-2] !== 255 || tables[tables.length-1] !== 217) invalid();
        jpeg = bitmap(tables.length + block.length - 4);
        jpeg.set(tables.subarray(0,-2));
        jpeg.set(block.subarray(2),tables.length-2);
    }
    if (photo === 2) {
        // TIFF supplies the RGB interpretation even when the embedded
        // stream has numeric component IDs and no JPEG color marker.
        const marker = Uint8Array.of(255,238,0,14,65,100,111,98,101,0,100,0,0,0,0,0);
        const tagged = bitmap(jpeg.length+marker.length);
        tagged.set(jpeg.subarray(0,2)); tagged.set(marker,2); tagged.set(jpeg.subarray(2),2+marker.length);
        jpeg = tagged;
    }
    return decodePillowJpeg(jpeg);
}

function orientedIndex(x,y,w,h,orientation) {
    switch (orientation) {
        case 2: return y*w+w-1-x;
        case 3: return (h-1-y)*w+w-1-x;
        case 4: return (h-1-y)*w+x;
        case 5: return x*h+y;
        case 6: return x*h+h-1-y;
        case 7: return (w-1-x)*h+h-1-y;
        case 8: return (w-1-x)*h+y;
        default: return y*w+x;
    }
}

function unassociateRGBA(data) {
    for (let i=0;i<data.length;i+=4) {
        const alpha=data[i+3];
        for (let c=0;c<3;c++) data[i+c]=alpha ? Math.min(255,Math.floor(255*data[i+c]/alpha)) : 0;
    }
}

export async function decodeTIFF(bytes, filename) {
    if (!isTIFF(bytes) || bytes.length < 8) invalid();
    const {get,fields,le} = fieldsOf(bytes);
    const w = get(256), h = get(257), depth = get(258,1), photo = get(262,1), format = get(339,1);
    const samples = get(277,1), extras = fields.get(338) || [];
    const compression = get(259,1), fillOrder = get(266,1);
    const modernCompression = compression === 34925 || compression === 50000;
    const webp = compression === 50001;
    // The compressed predictors do not apply to the raw or PackBits readers.
    const predictor = modernCompression || [5,8,32946].includes(compression) ? get(317,1) : 1;
    const planar = get(284,1) === 2;
    const fax = [2,3,4,32771].includes(compression), jpeg = compression === 6 || compression === 7;
    const jpegLayout = compression === 6 || compression === 7 && planar;
    const rawYcbcr = photo === 6 && compression === 1;
    const compressedYcbcr = photo === 6 && !jpeg && !rawYcbcr;
    // Pillow checks its raw-mode table before delegating compressed
    // files to LibTIFF. A decodable bitstream alone is not enough.
    const packed12 = depth === 12;
    const reversedCompatible = format === 1 && !extras.length && (
        photo <= 1 && samples === 1 && ([1,2,4,8].includes(depth) || photo === 1 && le && depth === 16) ||
        photo === 2 && samples === 3 && depth === 8 ||
        photo === 3 && samples === 1 && [1,2,4,8].includes(depth));
    const checkGray = packed12 || photo <= 1 && (depth >= 16 || format !== 1);
    const grayCompatible = samples === 1 && !extras.length && (
        packed12 && format === 1 && photo === 1 && le && fillOrder === 1 ||
        format === 1 && (depth === 16 && (photo === 1 || le) || depth === 32 && photo === 1 && le) ||
        format === 2 && photo === 1 && [8,16,32].includes(depth) ||
        format === 3 && depth === 32);
    if (checkGray && !grayCompatible || fillOrder === 2 && !reversedCompatible)
        throw new Error(`cannot identify image file '${filename}'`);
    const max = 2 ** depth - 1;
    if (!w || !h || ![1,2,4,8,12,16,32].includes(depth) ||
        w*h*samples > 0x7fffffff || ![1,2,3].includes(format) ||
        fields.get(258)?.some(n=>n!==depth) || fields.get(339)?.some(n=>n!==format) ||
        ![1,2].includes(get(284,1)) || ![1,2].includes(fillOrder) ||
        !modernCompression && !webp && ![1,2,3,4,5,6,7,8,32946,32771,32773].includes(compression) ||
        ![1,2,3].includes(predictor) ||
        predictor===2 && (depth<8 || packed12) || predictor===3 && format!==3 ||
        fax && (depth!==1 || samples!==1 || photo>1 || format!==1) ||
        jpeg && (depth!==8 || format!==1 || !(
            photo<=1 && samples===1 || [2,6].includes(photo) && samples===3 ||
            photo===5 && samples===4 ||
            jpegLayout && (photo===2 && samples>=4 && samples<=6 ||
                photo===1 && samples===2 && extras[0]===2)))) invalid();
    let mode, bands, palette;
    if (photo === 0 || photo === 1) {
        if (format === 3 && depth !== 32 || format === 2 && depth < 8) invalid();
        if (photo === 1 && samples === 2 && depth === 8 && format === 1 && extras[0] === 2) mode = 'LA';
        else if (samples !== 1) invalid();
        else if (depth === 1) mode = '1';
        else if (depth <= 8) mode = 'L';
        else if ((packed12 || depth === 16) && format === 1) mode = 'I16';
        else mode = format === 3 && depth === 32 ? 'F' : 'I';
        bands = mode === 'LA' ? 2 : 1;
    } else if ((photo === 2 || photo === 6 && jpeg) && samples >= 3 && samples <= 6 && [8,16].includes(depth) && format === 1) {
        bands = samples > 3 && extras[0] !== 0 ? 4 : 3;
        mode = bands === 4 ? 'RGBA' : 'RGB';
    } else if (photo === 6 && depth === 8 && format === 1 && fillOrder === 1 && !extras.length &&
        (samples === 3 || samples === 1)) {
        if (compressedYcbcr && samples === 1) throw new Error('decoder error -2');
        mode = samples === 1 ? 'L' : 'RGB';
        bands = samples;
    } else if (photo === 3 && depth <= 8 && format === 1 &&
        (samples === 1 || samples === 2 &&
            (extras[0] === 0 || depth === 8 && fillOrder === 1 && extras.length === 1 && extras[0] === 2))) {
        mode = samples === 2 && extras[0] === 2 ? 'PA' : 'P';
        bands = mode === 'PA' ? 2 : 1;
        if (mode === 'PA' && planar && compression === 1) throw new Error('unknown raw mode for given image mode');
        const map = fields.get(320), colors = 2 ** depth;
        if (!map || map.length !== colors*3) invalid();
        palette = bitmap(colors*3);
        for (let i=0;i<colors;i++) for (let c=0;c<3;c++) palette[3*i+c] = map[i+c*colors] >> 8;
    } else if (photo === 5 && [8,16].includes(depth) && format === 1 && samples >= 4 && samples <= 6) {
        mode = 'CMYK'; bands = 4;
    } else if (photo === 8 && depth === 8 && format === 1 && samples === 3 && !extras.length && fillOrder === 1) {
        mode = 'LAB'; bands = 3;
    } else invalid();

    const orientation = get(274,1), swapped = orientation >= 5 && orientation <= 8;
    const width = swapped?h:w, height = swapped?w:h;
    const associated = mode === 'RGBA' && extras[0]===1;
    if (jpegLayout || compressedYcbcr || webp) {
        const raw = await decodeTiffWithLibtiff(bytes,w,h,bands,compressedYcbcr || webp);
        if (associated) unassociateRGBA(raw);
        if (mode === 'LAB') for (let i=0; i<raw.length; i+=3) {
            raw[i+1] ^= 128;
            raw[i+2] ^= 128;
        }
        if (orientation < 2 || orientation > 8) return {width,height,mode,data:raw};
        const data = bitmap(raw.length);
        for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
            const start=(y*w+x)*bands, dest=orientedIndex(x,y,w,h,orientation)*bands;
            for(let c=0;c<bands;c++) data[dest+c]=raw[start+c];
        }
        return {width,height,mode,data};
    }

    const tiled = fields.has(324), blockW = tiled ? get(322) : w, blockH = tiled ? get(323) : get(278,h);
    if (!blockW || !blockH || !Number.isSafeInteger(blockW*blockH*samples)) invalid();
    const across = Math.ceil(w/blockW), down = Math.ceil(h/blockH), blocks = across*down;
    const offsets = fields.get(tiled?324:273), counts = fields.get(tiled?325:279);
    // Pillow describes raw three-sample YCbCr as RGBX, not as packed chroma.
    const parts = blocks*(planar?samples:1), channels = planar?1:rawYcbcr && bands===3?4:samples;
    if (!offsets || offsets.length !== parts || counts && counts.length !== parts || !counts && compression !== 1) invalid();
    const data = mode === 'F' ? new Float32Array(w*h) : mode === 'I' ? new Int32Array(w*h) :
        mode === 'I16' ? new Uint16Array(w*h) : bitmap(w*h*bands);
    // LibTIFF returns native-order samples. Pillow adjusts unsigned
    // 16-bit grayscale but retains the file unpacker for signed and float modes.
    const swapNumericBytes = !le && compression !== 1 && (mode === 'I' || mode === 'F');
    const floatBits = mode === 'F' ? new Uint32Array(data.buffer) : null;
    for (let i=0;i<parts;i++) {
        const tile = i % blocks, plane = planar?Math.floor(i/blocks):0;
        if (planar && plane >= bands) continue;
        const left = tile % across*blockW, top = Math.floor(tile/across)*blockH;
        const rows = tiled && !rawYcbcr ? blockH : Math.min(blockH,h-top);
        const cols = Math.min(blockW,w-left);
        const line = cols*channels;
        // On a clipped raw tile Pillow calculates explicit row padding from
        // the TIFF's sample count, even when its RGBX unpacker uses four bytes.
        const stride = rawYcbcr && cols < blockW ? blockW*(planar?1:samples) : Math.ceil(blockW*channels*depth/8);
        if (rawYcbcr && stride < line) throw new Error('codec configuration error when reading image file');
        const length = rawYcbcr ? (rows-1)*stride+line : rows*stride;
        const count = rawYcbcr ? length : counts?.[i] ?? length, start = offsets[i];
        if (!Number.isSafeInteger(length) || length > 0x7fffffff) invalid();
        if (start+count > bytes.length) {
            if (rawYcbcr) throw new Error(`image file is truncated (${Math.max(0,bytes.length-start)%stride} bytes not processed)`);
            invalid();
        }
        let raw = bytes.subarray(start,start+count);
        if (fillOrder === 2 && compression !== 1 && !jpeg) raw = raw.map(reverseByte);
        if (fax) raw = decodeFax(raw,blockW,rows,compression,get(compression===3?292:293,0));
        else if (jpeg) {
            const decoded = await jpegBlock(raw,fields.get(347),photo);
            if (decoded.width!==blockW || decoded.height<rows || decoded.mode!==mode) invalid();
            raw = decoded.data;
        } else if (compression === 5) raw = unpackLZW(raw,length);
        else if (compression === 32773) raw = unpackBits(raw,length);
        else if (modernCompression) raw = await unpackTiffCompression(compression,raw,length);
        else if (compression !== 1) raw = await inflate(raw,length);
        if (raw.length < length) invalid();
        if (predictor === 3) {
            const samplesPerRow = blockW * channels;
            const restored = bitmap(length);
            for (let row=0; row<rows; row++) {
                const start=row*stride;
                let byte=0;
                for (let i=0; i<stride; i++) {
                    byte=(byte+raw[start+i])&255;
                    const plane=Math.floor(i/samplesPerRow);
                    restored[start+(i%samplesPerRow)*4+(le?3-plane:plane)]=byte;
                }
            }
            raw=restored;
        }
        // Pillow's libtiff planar unpackers write plane two to the
        // internal green slot. PA exports the alpha slot, which stays zero.
        if (mode === 'PA' && planar && plane === 1) continue;
        if (fillOrder === 2 && compression === 1) raw = raw.map(reverseByte);
        const view = new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
        const previous = new Uint32Array(channels);
        for (let row=0; row<rows && top+row<h; row++) {
            previous.fill(0);
            for (let col=0; col<blockW && left+col<w; col++) {
                const dest=orientedIndex(left+col,top+row,w,h,orientation)*bands;
                for (let c=0;c<channels && (planar || c<bands);c++) {
                    const bit=(col*channels+c)*depth, at=row*stride+(bit>>>3);
                    let value = depth === 32 ? view.getUint32(at,le) :
                        depth===16 ? view.getUint16(at,le) : packed12 ? (view.getUint16(at) >>> (4-(bit&7))) & max :
                        (raw[at]>>(8-depth-(bit&7))) & max;
                    if (predictor===2) {
                        value=(value+previous[c]) & max; previous[c]=value;
                    }
                    if (swapNumericBytes) value = depth === 16 ? ((value&255)<<8) | (value>>>8) :
                        ((value&255)<<24) | ((value&0xff00)<<8) | ((value>>>8)&0xff00) | (value>>>24);
                    if (floatBits) {
                        floatBits[dest]=value;
                        continue;
                    }
                    if (mode === 'I' && depth === 16 && format === 2 && value >= 32768) value -= 65536;
                    if (mode === 'L' || mode === '1') {
                        if (photo===0) value=max-value;
                        value=value*255/max;
                    } else if (bands>=3 && depth===16) value>>>=8;
                    // Pillow's chunky Lab unpacker biases the signed chroma
                    // bytes. Planar unpackers copy each sample directly.
                    if (mode === 'LAB' && !planar && c > 0) value ^= 128;
                    data[dest+(planar?plane:c)]=value;
                }
            }
        }
    }
    if (associated) unassociateRGBA(data);
    return {width,height,mode,data,palette,...(mode==='I16' && !le ? {bigEndian:true} : {})};
}
