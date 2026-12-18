// These formats are written from the app's RGB collage, not the canvas preview.
export function encodeTGA({width, height, data}) {
    const bytes = new Uint8Array(18 + data.length + 26), view = new DataView(bytes.buffer);
    bytes[2] = 2; // Uncompressed true color, origin at the lower left.
    view.setUint16(12, width, true);
    view.setUint16(14, height, true);
    bytes[16] = 24;
    let at = 18;
    for (let y = height - 1; y >= 0; y--) for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 3;
        bytes[at++] = data[p + 2];
        bytes[at++] = data[p + 1];
        bytes[at++] = data[p];
    }
    bytes.set(new TextEncoder().encode('TRUEVISION-XFILE.'), at + 8);
    return bytes;
}

export function encodePCX({width, height, data}) {
    const stride = width + (width & 1);
    const bytes = new Uint8Array(128 + height * stride * 6), view = new DataView(bytes.buffer);
    bytes.set([10, 5, 1, 8]);
    for (const [at, n] of [[8, width - 1], [10, height - 1], [12, 100], [14, 100],
        [66, stride], [68, 1], [70, width], [72, height]]) view.setUint16(at, n, true);
    bytes.fill(255, 40, 64);
    bytes[65] = 3;
    let at = 128;
    for (let y = 0; y < height; y++) {
        const base = y * width * 3;
        for (let channel = 0; channel < 3; channel++) {
            for (let x = 0; x < width;) {
                const value = data[base + x * 3 + channel];
                let run = 1;
                while (run < 63 && x + run < width && data[base + (x + run) * 3 + channel] === value) run++;
                if (run > 1 || value >= 192) bytes[at++] = 192 | run;
                bytes[at++] = value;
                x += run;
            }
            if (stride !== width) bytes[at++] = 0;
        }
    }
    return bytes.subarray(0, at);
}

export function encodeQOI({width, height, data}) {
    const bytes = new Uint8Array(14 + width * height * 4 + 8);
    const view = new DataView(bytes.buffer);
    bytes.set([113, 111, 105, 102]); // qoif
    view.setUint32(4, width);
    view.setUint32(8, height);
    bytes.set([3, 1], 12); // RGB and Pillow's default linear colorspace flag.
    const seen = new Int32Array(64).fill(-1);
    let at = 14, run = 0, last = 0;
    const flush = () => { if (run) bytes[at++] = 192 | (run - 1); run = 0; };
    const delta = (a, b) => ((a - b + 128) & 255) - 128;
    for (let p = 0; p < data.length; p += 3) {
        const r = data[p], g = data[p + 1], b = data[p + 2];
        const pixel = (r << 16) | (g << 8) | b;
        if (pixel === last) {
            if (++run === 62) flush();
            continue;
        }
        flush();
        const index = (r * 3 + g * 5 + b * 7 + 255 * 11) & 63;
        if (seen[index] === pixel) bytes[at++] = index;
        else {
            seen[index] = pixel;
            const dr = delta(r, last >> 16), dg = delta(g, (last >> 8) & 255), db = delta(b, last & 255);
            const drg = delta(dr, dg), dbg = delta(db, dg);
            if (dr >= -2 && dr <= 1 && dg >= -2 && dg <= 1 && db >= -2 && db <= 1) {
                bytes[at++] = 64 | ((dr + 2) << 4) | ((dg + 2) << 2) | (db + 2);
            } else if (dg >= -32 && dg <= 31 && drg >= -8 && drg <= 7 && dbg >= -8 && dbg <= 7) {
                bytes[at++] = 128 | (dg + 32);
                bytes[at++] = ((drg + 8) << 4) | (dbg + 8);
            } else {
                bytes[at++] = 254;
                bytes[at++] = r;
                bytes[at++] = g;
                bytes[at++] = b;
            }
        }
        last = pixel;
    }
    flush();
    bytes[at + 7] = 1;
    return bytes.subarray(0, at + 8);
}
