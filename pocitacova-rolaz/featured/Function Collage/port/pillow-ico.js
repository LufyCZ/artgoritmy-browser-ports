import {convertRGB, decodeDIB, decodePNG, dibInfo, encodePNG, isDIB, resize} from './pillow.js';
import {PillowRasterError} from './pillow-errors.js';

const iconSizes = [16, 24, 32, 48, 64, 128, 256];
const invalid = () => { throw new Error('invalid ICO image'); };

export function decodeCUR(bytes) {
    if (bytes.length < 6) return null;
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const count = view.getUint16(4,true);
    let best = -1;
    for (let entry = 0; entry < count; entry++) {
        const offset = 6 + 16 * entry;
        if (offset + 2 > bytes.length) return null;
        // Pillow compares the stored dimension bytes independently.
        if (best < 0 || bytes[offset] > bytes[best] && bytes[offset+1] > bytes[best+1])
            best = offset;
    }
    if (best < 0 || best + 16 > bytes.length) return null;
    const headerOffset = view.getUint32(best+12,true);
    const offset = headerOffset || 6 + count * 16;
    if (offset + 4 > bytes.length) return null;
    const frame = bytes.subarray(offset);
    const headerSize = view.getUint32(offset,true);
    if (headerSize > frame.length) throw new Error('Truncated File Read');
    if (!isDIB(frame)) throw new Error(`Unsupported BMP header type (${headerSize})`);
    const bits = view.getUint16(offset + (headerSize === 12 ? 10 : 14),true);
    if (![1,4,8,16,24,32].includes(bits)) throw new Error(`Unsupported BMP pixel depth (${bits})`);
    const {width,signedHeight,depth,compression,raster} = dibInfo(frame);
    const height = Math.floor(Math.abs(signedHeight)/2);
    if (!height) return null;
    if (![0,1,2,3].includes(compression)) throw new Error(`Unsupported BMP compression (${compression})`);
    if (compression !== 1 && compression !== 2) {
        const stride = Math.ceil(width*depth/32)*4;
        const available = frame.length-raster;
        if (stride*height > available)
            throw new PillowRasterError(`image file is truncated (${available % stride} bytes not processed)`);
    }
    // The DIB height includes the AND mask. Pillow 12.1 only reads the XOR raster.
    return decodeDIB(frame,height,frame.length,{rawAlpha:headerOffset === 22});
}

export async function decodeICO(bytes) {
    if (bytes.length < 6) invalid();
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if (view.getUint32(0,true) !== 0x10000) invalid();
    const count = view.getUint16(4,true), directoryEnd = 6 + count*16;
    if (!count || directoryEnd > bytes.length) invalid();
    let best;
    for (let i=0;i<count;i++) {
        const at = 6+i*16, width = bytes[at] || 256, height = bytes[at+1] || 256;
        const bits = view.getUint16(at+6,true);
        const rank = bits || (bytes[at+2] && Math.ceil(Math.log2(bytes[at+2]))) || 256;
        const area = width*height;
        // Pillow prefers the largest area and then the *lower* color depth.
        if (!best || area>best.area || area===best.area && rank<best.rank) {
            best = {area,rank,bits,size:view.getUint32(at+8,true),offset:view.getUint32(at+12,true)};
        }
    }
    const {size,offset,bits} = best;
    if (size<8 || offset<directoryEnd || offset+size>bytes.length) invalid();
    const frame = bytes.subarray(offset,offset+size);
    if (frame[0]===137 && frame[1]===80 && frame[2]===78 && frame[3]===71 &&
        frame[4]===13 && frame[5]===10 && frame[6]===26 && frame[7]===10) return decodePNG(frame);
    const {width,signedHeight,depth,compression,raster} = dibInfo(frame);
    const height = Math.floor(Math.abs(signedHeight)/2);
    if (width<1 || width>256 || height<1 || height>256 || ![1,4,8,16,24,32].includes(depth)) invalid();
    const stride = Math.ceil(width*depth/32)*4, maskStride = Math.ceil(width/32)*4;
    const mask = size-maskStride*height, xorLimit = bits===32?size:mask;
    if (raster>xorLimit || compression!==1 && compression!==2 && raster+stride*height>xorLimit ||
        bits===32 && raster+width*height*4>size) invalid();
    // Reuse BMP pixel and palette decoding, excluding the ICO opacity mask.
    const rgb = convertRGB(decodeDIB(frame,height,xorLimit));
    const data = new Uint8Array(width*height*4);
    for (let y=0;y<height;y++) {
        const bottom=height-1-y;
        for (let x=0;x<width;x++) {
            const s=(y*width+x)*3, dest=(y*width+x)*4;
            data.set(rgb.data.subarray(s,s+3),dest);
            data[dest+3] = bits===32 ? frame[raster+bottom*width*4+x*4+3] :
                (frame[mask+bottom*maskStride+(x>>3)] & (128>>(x&7))) ? 0 : 255;
        }
    }
    return {width,height,mode:'RGBA',data};
}

function closestAspect(value, error) {
    const low = Math.floor(value), high = Math.ceil(value);
    return Math.max(1, error(high) < error(low) ? high : low);
}

// Pillow's default ICO contains an ascending directory of PNG thumbnails.
export async function encodeICO(im) {
    const aspect = im.width / im.height, frames = [];
    for (const size of iconSizes) {
        if (size > Math.min(im.width, im.height)) break;
        const width = aspect <= 1 ? closestAspect(size * aspect, n => Math.abs(aspect - n / size)) : size;
        const height = aspect > 1 ? closestAspect(size / aspect, n => n ? Math.abs(aspect - size / n) : 0) : size;
        const frame = width === im.width && height === im.height ? im : resize(im, width, height, 'LANCZOS');
        frames.push({width, height, png: await encodePNG(frame)});
    }

    let offset = 6 + frames.length * 16;
    const bytes = new Uint8Array(offset + frames.reduce((sum, {png}) => sum + png.length, 0));
    const header = new DataView(bytes.buffer);
    header.setUint16(2, 1, true);
    header.setUint16(4, frames.length, true);
    for (let i = 0; i < frames.length; ++i) {
        const p = 6 + i * 16, {width, height, png} = frames[i];
        bytes[p] = width % 256;
        bytes[p + 1] = height % 256;
        header.setUint16(p + 6, 32, true);
        header.setUint32(p + 8, png.length, true);
        header.setUint32(p + 12, offset, true);
        bytes.set(png, offset);
        offset += png.length;
    }
    return bytes;
}
