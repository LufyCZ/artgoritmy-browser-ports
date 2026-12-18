import { marlinCurves, paintMarlinOutline } from "./MarlinOutline.mjs";

const dejaVuSansStyles = ['', '-Bold', '-Oblique', '-BoldOblique'];
const serifStyles = ['', '-Bold', '-Italic', '-BoldItalic'];
const namedRegularStyles = ['-Regular', ...serifStyles.slice(1)];
const faceStyles = new Map([
    ['DejaVuSans',dejaVuSansStyles],
    ['DejaVuSansMono',dejaVuSansStyles],
    ['DejaVuSerif',serifStyles],
    ['NotoSerif',namedRegularStyles],
    ['NotoSans',namedRegularStyles],
    ['LiberationSans',namedRegularStyles],
    ['LiberationSerif',namedRegularStyles],
    ['LiberationMono',namedRegularStyles]
]);
const fontNames = new Set([...faceStyles].flatMap(([family,styles])=>styles.map(s=>family+s)));
const openTypeFiles = new Map([
    ['FreeMono','FreeMono.otf'], ['FreeSerif','FreeSerif.otf'], ['FreeSerifItalic','FreeSerifItalic.otf'],
    ['FreeSerifBold','FreeSerifBold.otf'], ['FreeSerifBoldItalic','FreeSerifBoldItalic.otf']
]);
for (const name of openTypeFiles.keys()) fontNames.add(name);
for (const family of ['NotoSansArabic','NotoSansHebrew','NotoNaskhArabic','NotoSerifHebrew','NotoSansDevanagari','NotoSerifDevanagari',
    'NotoSansBengali','NotoSerifBengali','NotoSansTamil','NotoSerifTamil','NotoSansTelugu','NotoSerifTelugu','NotoSansThai','NotoSerifThai'])
    for (const weight of ['Regular','Bold']) fontNames.add(family+'-'+weight);
fontNames.add('NotoSansGrantha-Regular').add('NotoSerifGrantha-Regular');
export function faceName(family,style) {
    const styles=faceStyles.get(family);
    return styles?family+styles[style&3]:null;
}

const faces = new Map();
let engine, rotation;

async function resource(name) {
    const url = new URL(name, import.meta.url);
    if (url.protocol === 'file:' && typeof process !== 'undefined' && process.versions?.node) {
        return (await import('node:fs/promises')).readFile(url);
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error('Java2D font raster asset unavailable');
    return response.arrayBuffer();
}

async function start() {
    // All font bytes are supplied by the caller. The FreeType module has
    // no preopened file descriptors and no host environment.
    let api;
    const noFile = () => 8; // WASI EBADF
    const { instance } = await WebAssembly.instantiate(await resource('./java2d-ft.wasm'), {
        wasi_snapshot_preview1: {
            environ_get: () => 0,
            environ_sizes_get(count, size) {
                const memory = new DataView(api.memory.buffer);
                memory.setUint32(count, 0, true); memory.setUint32(size, 0, true);
                return 0;
            },
            fd_close: noFile, fd_fdstat_get: noFile, fd_fdstat_set_flags: noFile,
            fd_prestat_get: noFile, fd_prestat_dir_name: noFile,
            fd_read: noFile, fd_seek: noFile, fd_write: noFile, path_open: noFile,
            proc_exit(code) { throw new Error('FreeType exited: ' + code); }
        }
    });
    api = instance.exports;
    api._initialize();
    return api;
}

export function loadSans(style) { return loadFace(faceName('DejaVuSans',style)); }
export function loadFace(name, syntheticItalic = false, syntheticBold = false) {
    if(!fontNames.has(name))return Promise.resolve(null);
    const key = name + (syntheticItalic ? ':italic' : '') + (syntheticBold ? ':bold' : '');
    if (!faces.has(key)) {
        const ready = Promise.all([
            engine ??= start(), resource('./fonts/' + (openTypeFiles.get(name) ?? name + '.ttf')),
            rotation ??= resource('./rotation.wasm').then(bytes=>WebAssembly.instantiate(bytes))
                .then(({instance})=>instance.exports)
        ]).then(([api, file, trig]) => {
            const p = api.malloc(file.byteLength);
            if (!p) throw new Error('Cannot allocate a FreeType font');
            new Uint8Array(api.memory.buffer, p, file.byteLength).set(new Uint8Array(file));
            const face = api.open_face(p, file.byteLength);
            if (!face) { api.free(p); throw new Error('FreeType cannot load the font'); }
            return new GlyphRaster(api, face, trig, file, syntheticItalic, syntheticBold);
        }).catch(() => null);
        faces.set(key, ready);
    }
    return faces.get(key);
}

const f = Math.fround;
const midpoint = ([x,y], [u,v]) => [(x + u) / 2, (y + v) / 2];
function distanceSquaredToSegment([x,y], [ax,ay], [bx,by]) {
    const dx = bx - ax, dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSq)) : 0;
    return (x - (ax + dx * t)) ** 2 + (y - (ay + dy * t)) ** 2;
}
// TextLayout's rotated baseline maps a FlatteningPathIterator with flatness
// 1 and the Java default subdivision limit of 10.
function flattenCurve(path, start, controls, end, depth = 0) {
    if (depth === 10 || controls.every(point => distanceSquaredToSegment(point, start, end) < 1)) {
        path.lineTo(...end);
        return;
    }
    const a = midpoint(start, controls[0]), d = midpoint(controls.at(-1), end);
    if (controls.length === 1) {
        const mid = midpoint(a, d);
        flattenCurve(path, start, [a], mid, depth + 1);
        flattenCurve(path, mid, [d], end, depth + 1);
    } else {
        const b = midpoint(...controls), l = midpoint(a, b), r = midpoint(b, d), mid = midpoint(l, r);
        flattenCurve(path, start, [a, l], mid, depth + 1);
        flattenCurve(path, mid, [r, d], end, depth + 1);
    }
}

const mul8 = (x, y) => ((x * y * 0x010101 + 0x800000) >>> 24);

function markPosition(api, entry, positions, baseX, advance, size) {
    if (entry.offsetFromPen)
        return [f(advance+f(entry.markX*size)),f(entry.markY*size)];
    if (entry.beforeBase) baseX = advance;
    const attachment = entry.attachment;
    if (!attachment)
        return [f(baseX+size*entry.markX),f(size*entry.markY)];

    const {index,units,base,mark} = attachment;
    const parent = entry.beforeBase ?
        (entry.parentMark ? markPosition(api,entry.parentMark,positions,baseX,advance,size) : [advance,0]) :
        positions[index];
    const [parentX,parentY,parentAdjustmentX,parentAdjustmentY] = parent;
    if (attachment.baseIsMark && parentAdjustmentX === undefined)
        return [f(baseX+size*entry.markX),f(size*entry.markY)];

    // The Java 8 adapter converts anchors back into font units before
    // subtracting the base advance, then converts the accumulated
    // adjustment back to pixels. Each operation uses float precision.
    const toPixels = f(f(size)/units), toUnits = f(units/f(size));
    const anchor = ({glyph,x,y,point}) => {
        const info = point === undefined ? 0 : api.layout_glyph_point?.(entry.face,glyph,point);
        if (!info) return [f(f(x*toPixels)*toUnits),f(f(y*toPixels)*toUnits)];
        const coords = new Int32Array(api.memory.buffer,info,2);
        return [f(coords[0]/64*toUnits),f(coords[1]/64*toUnits)];
    };
    const [baseAnchorX,baseAnchorY] = anchor(base);
    const [markAnchorX,markAnchorY] = anchor(mark);
    const dx = f(baseAnchorX-markAnchorX), dy = f(baseAnchorY-markAnchorY);
    const adjustX = attachment.baseIsMark ? f(dx+parentAdjustmentX) : f(dx-f((advance-parentX)*toUnits));
    const adjustY = attachment.baseIsMark ? f(dy+parentAdjustmentY) : f(dy+f(parentY*toUnits));
    return [f(advance+f(adjustX*toPixels)),f(adjustY*toPixels),adjustX,adjustY];
}

// Java's GlyphList takes a one-to-one path for Greek and Cyrillic as well as
// Latin. A code point outside Latin isn't, by itself, a reason to use TextLayout.
// Shaping ranges and format controls require a separate layout path.
// Simple supplementary code points map to one glyph plus an invisible JVM
// surrogate slot, which contributes neither pixels nor advance.
function needsLayout(char, code) {
    return /[\p{Cc}\p{Cf}\p{Cs}\p{M}\p{Zl}\p{Zp}]/u.test(char) ||
        (code >= 0x0590 && code <= 0x0fff) || (code >= 0x1100 && code <= 0x11ff) ||
        (code >= 0x1780 && code <= 0x17ff) || (code >= 0xfb1d && code <= 0xfdff) ||
        (code >= 0xfe70 && code <= 0xfeff);
}

function mapSegmentedOutline(contours, advances, cos, sin) {
    // TextLayout clips flattened contours to the advance interval of each
    // visual run before mapping them onto the rotated baseline.
    advances = advances.filter((advance,index) => !index || advance !== advances[index-1]);
    if (advances.length < 2)
        return contours.map(contour => contour.map(([u,v]) => [f(cos*u-sin*v),f(sin*u+cos*v)]));
    const mapped = [];
    let start = 0, x = 0, y = 0;
    for (let index = 1; index < advances.length; index++) {
        const width = advances[index]-advances[index-1];
        const nextX = x+cos*width, nextY = y+sin*width;
        const dx = nextX-x, dy = nextY-y;
        const length = Math.sqrt(dx*dx+dy*dy);
        const end = start+length;
        const cx = dx/(end-start), cy = dy/(end-start);
        const min = index === 1 ? -Infinity : start;
        const max = index === advances.length-1 ? Infinity : end;
        const map = (u,v) => [f(x+(u-start)*cx-v*cy),f(y+(u-start)*cy+v*cx)];
        for (const contour of contours) {
            const result = [];
            let [u,v] = contour[0];
            for (let i=1;i<=contour.length;i++) {
                const [nextU,nextV] = contour[i%contour.length];
                const forward = nextU >= u;
                if ((forward ? u < max && nextU >= min : nextU < max && u >= min) &&
                        (nextU !== u || nextV !== v)) {
                    const first = Math.max(min,Math.min(max,u));
                    const last = Math.max(min,Math.min(max,nextU));
                    const slope = nextU === u ? 0 : (nextV-v)/(nextU-u);
                    const a = map(first,v+slope*(first-u));
                    const b = map(last,nextV+slope*(last-nextU));
                    const prior = result.at(-1);
                    if (!prior || prior[0] !== a[0] || prior[1] !== a[1]) result.push(a);
                    result.push(b);
                }
                u = nextU;
                v = nextV;
            }
            if (result.length) mapped.push(result);
        }
        start = end;
        x = nextX;
        y = nextY;
    }
    return mapped;
}

class GlyphRaster {
    constructor(api,face,trig,file,syntheticItalic,syntheticBold) {
        this.api=api; this.face=face; this.trig=trig;
        this.syntheticItalic=syntheticItalic;
        this.syntheticBold=syntheticBold;
        this.fontBytes=new Uint8Array(file);
    }

    unhintedMask(glyph,size) {
        const {api,face}=this;
        if(!api.prepare_strike(face,size,1,0))return null;
        const info=api.prism_glyph(face,glyph);
        if(!info)return null;
        const [x,y,width,height,stride]=new Int32Array(api.memory.buffer,info,5);
        const mask=width&&height ?
            new Uint8Array(api.memory.buffer,api.glyph_buffer(face),stride*height).slice() : new Uint8Array();
        return {x,y,width,height,stride,mask};
    }

    unhintedOutline(glyph,size) {
        const {api,face}=this;
        if(!api.prepare_strike(face,size,1,0))return null;
        const info=api.outline_glyph(face,glyph);
        if(!info)return null;
        const [length,,offset]=new Int32Array(api.memory.buffer,info,3);
        // The bridge's reusable buffer is in 26.6 font units.
        return new Int32Array(api.memory.buffer,offset,length).slice();
    }

    glyphFor(codePoint) {
        return this.api.glyph_index(this.face,codePoint);
    }

    glyphEntry(glyph) {
        const entry = {face:this.face,glyph};
        if (this.syntheticItalic) entry.syntheticItalic = true;
        if (this.syntheticBold) entry.syntheticBold = true;
        return entry;
    }

    glyphs(text, physicalFace = false, fallback) {
        const glyphs = [];
        for (const char of text) {
            const code = char.codePointAt(0);
            if (needsLayout(char, code)) return null;
            const glyph = this.glyphFor(code);
            // Physical Java fonts have no composite fallback slot. Render
            // their .notdef glyph, and only use a known slot for logical faces.
            if (!glyph && !physicalFace) {
                const raster = fallback?.(code);
                const alternate = raster?.api.glyph_index(raster.face, code);
                if (!alternate) return null;
                glyphs.push(raster.glyphEntry(alternate));
            } else glyphs.push(glyph);
        }
        return glyphs;
    }

    outline(glyphs, size, flatten, path = new Path2D(), runStarts, advances) {
        const api = this.api, prepared = new Set();
        const positions = glyphs.some(entry => entry.attachment) ? [] : null;
        let x = 0, adjustment = 0, baseX = 0, haveContour = false, previous;
        for (const [index,entry] of glyphs.entries()) {
            if (runStarts?.has(index)) advances.push(f(x + adjustment));
            const primary = typeof entry === 'number';
            const face = primary ? this.face : entry.face, glyph = primary ? entry : entry.glyph;
            const mark = !primary && entry.markX !== undefined;
            if (entry.penAdjustmentX) adjustment += entry.penAdjustmentX * size;
            const pen = f(x + adjustment);
            if (!mark) baseX = pen;
            if (!prepared.has(face)) {
                const style = primary ? this : entry;
                if (!api.prepare_strike(face, size, 1, 0, style.syntheticItalic, style.syntheticBold)) return null;
                prepared.add(face);
            }
            const position = mark ? markPosition(api,entry,positions,baseX,pen,size) : [pen,0];
            const [shiftX,shiftY] = position;
            positions?.push(position);
            const info = api.outline_glyph(face, glyph);
            if (!info) return null;
            const [length, advance, offset] = new Int32Array(api.memory.buffer, info, 3);
            const points = new Int32Array(api.memory.buffer, offset, length);
            for (let i = 0; i < length;) {
                const op = points[i++], a = [shiftX + points[i++] / 64, shiftY + points[i++] / 64];
                if (op <= 1) {
                    if (op === 0) {
                        if (haveContour) path.closePath();
                        path.moveTo(...a);
                        haveContour = true;
                    } else path.lineTo(...a);
                    previous = a;
                } else {
                    const b = [shiftX + points[i++] / 64, shiftY + points[i++] / 64];
                    const c = op === 3 ? [shiftX + points[i++] / 64, shiftY + points[i++] / 64] : null;
                    const end = c ?? b, controls = c ? [a, b] : [a];
                    if (flatten) flattenCurve(path, previous, controls, end);
                    else if (op === 2) path.quadraticCurveTo(...a, ...b);
                    else path.bezierCurveTo(...a, ...b, ...c);
                    previous = end;
                }
            }
            if (!mark) x += advance;
        }
        advances?.push(f(x + adjustment));
        if (haveContour) path.closePath();
        return path;
    }

    paintLarge(pixels, width, height, glyphs, x, y, size, angle, color, mono = false, runStarts) {
        const rawCos=this.trig.rotate_cos(angle),rawSin=this.trig.rotate_sin(angle);
        if (rawCos === 1 && rawSin === 0) {
            return this.paintUprightOutline(pixels, width, height, glyphs, x, y, size, color, mono);
        }
        const length = Math.sqrt(rawCos * rawCos + rawSin * rawSin);
        const cos = rawCos / length, sin = rawSin / length;
        // AttributeValues factors the normalized baseline out of the
        // original font transform. The residual is nominally 1, but its
        // last bit affects the scaler's truncation to 26.6 font units.
        const determinant = cos * cos + sin * sin;
        const residual = rawCos * (cos / determinant) + rawSin * (sin / determinant);
        const segmented = runStarts?.size > 1;
        const advances = segmented ? [] : undefined;
        let current, contours = [];
        const point = (px, py) => {
            const u = f(px + x), v = f(py + y);
            return segmented ? [u,v] : [f(cos * u - sin * v), f(sin * u + cos * v)];
        };
        const sink = {
            moveTo(px, py) { current = [point(px, py)]; contours.push(current); },
            lineTo(px, py) { current.push(point(px, py)); },
            closePath() {}
        };
        if (!this.outline(glyphs, size * residual, true, sink, segmented ? runStarts : undefined, advances)) return false;
        if (segmented) contours = mapSegmentedOutline(contours, advances, cos, sin);
        if (mono) return this.paintMonoOutline(pixels, width, height, contours, color);
        paintMarlinOutline(pixels, width, height, contours, color);
        return true;
    }

    paintUprightOutline(pixels, width, height, glyphs, x, y, size, color, mono) {
        const path = mono ? null : marlinCurves(), coords = [], ops = [];
        const add = (name, op) => (...points) => {
            const translated = points.map((value,i) => f(value + (i % 2 ? y : x)));
            if (mono) { ops.push(op); coords.push(...translated); }
            else path[name](...translated);
        };
        const sink = {
            moveTo: add('moveTo',0),
            lineTo: add('lineTo',1),
            quadraticCurveTo: add('quadraticCurveTo',2),
            bezierCurveTo: add('bezierCurveTo',3),
            closePath: add('closePath',4)
        };
        // The untransformed TextLayout returns its curved outlines. Only
        // mapping through a rotated baseline flattens them before rendering.
        if (!this.outline(glyphs, size, false, sink)) return false;
        if (mono) return this.paintMonoPath(pixels, width, height, coords, ops, color);
        paintMarlinOutline(pixels, width, height, path.contours, color);
        return true;
    }

    paintMonoOutline(pixels, width, height, contours, color) {
        const coords = [], ops = [];
        for (const contour of contours) {
            for (let i = 0; i < contour.length; i++) {
                const [x, y] = contour[i];
                coords.push(x, y);
                ops.push(i === 0 ? 0 : 1);
            }
            ops.push(4);
        }
        return this.paintMonoPath(pixels, width, height, coords, ops, color);
    }

    paintMonoPath(pixels, width, height, coords, ops, color) {
        let left = width, top = height, right = 0, bottom = 0;
        for (let i = 0; i < coords.length; i += 2) {
            left = Math.min(left, Math.floor(coords[i]) - 1);
            top = Math.min(top, Math.floor(coords[i + 1]) - 1);
            right = Math.max(right, Math.ceil(coords[i]) + 1);
            bottom = Math.max(bottom, Math.ceil(coords[i + 1]) + 1);
        }
        left = Math.max(0, left); top = Math.max(0, top);
        const w = Math.min(width, right) - left, h = Math.min(height, bottom) - top;
        if (w <= 0 || h <= 0) return true;
        const api = this.api;
        const points = api.malloc(4 * coords.length), commands = api.malloc(ops.length), target = api.malloc(w * h);
        try {
            if (!points || !commands || !target) return false;
            new Float32Array(api.memory.buffer, points, coords.length).set(coords);
            new Uint8Array(api.memory.buffer, commands, ops.length).set(ops);
            if (!api.mono_outline(target, left, top, w, h, points, coords.length, commands, ops.length)) return false;
            const mask = new Uint8Array(api.memory.buffer, target, w * h);
            for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
                if (!mask[row * w + col]) continue;
                const at = ((top + row) * width + left + col) * 4;
                pixels[at] = color.r; pixels[at + 1] = color.g; pixels[at + 2] = color.b; pixels[at + 3] = 255;
            }
            return true;
        } finally {
            api.free(points); api.free(commands); api.free(target);
        }
    }

    paint(pixels, width, height, glyphs, x, y, size, angle, mono, color, runStarts) {
        const api = this.api, prepared = new Set();
        // One ulp in host Math.sin/cos can change the strike's 26.6 size.
        let cos = this.trig.rotate_cos(angle), sin = this.trig.rotate_sin(angle);
        const shaped = runStarts || glyphs.some(entry => entry.markX !== undefined || entry.penAdjustmentX);
        let positions, runOrigins;
        if (shaped) {
            // TextLayout measures the run on its unrotated baseline.
            // Drawing that layout then rotates the positioned glyphs.
            const length = Math.sqrt(cos*cos + sin*sin);
            const normalizedCos = cos/length, normalizedSin = sin/length;
            const determinant = normalizedCos*normalizedCos + normalizedSin*normalizedSin;
            size *= cos*(normalizedCos/determinant) + sin*(normalizedSin/determinant);
            cos = normalizedCos;
            sin = normalizedSin;
            const layoutFaces = new Set();
            let advance = 0, adjustment = 0, base = 0, runAdvance = 0;
            positions = [];
            if (runStarts?.size > 1) runOrigins = new Map();
            for (const [index,entry] of glyphs.entries()) {
                if (index && runStarts?.has(index)) {
                    runAdvance += f(advance + adjustment);
                    runOrigins.set(index,[f(x+f(cos*runAdvance)),f(y+f(sin*runAdvance))]);
                    advance = 0;
                    adjustment = 0;
                }
                const primary = typeof entry === 'number';
                const face = primary ? this.face : entry.face;
                if (!layoutFaces.has(face)) {
                    const style = primary ? this : entry;
                    if (!api.prepare_strike(face, size, 1, 0, style.syntheticItalic, style.syntheticBold)) return;
                    layoutFaces.add(face);
                }
                if (entry.penAdjustmentX) adjustment += entry.penAdjustmentX * size;
                const pen = f(advance + adjustment);
                if (!primary && entry.markX !== undefined) {
                    positions.push(markPosition(api,entry,positions,base,pen,size));
                    continue;
                }
                base = pen;
                const info = api.raster_glyph(face,primary ? entry : entry.glyph,mono ? 1 : 0);
                if (info) advance += new Int32Array(api.memory.buffer,info,7)[5] >> 6;
                positions.push([base,0]);
            }
        }
        let penX = f(x + 0.5), penY = f(y + 0.5), originX = penX, originY = penY;
        for (let i=0;i<glyphs.length;i++) {
            const origin = runOrigins?.get(i);
            if (origin) {
                originX = f(origin[0]+0.5);
                originY = f(origin[1]+0.5);
            }
            const entry = glyphs[i];
            const primary = typeof entry === 'number';
            const face = primary ? this.face : entry.face, glyph = primary ? entry : entry.glyph;
            if (!prepared.has(face)) {
                const style = primary ? this : entry;
                if (!api.prepare_strike(face, size, cos, sin, style.syntheticItalic, style.syntheticBold)) return;
                prepared.add(face);
            }
            const info = api.raster_glyph(face, glyph, mono ? 1 : 0);
            if (!info) continue;
            const [dx, dy, w, h, stride, ax, ay] = new Int32Array(api.memory.buffer, info, 7);
            if (positions) {
                const [u,v] = positions[i];
                penX = f(originX+f(cos*u-sin*v));
                penY = f(originY+f(sin*u+cos*v));
            }
            const left = Math.floor(f(penX + dx)), top = Math.floor(f(penY + dy));
            const position = api.glyph_buffer(face);
            if (position && stride > 0 && w && h) {
                const mask = new Uint8Array(api.memory.buffer, position, stride * h);
                for (let r = Math.max(0, -top), rowEnd = Math.min(h, height - top); r < rowEnd; r++) {
                    const row = r * stride, output = (top + r) * width + left;
                    for (let c = Math.max(0, -left), colEnd = Math.min(w, width - left); c < colEnd; c++) {
                        const a = mono ? ((mask[row + (c >> 3)] & (128 >> (c & 7))) ? 255 : 0) : mask[row + c];
                        if (!a) continue;
                        const i = (output + c) * 4, inverse = 255 - a;
                        pixels[i] = mul8(pixels[i], inverse) + mul8(color.r, a);
                        pixels[i + 1] = mul8(pixels[i + 1], inverse) + mul8(color.g, a);
                        pixels[i + 2] = mul8(pixels[i + 2], inverse) + mul8(color.b, a);
                        pixels[i + 3] = 255;
                    }
                }
            }
            if (!positions) {
                penX = f(penX + (ay === 0 ? (ax >> 6) : ax / 64));
                penY = f(penY + (ax === 0 ? (ay >> 6) : ay / 64));
            }
        }
    }
}
