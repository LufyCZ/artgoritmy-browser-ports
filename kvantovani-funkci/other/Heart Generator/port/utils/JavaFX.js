export function javaInt(value) {
    return Number.isNaN(value) ? 0 : Math.max(-2147483648, Math.min(2147483647, Math.trunc(value)));
}

export function rgba(color) {
    if (color.startsWith('rgba(')) {
        const values = color.slice(5, -1).split(',').map(Number);
        return [values[0], values[1], values[2], values[3] * 255];
    }
    return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16),
        parseInt(color.slice(5, 7), 16), color.length === 9 ? parseInt(color.slice(7, 9), 16) : 255];
}

export function hsbToRgb(hue, saturation, brightness) {
    const h = ((hue % 360 + 360) % 360) / 60, sector = Math.floor(h), fraction = h - sector;
    const p = brightness * (1 - saturation), q = brightness * (1 - saturation * fraction), t = brightness * (1 - saturation * (1 - fraction));
    return [[brightness,t,p], [q,brightness,p], [p,brightness,t], [p,q,brightness], [t,p,brightness], [brightness,p,q]][sector];
}

export function rgbToHsb(r, g, b) {
    const min = Math.min(r, g, b), max = Math.max(r, g, b), difference = max - min;
    const saturation = max !== 0 ? difference / max : 0;
    let hue = 0;
    if (saturation !== 0) {
        const rc = (max - r) / difference, gc = (max - g) / difference, bc = (max - b) / difference;
        hue = r === max ? bc - gc : g === max ? 2 + rc - bc : 4 + gc - rc;
        hue /= 6;
        if (hue < 0) hue++;
    }
    return [hue * 360, saturation, max];
}

// Work in our own premultiplied float buffer; only unpremultiply when blitting.
export function premultiply(bytes) {
    const result = new Float32Array(bytes.length);
    for (let i = 0; i < bytes.length; i += 4) {
        const alpha = bytes[i + 3] / 255;
        for (let c = 0; c < 3; c++) result[i + c] = bytes[i + c] / 255 * alpha;
        result[i + 3] = alpha;
    }
    return result;
}

export function unpremultiply(data) {
    const bytes = new Uint8ClampedArray(data.length);
    for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        for (let c = 0; c < 3; c++) bytes[i + c] = alpha > 0 ? Math.floor(data[i + c] / alpha * 255 + 0.5) : 0;
        bytes[i + 3] = Math.floor(alpha * 255 + 0.5);
    }
    return bytes;
}

export function boxPassSize(radius) {
    const f = Math.fround;
    return Math.max(1, Math.floor(f(f(2 * f(radius) + 1) / 3) + 0.5));
}

export function boxKernel(radius, spread = 0) {
    const size = boxPassSize(radius);
    const length = Math.ceil(size) | 1;
    let kernel = Array(length).fill(1);
    kernel[0] = kernel[length - 1] = 1 - (length - size) / 2;
    for (let pass = 1; pass < 3; pass++) {
        const next = Array(kernel.length + length - 1).fill(0);
        for (let i = 0; i < kernel.length; i++) for (let j = 0; j < length; j++) next[i + j] += kernel[i];
        // BoxRenderState's expanding prefix includes the first input
        // weight once more at the boundary with its rolling window.
        if (length < next.length) next[length] += kernel[0];
        kernel = next;
    }
    let sum = kernel.reduce((a, b) => a + b, 0);
    sum += (1 - sum) * Math.fround(spread);
    return Float32Array.from(kernel, n => n / sum);
}

export function gaussianKernel(radius) {
    const f = Math.fround;
    const pad = Math.ceil(radius), result = new Float32Array(2 * pad + 1);
    const sigma = f(radius / 3), sigma22 = Math.max(1.401298464324817e-45, f(f(2 * sigma) * sigma));
    let sum = 0;
    for (let i = -pad; i <= pad; i++) {
        const value = f(Math.exp(f(-(i * i) / sigma22)));
        result[i + pad] = value; sum = f(sum + value);
    }
    for (let i = 0; i < result.length; i++) result[i] = f(result[i] / sum);
    return result;
}

export function convolve(data, width, height, channels, kernel, vertical) {
    const result = new Float32Array(data.length), pad = kernel.length >> 1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const dest = (y * width + x) * channels;
        for (let c = 0; c < channels; c++) {
            let sum = 0;
            for (let k = 0; k < kernel.length; k++) {
                const sx = vertical ? x : x + k - pad, sy = vertical ? y + k - pad : y;
                if (sx >= 0 && sx < width && sy >= 0 && sy < height)
                    sum = Math.fround(sum + Math.fround(data[(sy * width + sx) * channels + c] * kernel[k]));
            }
            result[dest + c] = Math.max(0, Math.min(1, sum));
        }
    }
    return result;
}

export function dropShadow(data, width, height, effect) {
    const horizontal = boxKernel(effect.radius), vertical = boxKernel(effect.radius, effect.spread);
    const pad = horizontal.length >> 1, aw = width + pad * 2, ah = height + pad * 2;
    let alpha = new Float32Array(aw * ah);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) alpha[(y + pad) * aw + x + pad] = data[(y * width + x) * 4 + 3];
    alpha = convolve(alpha, aw, ah, 1, horizontal, false);
    alpha = convolve(alpha, aw, ah, 1, vertical, true);
    const color = rgba(effect.color).map(c => Math.fround(c / 255));
    const dx = javaInt(effect.offsetX), dy = javaInt(effect.offsetY);
    const result = new Float32Array(data.length);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4, sx = x - dx + pad, sy = y - dy + pad;
        const a = sx >= 0 && sx < aw && sy >= 0 && sy < ah ? alpha[sy * aw + sx] * color[3] : 0;
        for (let c = 0; c < 3; c++) result[i + c] = data[i + c] + a * color[c] * (1 - data[i + 3]);
        result[i + 3] = data[i + 3] + a * (1 - data[i + 3]);
    }
    return result;
}

export function bloom(data, width, height, threshold) {
    const bright = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 4) {
        const luminosity = Math.fround(Math.fround(data[i] * 0.2125) + Math.fround(data[i + 1] * 0.7154) + Math.fround(data[i + 2] * 0.0721));
        if (luminosity > Math.fround(threshold) * data[i + 3]) bright.set(data.subarray(i, i + 4), i);
    }
    const kernel = gaussianKernel(10);
    const blurred = convolve(convolve(bright, width, height, 4, kernel, false), width, height, 4, kernel, true);
    const result = new Float32Array(data.length);
    // JavaFX 8 Bloom uses Blend.Mode.ADD. Its shader caps the sum in the
    // overlapping alpha, not on the entire premultiplied channel.
    for (let i = 0; i < data.length; i += 4) {
        const bottomAlpha = data[i + 3], topAlpha = blurred[i + 3];
        for (let c = 0; c < 4; c++) {
            const bottom = data[i + c], top = blurred[i + c];
            const overlap = Math.max(0, bottom * topAlpha + top * bottomAlpha - bottomAlpha * topAlpha);
            result[i + c] = bottom + top - overlap;
        }
    }
    return result;
}

export function applyEffects(canvas, effects) {
    if (!effects.length) return;
    const gc = canvas.getContext('2d');
    let pixels = premultiply(gc.getImageData(0, 0, canvas.width, canvas.height).data);
    for (const effect of effects) pixels = effect.type === 'DropShadow' ? dropShadow(pixels, canvas.width, canvas.height, effect) : bloom(pixels, canvas.width, canvas.height, effect.threshold);
    gc.putImageData(new ImageData(unpremultiply(pixels), canvas.width, canvas.height), 0, 0);
}
