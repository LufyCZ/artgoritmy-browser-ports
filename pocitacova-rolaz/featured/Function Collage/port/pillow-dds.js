import {decodeBptc} from './pillow-bptc.js';

// Pillow DDS stores the first surface in scanline order. This port uses the
// same integer BC1–BC5 interpolation and preserves hidden RGB under alpha.
const littleView = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const validLength = (bytes, start, length) => {
    if (!Number.isSafeInteger(length) || length < 0 || length > bytes.length - start)
        throw new Error('image file is truncated');
};
const repeat5 = n => (n << 3) | (n >> 2);
const repeat6 = n => (n << 2) | (n >> 4);
const color565 = code => [repeat5(code >>> 11), repeat6((code >>> 5) & 63), repeat5(code & 31), 255];
const mix = (a,b,aw,bw) => a.slice(0,3).map((v,c) => Math.floor((aw*v + bw*b[c]) / (aw+bw))).concat(255);

function alphaTable(a,b) {
    if (a > b) return [a,b,...Array.from({length:6},(_,i) => Math.floor(((6-i)*a+(i+1)*b)/7))];
    return [a,b,...Array.from({length:4},(_,i) => Math.floor(((4-i)*a+(i+1)*b)/5)),0,255];
}

function alphaBlock(bytes, pos, signed) {
    const signedValue = v => signed ? v ^ 128 : v;
    const table = alphaTable(signedValue(bytes[pos]), signedValue(bytes[pos+1]));
    const out = new Uint8Array(16);
    for (let group = 0; group < 2; ++group) {
        const p = pos + 2 + group * 3;
        const codes = bytes[p] | bytes[p+1] << 8 | bytes[p+2] << 16;
        for (let i = 0; i < 8; ++i) out[group*8+i] = table[(codes >> (3*i)) & 7];
    }
    return out;
}

export function decodeBCBlocks(bytes, pos, width, height, kind, signed, unpackColor = color565) {
    const step = kind === 1 || kind === 4 ? 8 : 16;
    validLength(bytes, pos, Math.ceil(width/4)*Math.ceil(height/4)*step);
    const channels = kind === 4 ? 1 : kind === 5 ? 3 : 4;
    const data = new Uint8Array(width*height*channels), view = littleView(bytes);
    for (let top = 0; top < height; top += 4) {
        for (let left = 0; left < width; left += 4, pos += step) {
            let lut, alpha, second, color;
            if (kind >= 4) {
                alpha = alphaBlock(bytes,pos,signed);
                if (kind === 5) second = alphaBlock(bytes,pos+8,signed);
            } else {
                color = kind === 1 ? pos : pos+8;
                const c0 = view.getUint16(color,true), c1 = view.getUint16(color+2,true);
                const a = unpackColor(c0), b = unpackColor(c1);
                lut = c0 > c1 || kind !== 1 ? [a,b,mix(a,b,2,1),mix(a,b,1,2)] :
                    [a,b,mix(a,b,1,1),[0,0,0,0]];
                if (kind === 3) alpha = alphaBlock(bytes,pos,false);
            }
            for (let y = 0; y < Math.min(4,height-top); ++y) {
                for (let x = 0; x < Math.min(4,width-left); ++x) {
                    const i = 4*y+x, dest = ((top+y)*width+left+x)*channels;
                    if (kind >= 4) {
                        data[dest] = alpha[i];
                        if (second) {data[dest+1] = second[i]; data[dest+2] = signed ? 128 : 0;}
                    } else {
                        data.set(lut[(bytes[color+4+y] >> (2*x)) & 3],dest);
                        if (kind === 2) data[dest+3] = ((bytes[pos+(i>>1)] >> (4*(i&1))) & 15)*17;
                        if (kind === 3) data[dest+3] = alpha[i];
                    }
                }
            }
        }
    }
    return {width,height,mode:channels === 1 ? 'L' : channels === 3 ? 'RGB' : 'RGBA',data};
}

function rawDDS(bytes, start, width, height, mode) {
    const channels = mode.length;
    validLength(bytes,start,width*height*channels);
    return {width,height,mode,data:bytes.slice(start,start+width*height*channels)};
}

export async function decodeDDS(bytes) {
    const view = littleView(bytes);
    const u32 = at => view.getUint32(at,true);
    if (bytes.length < 128 || u32(0) !== 0x20534444 || u32(4) !== 124) throw new Error('invalid DDS header');
    const height = u32(12), width = u32(16), flags = u32(80), bits = u32(88);
    if (!width || !height || !Number.isSafeInteger(width*height*4)) throw new Error('invalid DDS size');
    if (flags & 0x40) {
        const channels = flags & 1 ? 4 : 3, count = bits/8;
        if (![1,2,3,4].includes(count)) throw new Error('unsupported DDS bit count');
        validLength(bytes,128,width*height*count);
        const masks = Array.from({length:channels},(_,i) => u32(92+4*i));
        const extract = masks.map(mask => {
            if (!mask) return () => 0;
            const shift = 31-Math.clz32(mask & -mask), max = mask >>> shift;
            return value => Math.floor((((value & mask) >>> shift)/max)*255);
        });
        const data = new Uint8Array(width*height*channels);
        for (let p = 128, i = 0; i < data.length; i += channels, p += count) {
            let value = 0;
            for (let k = 0; k < count; ++k) value |= bytes[p+k] << (8*k);
            for (let c = 0; c < channels; ++c) data[i+c] = extract[c](value);
        }
        return {width,height,mode:channels === 3 ? 'RGB' : 'RGBA',data};
    }
    if (flags & 0x20000) {
        if (bits === 8) return rawDDS(bytes,128,width,height,'L');
        if (bits === 16 && (flags & 1)) return rawDDS(bytes,128,width,height,'LA');
        throw new Error('unsupported DDS luminosity format');
    }
    if (flags & 0x20) {
        validLength(bytes,128,1024);
        const palette = new Uint8Array(768);
        for (let i = 0; i < 256; ++i) palette.set(bytes.subarray(128+i*4,131+i*4),3*i);
        return {...rawDDS(bytes,1152,width,height,'P'),palette};
    }
    if (!(flags & 4)) throw new Error('unsupported DDS pixel format');
    const fourCC = String.fromCharCode(...bytes.subarray(84,88));
    let kind, signed = fourCC === 'BC5S', pos = 128;
    if (fourCC === 'DX10') {
        validLength(bytes,128,20);
        const dxgi = u32(128);
        pos = 148;
        if ([27,28,29].includes(dxgi)) return rawDDS(bytes,pos,width,height,'RGBA');
        if ([95,96,97,98,99].includes(dxgi)) {
            const length = Math.ceil(width / 4) * Math.ceil(height / 4) * 16;
            validLength(bytes,pos,length);
            return decodeBptc(bytes.subarray(pos,pos+length),width,height,dxgi);
        }
        kind = ({70:1,71:1,73:2,74:2,76:3,77:3,79:4,80:4,82:5,83:5,84:5})[dxgi];
        signed = dxgi === 84;
    } else kind = ({DXT1:1,DXT3:2,DXT5:3,ATI1:4,BC4U:4,ATI2:5,BC5U:5,BC5S:5})[fourCC];
    if (!kind) throw new Error('unsupported DDS compression');
    return decodeBCBlocks(bytes,pos,width,height,kind,signed);
}

export function encodeDDS({width,height,data}) {
    // Function Collage saves a final RGB image with Pillow's default options.
    const bytes = new Uint8Array(128+width*height*3), view = littleView(bytes);
    const header = [0x20534444,124,4111,height,width,width*3,0,0,...Array(11).fill(0),
        32,64,0,24,0xff0000,0xff00,0xff,0,4096,0,0,0,0];
    header.forEach((value,i) => view.setUint32(i*4,value,true));
    for (let i = 0, p = 128; i < data.length; i += 3, p += 3) {
        bytes[p] = data[i+2];
        bytes[p+1] = data[i+1];
        bytes[p+2] = data[i];
    }
    return bytes;
}
