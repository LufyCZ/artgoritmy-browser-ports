import {deflate} from '../pako/deflate.mjs';

const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const table = Uint32Array.from({length: 256}, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
});
function chunk(type, payload) {
    const bytes = new Uint8Array(12 + payload.length), view = new DataView(bytes.buffer);
    view.setUint32(0, payload.length);
    for (let i = 0; i < 4; i++) bytes[i + 4] = type.charCodeAt(i);
    bytes.set(payload, 8);
    let crc = -1;
    for (let i = 4; i < bytes.length - 4; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 255];
    view.setUint32(bytes.length - 4, (crc ^ -1) >>> 0);
    return bytes;
}

function reduceZlibWindow(bytes, length) {
    // GDI+ compresses with the full default window, then advertises a
    // reduced window when the input fits with a 256-byte margin.
    const windowBits = Math.max(8, Math.min(15, Math.ceil(Math.log2(length + 256))));
    const cmf = ((windowBits - 8) << 4) | 8;
    const flg = bytes[1] & 0xe0;
    bytes[0] = cmf;
    bytes[1] = flg | ((31 - ((cmf * 256 + flg) % 31)) % 31);
    return bytes;
}

export function windowsPngDensity(dpi) {
    return Math.trunc(Math.fround(dpi) / Math.fround(.0254));
}

// Default fresh 32-bit Windows GDI+ Bitmap.Save (MemoryBmp) PNG.
export function encodeMemoryBmpPNG({width, height, data}, {
    rgb = false, omitSRGB = false, reduceWindow = false, pixelsPerMeterX = 3779, pixelsPerMeterY = 3779,
    indexed, wide, icc, color, text = [], omitDensity = false,
} = {}) {
    const depth=wide?16:indexed?.depth??8;
    const stride = indexed ? Math.ceil(width*depth/8) : width*(wide?wide.channels*2:rgb?3:4);
    const raw = new Uint8Array((stride + 1) * height);
    for (let y = 0; y < height; y++) {
        const offset = y * (stride + 1) + 1;
        if(wide){
            for(let x=0,src=y*width*wide.channels;x<stride;x+=2,src++){
                const word=wide.samples[src];
                raw[offset+x]=word>>>8;
                raw[offset+x+1]=word;
            }
            continue;
        }
        if (indexed) {
            if(depth===8)raw.set(indexed.indices.subarray(y*width,(y+1)*width),offset);
            else for(let x=0;x<width;x++){
                const bit=x*depth;
                raw[offset+(bit>>3)]|=indexed.indices[y*width+x]<<(8-depth-(bit&7));
            }
            if(indexed.whiteTail&&(width&7))raw[offset+stride-1]|=(1<<(8-(width&7)))-1;
            continue;
        }
        if (!rgb) {
            raw.set(data.subarray(y * stride, (y + 1) * stride), offset);
            continue;
        }
        for (let x = 0, src = y * width * 4, dst = offset; x < width; x++, src += 4) {
            raw[dst++] = data[src];
            raw[dst++] = data[src + 1];
            raw[dst++] = data[src + 2];
        }
    }
    const bytes = deflate(raw, {level: depth<8?9:4, memLevel: 9});
    if (reduceWindow) reduceZlibWindow(bytes,raw.length);
    const density = new Uint8Array(9), densityView = new DataView(density.buffer);
    densityView.setUint32(0, pixelsPerMeterX);
    densityView.setUint32(4, pixelsPerMeterY);
    density[8] = 1;
    const ihdr = new Uint8Array(13), view = new DataView(ihdr.buffer);
    view.setUint32(0, width); view.setUint32(4, height); ihdr[8] = depth;
    ihdr[9] = indexed ? 3 : (wide?wide.channels===3:rgb) ? 2 : 6;
    const parts = [signature, chunk('IHDR', ihdr)];
    if (color?.gamma) parts.push(chunk('gAMA',color.gamma));
    if (color?.chromaticity) parts.push(chunk('cHRM',color.chromaticity));
    const profile = color?.icc ?? icc;
    if (profile?.length) {
        const compressed=reduceZlibWindow(deflate(profile,{level:9,memLevel:9}),profile.length);
        const name=color?.profileName ?? new TextEncoder().encode('ICC Profile');
        const payload=new Uint8Array(name.length+2+compressed.length);
        payload.set(name);payload.set(compressed,name.length+2);
        parts.push(chunk('iCCP',payload));
    } else if (!color) {
        if (!omitSRGB) parts.push(chunk('sRGB', [0]));
        parts.push(chunk('gAMA', [0, 0, 177, 143]));
    }
    if (indexed) {
        parts.push(chunk('PLTE',indexed.palette));
        if(indexed.alpha?.length)parts.push(chunk('tRNS',indexed.alpha));
    }
    if(!omitDensity)parts.push(chunk('pHYs', density));
    for (const payload of text) parts.push(chunk('tEXt',payload));
    // Metadata can have flushed one or more complete WIC blocks already.
    // Only the bytes still buffered count against the first IDAT payload.
    const blockSize = 65536;
    let buffered = parts.reduce((total, part) => total + part.length, 0) % blockSize;
    if (buffered + 8 >= blockSize) {
        // WIC crosses the boundary with an empty ancillary chunk when
        // there is no room for an IDAT header and at least one data byte.
        const pad = chunk('msOD', []);
        parts.push(pad);
        buffered = (buffered + pad.length) % blockSize;
    }
    let block = blockSize - 8 - buffered;
    for (let offset = 0; offset < bytes.length;) {
        const payload = bytes.subarray(offset, offset + block);
        parts.push(chunk('IDAT', payload));
        offset += payload.length;
        // The CRC of a full IDAT occupies four bytes of the next block.
        block = blockSize - 12;
    }
    parts.push(chunk('IEND', []));
    return new Blob(parts, {type: 'image/png'});
}
