import {Inflate} from '../pako/inflate.mjs';

const sRGBGamma = [0,0,177,143];
const sRGBChromaticity = [31270,32900,64000,33000,30000,60000,15000,6000];

export function collectPngColorChunk(color,type,payload) {
    if (type === 0x73524742 && payload.length === 1) color.sRGB = payload[0];
    if (type === 0x67414d41 && payload.length === 4) color.gamma = payload.slice();
    if (type === 0x6348524d && payload.length === 32) color.chromaticity = payload.slice();
    if (type === 0x69434350) color.profileChunk = payload;
}

function packWords(words) {
    const bytes = new Uint8Array(words.length*4);
    const view = new DataView(bytes.buffer);
    words.forEach((value,index) => view.setUint32(index*4,value));
    return bytes;
}

function readProfile(chunk) {
    const separator = chunk.indexOf(0);
    if (separator < 1 || separator > 79 || chunk[separator+1] !== 0) return null;
    const inflater = new Inflate();
    inflater.push(chunk.subarray(separator+2),true);
    const profile = inflater.result;
    if (!profile || profile.length < 132) return null;
    const view = new DataView(profile.buffer,profile.byteOffset,profile.byteLength);
    if (view.getUint32(0) !== profile.length || view.getUint32(36) !== 0x61637370) return null; // acsp
    return {profile,view,profileName:chunk.slice(0,separator)};
}

function rgbProfileTags(profile) {
    const count = profile.getUint32(128);
    if (count > (profile.byteLength-132)/12) return new Map();
    const tags = new Map();
    for (let i=0;i<count;i++) {
        const entry = 132+12*i, offset = profile.getUint32(entry+4), size = profile.getUint32(entry+8);
        if (offset+size > profile.byteLength || size < 12) continue;
        tags.set(profile.getUint32(entry),new DataView(profile.buffer,profile.byteOffset+offset,size));
    }
    return tags;
}

function rgbCurveGamma(tags) {
    // A PNG gAMA scalar comes from the green channel's version 2 curve.
    const curve = tags.get(0x67545243); // gTRC
    if (!curve || curve.getUint32(0) !== 0x63757276) return; // curv
    if (curve.getUint32(8) !== 1) return packWords([100000]);
    const exponent = curve.byteLength >= 14 ? curve.getUint16(12) : 0;
    if (exponent) return packWords([25600000/exponent]);
}

function rgbChromaticity(tags) {
    const colorants = [0x7258595a,0x6758595a,0x6258595a].map(key => tags.get(key));
    if (colorants.some(value => !value || value.byteLength < 20 || value.getUint32(0) !== 0x58595a20)) return;
    const rows = colorants.map(value => [8,12,16].map(offset => value.getInt32(offset)));
    // GDI+ sums the matrix columns after converting each component to
    // 14 fractional bits. It normalizes that white point and the three
    // primaries with denominators truncated component by component.
    const white = rows[0].map((_,index) => rows.reduce((sum,row) => sum+(row[index] >> 2),0));
    const sum14 = row => row.reduce((sum,value) => sum+(value >> 2),0)*4;
    const pairs = [white,...rows].map(row => [row,sum14(row)]);
    if (pairs.some(([,sum]) => sum <= 0)) return;
    return packWords(pairs.flatMap(([row,sum]) => row.slice(0,2).map(value => Math.round(value*100000/sum))));
}

export function windowsPngColor({profileChunk,gamma,chromaticity,sRGB}) {
    const embedded = profileChunk && readProfile(profileChunk);
    if (embedded) {
        const {profile,view,profileName} = embedded;
        if (view.getUint8(8) === 2 && view.getUint32(16) === 0x52474220) { // RGB
            const tags = rgbProfileTags(view);
            return {icc:profile,profileName,gamma:rgbCurveGamma(tags) ?? gamma,chromaticity:rgbChromaticity(tags) ?? chromaticity};
        }
        return {icc:profile,profileName,gamma,chromaticity};
    }
    if (sRGB !== undefined) return {gamma:sRGBGamma,chromaticity:chromaticity ? packWords(sRGBChromaticity) : undefined};
    if (gamma || chromaticity) return {gamma,chromaticity};
}
