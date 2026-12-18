import { boxKernel, boxPassSize, gaussianKernel, javaInt, rgba } from './JavaFX.js';

const f = Math.fround;
const scalePixel = value => (value * 257 + 257) >> 16;
const clampByte = value => Math.max(0, Math.min(255, value));
const asByte = value => Math.trunc(clampByte(value));

function convolveBytes(input, width, height, channels, kernel, vertical, quantize, output = new Uint8Array(input.length)) {
    const radius = kernel.length >> 1;
    const step = (vertical ? width : 1) * channels;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const index = (y * width + x) * channels;
        const axis = vertical ? y : x, length = vertical ? height : width;
        const first = Math.max(0, radius - axis);
        const last = Math.min(kernel.length, length + radius - axis);
        for (let c = 0; c < channels; c++) {
            let value = 0, at = index + c + (first - radius) * step;
            for (let k = first; k < last; k++, at += step) value = f(value + f(input[at] * kernel[k]));
            output[index + c] = quantize(value);
        }
    }
    return output;
}

// With zero spread Prism runs actual box passes, quantizing each pass's
// sliding sum. Nonzero spread selects the normalized convolution peer.
function fixedBox(input, width, height, radius, vertical, emit) {
    const size = radius * 2 + 1, total = size * 255;
    const scale = Math.floor(0x7fffffff / total);
    const length = vertical ? height : width, lines = vertical ? width : height;
    const step = vertical ? width : 1, stride = vertical ? 1 : width;
    for (let line = 0; line < lines; line++) {
        const start = line * stride;
        let sum = 0;
        for (let pos = 0; pos <= radius && pos < length; pos++) sum += input[start + pos * step];
        for (let pos = 0; pos < length; pos++) {
            emit(start + pos * step, sum, size, total, scale);
            if (pos >= radius) sum -= input[start + (pos - radius) * step];
            if (pos + radius + 1 < length) sum += input[start + (pos + radius + 1) * step];
        }
    }
}
function fixedBoxShadow(alpha, width, height, radius, color) {
    const box = boxPassSize(radius) | 1;
    const half = box >> 1;
    let input = alpha, buffer = new Uint8Array(alpha.length);
    if (half) for (let pass = 0; pass <= 4; pass++) {
        fixedBox(input, width, height, half, pass >= 3, (at, sum, size, total, scale) => {
            buffer[at] = sum < size ? 0 : sum >= total ? 255 : (sum * scale) >> 23;
        });
        [input, buffer] = [buffer, input];
    }
    const result = new Uint8Array(alpha.length * 4);
    fixedBox(input, width, height, half, true, (at, sum, size, total, scale) => {
        if (sum < size) return;
        for (let c = 0; c < 4; c++) {
            result[4 * at + c] = sum >= total
                ? Math.trunc(f(color[c] * 255)) : (sum * Math.trunc(f(scale * color[c]))) >> 23;
        }
    });
    return result;
}

export function prismShadow(source, width, height, effect) {
    // Three 43-pixel box passes fit the native 128-tap filter bound.
    // Above that, the JavaFX 8 software peer produces a scaled shadow
    // intermediate that does not make it through the Canvas composite.
    if (boxPassSize(effect.radius) > 43) return source;
    const horizontal = boxKernel(effect.radius);
    const pad = horizontal.length >> 1, w = width + pad * 2, h = height + pad * 2;
    const alpha = new Uint8Array(w * h);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        alpha[(y + pad) * w + x + pad] = source[(y * width + x) * 4 + 3];
    }
    const color = rgba(effect.color).map(n => f(n / 255));
    for (let c = 0; c < 3; c++) color[c] = f(color[c] * color[3]);
    let shadow;
    if (effect.spread === 0) shadow = fixedBoxShadow(alpha, w, h, effect.radius, color);
    else {
        const row = convolveBytes(alpha, w, h, 1, horizontal, false, asByte);
        const filtered = convolveBytes(row, w, h, 1, boxKernel(effect.radius, effect.spread),
            true, clampByte, new Float32Array(row.length));
        shadow = new Uint8Array(filtered.length * 4);
        for (let i = 0; i < filtered.length; i++) for (let c = 0; c < 4; c++) {
            shadow[4 * i + c] = Math.trunc(f(filtered[i] * color[c]));
        }
    }
    const dx = javaInt(effect.offsetX), dy = javaInt(effect.offsetY);
    const result = new Uint8ClampedArray(source);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const sx = x - dx + pad, sy = y - dy + pad;
        if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
        const out = (y * width + x) * 4, blurred = (sy * w + sx) * 4;
        const inverse = 255 - source[out + 3];
        for (let c = 0; c < 4; c++) result[out + c] += scalePixel(shadow[blurred + c] * inverse);
    }
    return result;
}

const inv255 = f(1 / 255);
// ADD requests only the Canvas bounds, so both clipped Gaussian passes
// take the SIMD vector path. At a pixel center the sampler still scales
// each coefficient to byte range and back, rounding at both steps.
const gaussian = gaussianKernel(10).map(weight => f(f(weight * 255) * inv255));
const gaussianByte = v => v > 255 - 1 / 32 ? 255 : Math.trunc(v);
const unit = x => f(x * inv255);
export function prismBloom(source, width, height, threshold) {
    const bright = new Uint8Array(source.length);
    for (let i = 0; i < source.length; i += 4) {
        const luminosity = f(f(f(unit(source[i]) * f(0.2125)) + f(unit(source[i + 1]) * f(0.7154)))
            + f(unit(source[i + 2]) * f(0.0721)));
        if (luminosity > f(unit(source[i + 3]) * f(threshold))) {
            for (let c = 0; c < 4; c++) bright[i + c] = source[i + c];
        }
    }
    const rows = convolveBytes(bright, width, height, 4, gaussian, false, gaussianByte);
    const blurred = convolveBytes(rows, width, height, 4, gaussian, true, gaussianByte);
    const result = new Uint8ClampedArray(source.length);
    for (let i = 0; i < source.length; i += 4) {
        const a = unit(source[i + 3]), b = unit(blurred[i + 3]), both = f(a * b);
        // The native ADD peer works in normalized float32, clamps each
        // color to its premultiplied alpha, then truncates the scaled byte.
        const alpha = Math.min(1, f(f(a + b) - both));
        result[i + 3] = Math.trunc(f(alpha * 255));
        for (let c = 0; c < 3; c++) {
            const bottom = unit(source[i + c]), top = unit(blurred[i + c]);
            const overlap = Math.max(0, f(f(f(bottom * b) + f(top * a)) - both));
            const color = Math.max(0, Math.min(alpha, f(f(bottom + top) - overlap)));
            result[i + c] = Math.trunc(f(color * 255));
        }
    }
    return result;
}

export function applyPrismEffects(layer, width, height, effects) {
    for (const effect of effects) {
        layer = effect.type === 'DropShadow'
            ? prismShadow(layer, width, height, effect)
            : prismBloom(layer, width, height, effect.threshold);
    }
    return layer;
}

export function cropPrismLayer(layer, stride, width, height) {
    if (stride === width && layer.length === width * height * 4) return layer;
    const cropped = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        cropped.set(layer.subarray(y * stride * 4, (y * stride + width) * 4), y * width * 4);
    }
    return cropped;
}
