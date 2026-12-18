const source = new URL('./heart-mask.wasm', import.meta.url);
const bytes = source.protocol === 'file:' && typeof process !== 'undefined' && process.versions?.node
    ? await (await import('node:fs/promises')).readFile(source)
    : await fetch(source).then(response => {
        if (!response.ok) throw new Error('JavaFX polygon rasterizer unavailable');
        return response.arrayBuffer();
    });
const {instance: {exports: wasm}} = await WebAssembly.instantiate(bytes);
wasm._initialize();

const joins = {MITER: 0, ROUND: 1, BEVEL: 2};
const div255 = value => (value * 257 + 257) >> 16;
const f = Math.fround;
const low = 0.22385762508460333, high = 1 - low;
// EllipseIterator starts at the rightmost point and traces four cubic segments.
const ELLIPSE = [1,.5, 1,high,high,1,.5,1, low,1,0,high,0,.5,
    0,low,low,0,.5,0, high,0,1,low,1,.5];

export function blendShapePixel(pixels, i, r, g, b, alpha) {
    if (!alpha) return;
    const inverse = 255 - alpha;
    pixels[i] = div255(r * alpha + inverse * pixels[i]);
    pixels[i + 1] = div255(g * alpha + inverse * pixels[i + 1]);
    pixels[i + 2] = div255(b * alpha + inverse * pixels[i + 2]);
    pixels[i + 3] = div255(255 * alpha + inverse * pixels[i + 3]);
}

export function paintEllipse(width, height, shape, [r, g, b, alpha], pixels) {
    const x = f(shape.x), y = f(shape.y), w = f(shape.radiusX), h = f(shape.radiusY);
    if (!(w > 0 && h > 0) || !alpha) return true;
    const left = Math.max(0, Math.floor(x)), top = Math.max(0, Math.floor(y));
    const right = Math.min(width, Math.ceil(x + w)), bottom = Math.min(height, Math.ceil(y + h));
    if (left >= right || top >= bottom) return true;
    const points = wasm.malloc(ELLIPSE.length * 4), bounds = wasm.malloc(16);
    const mask = wasm.malloc((right - left) * (bottom - top));
    try {
        if (!points || !bounds || !mask) return false;
        const path = new Float32Array(wasm.memory.buffer, points, ELLIPSE.length);
        for (let i = 0; i < path.length; i += 2) {
            path[i] = x + w * ELLIPSE[i];
            path[i + 1] = y + h * ELLIPSE[i + 1];
        }
        wasm.heart_ellipse(points, left, top, right - left, bottom - top, bounds, mask);
        const [l, t, rr, bb] = new Int32Array(wasm.memory.buffer, bounds, 4);
        const stride = rr - l;
        if (stride <= 0 || bb <= t) return true;
        const coverage = new Uint8Array(wasm.memory.buffer, mask, stride * (bb - t));
        for (let yy = t, m = 0; yy < bb; yy++) {
            for (let xx = l, i = 4 * (yy * width + l); xx < rr; xx++, i += 4) {
                blendShapePixel(pixels, i, r, g, b, ((coverage[m++] + 1) * alpha) >> 8);
            }
        }
        return true;
    } finally {
        wasm.free(mask); wasm.free(bounds); wasm.free(points);
    }
}
export function supportsPolygonRaster(width, height) {
    return width <= 16384 && height <= 16384 && width * height <= 16777216;
}

// Curved glyphs and rotated text decorations use the same path consumer as
// the heart. The encoded op is followed by 2, 4, or 6 float coordinates.
export function paintPrismPath(pixels,width,height,vertices,[r,g,b,a]) {
    if(!vertices.length || !a)return true;
    if(!supportsPolygonRaster(width,height))return false;
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(let i=0;i<vertices.length;){
        const op=vertices[i++],end=i+(op===4?0:op<2?2:op===2?4:6);
        for(;i<end;i+=2){
            minX=Math.min(minX,vertices[i]);maxX=Math.max(maxX,vertices[i]);
            minY=Math.min(minY,vertices[i+1]);maxY=Math.max(maxY,vertices[i+1]);
        }
    }
    const left=Math.max(0,Math.floor(minX)),right=Math.min(width,Math.ceil(maxX));
    const top=Math.max(0,Math.floor(minY)),bottom=Math.min(height,Math.ceil(maxY));
    if(!(right>left && bottom>top))return true;
    const path=wasm.malloc(vertices.length*4), bounds=wasm.malloc(16), mask=wasm.malloc((right-left)*(bottom-top));
    try {
        if(!path || !bounds || !mask)return false;
        new Float32Array(wasm.memory.buffer,path,vertices.length).set(vertices);
        wasm.prism_path(path,vertices.length,left,top,right-left,bottom-top,bounds,mask);
        const [l,t,rr,bb]=new Int32Array(wasm.memory.buffer,bounds,4);
        if(rr<=l || bb<=t)return true;
        const coverage=new Uint8Array(wasm.memory.buffer,mask,(rr-l)*(bb-t));
        for(let y=t,m=0;y<bb;y++){
            for(let x=l,i=4*(y*width+l);x<rr;x++,i+=4)
                blendShapePixel(pixels,i,r,g,b,((coverage[m++]+1)*a)>>8);
        }
        return true;
    } finally {
        wasm.free(path);wasm.free(bounds);wasm.free(mask);
    }
}

export function renderPolygon(width, height, x, y, fill, stroke, strokeWidth, join, pixels) {
    // Limit this worker to the numeric range of the original 8×8 renderer's
    // fixed subpixel bounds. Unsupported sizes keep the browser fallback.
    if (!supportsPolygonRaster(width, height) || x.length > y.length ||
        x.some(v => !(Math.abs(v) < 16777216)) || y.some(v => !(Math.abs(v) < 16777216))) return null;
    pixels ??= new Uint8ClampedArray(width * height * 4);
    if (x.length < 2) return pixels;
    const points = wasm.malloc(x.length * 8), bounds = wasm.malloc(16), mask = wasm.malloc(width * height);
    try {
        if (!points || !bounds || !mask) return null;
        const vertices = new Float32Array(wasm.memory.buffer, points, x.length * 2);
        for (let i = 0; i < x.length; i++) {
            vertices[2 * i] = x[i];
            vertices[2 * i + 1] = y[i];
        }
        if (x.length >= 3) paint(fill, 0);
        paint(stroke, strokeWidth);
    } finally {
        wasm.free(mask); wasm.free(bounds); wasm.free(points);
    }
    return pixels;

    function paint([r, g, b, opacity], lineWidth) {
        const a = Math.trunc(opacity);
        if (!a) return;
        wasm.heart_mask(points, x.length, width, height, lineWidth, joins[join] ?? 0, bounds, mask);
        const [left, top, right, bottom] = new Int32Array(wasm.memory.buffer, bounds, 4);
        const stride = right - left;
        if (stride <= 0 || bottom <= top) return;
        const coverage = new Uint8Array(wasm.memory.buffer, mask, stride * (bottom - top));
        for (let y = top, m = 0; y < bottom; y++) {
            for (let x = left, i = 4 * (y * width + left); x < right; x++, i += 4) {
                blendShapePixel(pixels, i, r, g, b, ((coverage[m++] + 1) * a) >> 8);
            }
        }
    }
}

export function paintLayerOverOpaque(target, layer) {
    for (let i = 0; i < layer.length; i += 4) {
        const inverse = 255 - layer[i + 3];
        for (let k = 0; k < 3; k++) target[i + k] = layer[i + k] + div255(inverse * target[i + k]);
    }
}
