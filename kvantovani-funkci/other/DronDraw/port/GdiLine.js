const namedColors = {black: 0, red: 0xff0000, blue: 0x0000ff, white: 0xffffff};
const strokeInputLimit = 2 ** 29;
const strokeCoordinateLimit = 2 ** 23;
const singleBits = new Uint32Array(1);
const single = new Float32Array(singleBits.buffer);

function roundSingleDown(value) {
    single[0] = value;
    if (single[0] > value) {
        if (single[0] === 0) singleBits[0] = 0x80000001;
        else singleBits[0] += single[0] > 0 ? -1 : 1;
    }
    return single[0];
}

export function inkColor(css) {
    return typeof css === 'string' && /^#[\da-f]{6}$/i.test(css)
        ? Number.parseInt(css.slice(1), 16) : namedColors[css] ?? 0;
}

function cross(a, b, point) {
    return (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);
}

function hull(points) {
    points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const chain = ordered => {
        const part = [];
        for (const point of ordered) {
            while (part.length >= 2 && cross(part.at(-2), part.at(-1), point) <= 0) part.pop();
            part.push(point);
        }
        part.pop();
        return part;
    };
    return [...chain(points), ...chain(points.reverse())];
}

function outline(x1, y1, x2, y2, width) {
    // Measured thin GDI+ DrawLine coverage is the line swept by a one-pixel
    // diamond. Wider flat-cap pens sweep an oriented rectangle instead.
    if (width <= 1.5) {
        const diamond = (x, y) => [[x - .5, y], [x, y - .5], [x + .5, y], [x, y + .5]];
        return hull([...diamond(x1, y1), ...diamond(x2, y2)]);
    }
    // GDI+ rounds each Single operation toward negative infinity during
    // widening, including the two signed offsets before adding each vertex.
    const round = roundSingleDown;
    const dx = round(x2 - x1), dy = round(y2 - y1), radius = round(width / 2);
    const squaredLength = round(round(dx * dx) + round(dy * dy));
    const length = round(Math.sqrt(squaredLength));
    const nx = length ? round(dy / length) : dy;
    const ny = length ? -round(dx / length) : -dx;
    const endpoint = (x, y, side) => [
        round(x + round(side * radius * nx)),
        round(y + round(side * radius * ny)),
    ];
    return [endpoint(x1, y1, 1), endpoint(x2, y2, 1), endpoint(x2, y2, -1), endpoint(x1, y1, -1)];
}

export function scanStroke(width, height, x1, y1, x2, y2, penWidth, paint) {
    if (x1 === x2 && y1 === y2) return;
    if (Math.max(Math.abs(x1), Math.abs(y1), Math.abs(x2), Math.abs(y2), penWidth) > strokeInputLimit)
        throw new Error('Overflow error.');
    scanStrokeOutline(width, height, outline(x1, y1, x2, y2, penWidth), paint);
}

// Default pixel offset + AntiAlias: 8 horizontal by 4 vertical samples,
// anchored at -0.5 from the pixel center. The observed vertex threshold
// is upward on a 1/16-pixel grid. The 1/512-pixel boundary itself advances
// to the next grid point.
export function scanStrokeOutline(width, height, vertices, paint) {
    // At this smaller fixed-point limit GDI+ skips an unrepresentable
    // outline. It only reports overflow at the separate input limit.
    if (vertices.some(point => point.some(n => n < -strokeCoordinateLimit || n >= strokeCoordinateLimit))) return;
    const points = vertices.map(p => p.map(n => Math.floor(n * 16 + 31 / 32)));
    const edges = points.map((a, i) => {
        const b = points[(i + 1) % points.length];
        return a[1] <= b[1] ? [a, b] : [b, a];
    }).filter(([a, b]) => a[1] !== b[1]);
    const top = Math.ceil((Math.min(...points.map(p => p[1])) + 8) / 4);
    const bottom = Math.ceil((Math.max(...points.map(p => p[1])) + 8) / 4);
    const rowStart = Math.max(0, Math.floor(top / 4)), rowEnd = Math.min(height, Math.ceil(bottom / 4));
    const starts = new Int32Array(4), ends = new Int32Array(4);
    for (let y = rowStart; y < rowEnd; y++) {
        let n = 0, leftPixel = width, rightPixel = 0;
        for (let gy = Math.max(y * 4, top); gy < Math.min(y * 4 + 4, bottom); gy++) {
            const sy = gy * 4 - 8;
            let left = Infinity, right = -Infinity;
            for (const [[ax, ay], [bx, by]] of edges) {
                if (sy < ay || sy >= by) continue;
                // Evaluate the rational intersection before rounding up to
                // the horizontal sample index. This retains boundary ties.
                const rise = by - ay, scaled = ((ax + 8) * rise + (sy - ay) * (bx - ax)) / (2 * rise);
                left = Math.min(left, scaled);
                right = Math.max(right, scaled);
            }
            const start = Math.max(0, Math.ceil(left)), end = Math.min(width * 8, Math.ceil(right));
            if (start >= end) continue;
            starts[n] = start; ends[n++] = end;
            leftPixel = Math.min(leftPixel, start >> 3);
            rightPixel = Math.max(rightPixel, Math.ceil(end / 8));
        }
        for (let x = leftPixel; x < rightPixel; x++) {
            const l = x * 8, r = l + 8;
            let coverage = 0;
            for (let i = 0; i < n; i++) coverage += Math.max(0, Math.min(ends[i], r) - Math.max(l, starts[i]));
            if (coverage) paint(x, y, coverage);
        }
    }
}

const premul = (channel, alpha) => Math.floor((channel * alpha + 127) / 255);

export class InkSurface {
    constructor(image, background) {
        this.image = image;
        const color = inkColor(background);
        // Browser ImageData always presents RGBA bytes.
        const {data} = image;
        const r = color >>> 16, g = (color >>> 8) & 255, b = color & 255;
        for (let i = 0; i < data.length; i += 4) {
            data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
        }
    }

    drawGdiLine(css, penWidth, x1, y1, x2, y2, alpha) {
        const {width, height, data} = this.image, color = inkColor(css);
        // GDI+ premultiplies the pen once, then scales those RGB values and
        // alpha separately by the sample count before blending over the image.
        const r = premul(color >>> 16, alpha), g = premul((color >>> 8) & 255, alpha),
            b = premul(color & 255, alpha);
        scanStroke(width, height, x1, y1, x2, y2, penWidth, (x, y, coverage) => {
            const a = (alpha * coverage + 16) >> 5, back = 255 - a;
            const i = (y * width + x) * 4;
            data[i] = ((r * coverage + 16) >> 5) + premul(data[i], back);
            data[i + 1] = ((g * coverage + 16) >> 5) + premul(data[i + 1], back);
            data[i + 2] = ((b * coverage + 16) >> 5) + premul(data[i + 2], back);
        });
    }
}
