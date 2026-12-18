// The curve stepping is adapted from OpenJDK DRenderer and DCurve.
// Copyright (c) 2007, 2018, Oracle and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: GPL-2.0-only WITH Classpath-exception-2.0
// See ../../digitalni-improvizace/other/PseudoPollock/port/3rdparty/java2d/LICENSE.

// Fixed-point, nonzero polygon coverage for Java2D's DMarlin tile masks.
// The horizontal and vertical sample grids are deliberately asymmetric.
const SX = 256, SY = 8, MAX_ALPHA = SX * SY;
const FULL = 2 ** 32, ERROR_LIMIT = 2 ** 31;
const mul8 = (x, y) => ((x * y * 0x010101 + 0x800000) >>> 24);

// Forward differences for the Java 8 DMarlin subpixel grid. The curve
// coefficients are formed after scaling x and y to that grid.
export function marlinCurves() {
    const contours = [];
    let contour, start;
    const sample = (x,y) => [x * SX,y * SY - .5];
    const append = ([x,y]) => { contour.push([x / SX,(y + .5) / SY]); };
    const error = (x,y) => Math.abs(x) + Math.abs(y) * (SX / SY);
    return {
        contours,
        moveTo(x,y) {
            contour = [];
            contours.push(contour);
            start = sample(x,y);
            append(start);
        },
        lineTo(x,y) {
            start = sample(x,y);
            append(start);
        },
        quadraticCurveTo(x,y,u,v) {
            const control = sample(x,y), end = sample(u,v);
            const [bx,by] = end.map((value,i) => (value - control[i]) - (control[i] - start[i]));
            let count = 1, remainingError = error(2 * bx,2 * by);
            while (remainingError >= SX / 2) {
                remainingError /= 4;
                count *= 2;
            }
            const dt = 1 / count, square = dt * dt;
            let [px,py] = start;
            let dx = bx * square + 2 * (control[0] - px) * dt;
            let dy = by * square + 2 * (control[1] - py) * dt;
            for (let i=1;i<count;i++) {
                px += dx;
                py += dy;
                append([px,py]);
                dx += 2 * bx * square;
                dy += 2 * by * square;
            }
            start = end;
            append(end);
        },
        bezierCurveTo(x,y,u,v,q,r) {
            const first = sample(x,y), second = sample(u,v), end = sample(q,r);
            const differences = end.map((value,i) => {
                const c = 3 * (first[i] - start[i]), intermediate = 3 * (second[i] - first[i]);
                const a = value - start[i] - intermediate, b = intermediate - c;
                const third = 6 * a / 64;
                return [a / 64 + b / 16 + c / 4,third + 2 * b / 16,third];
            });
            let [px,py] = start, count = 4;
            const maximum = SX, minimum = Math.fround(.2) * SX;
            while (count > 0) {
                while (count % 2 === 0 && error(differences[0][1],differences[1][1]) <= minimum) {
                    for (const step of differences) {
                        step[0] = 2 * step[0] + step[1];
                        step[1] = 4 * (step[1] + step[2]);
                        step[2] *= 8;
                    }
                    count /= 2;
                }
                while (error(differences[0][1],differences[1][1]) >= maximum) {
                    for (const step of differences) {
                        step[2] /= 8;
                        step[1] = step[1] / 4 - step[2];
                        step[0] = (step[0] - step[1]) / 2;
                    }
                    count *= 2;
                }
                if (--count === 0) break;
                px += differences[0][0];
                py += differences[1][0];
                append([px,py]);
                for (const step of differences) {
                    step[0] += step[1];
                    step[1] += step[2];
                }
            }
            start = end;
            append(end);
        },
        closePath() {}
    };
}

function splitFixed(value) {
    return [Number(value >> 32n), Number((value & 0xffffffffn) >> 1n)];
}

export function paintMarlinOutline(pixels, width, height, contours, color) {
    const edges = [];
    let startY = height * SY, endY = 0, left = width, right = 0;
    for (const contour of contours) {
        let [x0, y0] = contour.at(-1);
        for (const [x1, y1] of contour) {
            addEdge(x0, y0, x1, y1);
            x0 = x1; y0 = y1;
        }
    }
    left = Math.max(0, left);
    right = Math.min(width, right);
    if (left >= right || startY >= endY) return;
    edges.sort((a, b) => a.first - b.first);
    const active = [], crossings = [];
    const partial = new Uint16Array(right - left), delta = new Int32Array(right - left + 1);
    const subLeft = left * SX, subRight = right * SX;
    const painted = [color.r, color.g, color.b];
    let edgeIndex = 0;
    for (let y = startY; y < endY; y++) {
        for (let i = active.length - 1; i >= 0; i--) {
            if (active[i].last === y) active.splice(i, 1);
        }
        while (edges[edgeIndex]?.first === y) active.push(edges[edgeIndex++]);
        crossings.length = 0;
        for (const edge of active) {
            crossings.push(2 * edge.x + edge.op);
            edge.x += edge.step;
            edge.error += edge.stepError;
            if (edge.error >= ERROR_LIMIT) { edge.error -= ERROR_LIMIT; edge.x++; }
        }
        crossings.sort((a, b) => a - b);
        let winding = 0, previous = subLeft;
        for (const crossing of crossings) {
            const x = Math.floor(crossing / 2);
            if (winding) {
                const from = Math.max(subLeft, previous), to = Math.min(subRight, x);
                if (to > from) addSpan(from - subLeft, to - subLeft);
            }
            winding += crossing & 1 ? 1 : -1;
            previous = x;
        }
        if (y % SY === SY - 1 || y + 1 === endY) {
            const firstPixel = (Math.floor(y / SY) * width + left) * 4;
            let spans = 0;
            for (let x = 0; x < partial.length; x++) {
                spans += delta[x];
                const coverage = partial[x] + spans;
                const alpha = Math.floor((coverage * 255 + MAX_ALPHA / 4) / MAX_ALPHA);
                if (!alpha) continue;
                const at = firstPixel + x * 4;
                for (let c = 0; c < 3; c++) {
                    pixels[at + c] = mul8(painted[c], alpha) + mul8(pixels[at + c], 255 - alpha);
                }
                pixels[at + 3] = 255;
            }
            partial.fill(0);
            delta.fill(0);
        }
    }

    function addSpan(from, to) {
        const a = Math.floor(from / SX), b = Math.floor((to - 1) / SX);
        if (a === b) partial[a] += to - from;
        else {
            partial[a] += (a + 1) * SX - from;
            partial[b] += to - b * SX;
            delta[a + 1] += SX;
            delta[b] -= SX;
        }
    }

    function addEdge(x0, y0, x1, y1) {
        let op = 1;
        if (y1 < y0) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; op = 0; }
        left = Math.min(left, Math.floor(Math.min(x0, x1)));
        right = Math.max(right, Math.ceil(Math.max(x0, x1)));
        x0 *= SX; x1 *= SX; y0 = y0 * SY - 0.5; y1 = y1 * SY - 0.5;
        const first = Math.max(0, Math.ceil(y0)), last = Math.min(height * SY, Math.ceil(y1));
        if (first >= last) return;
        const slope = (x0 - x1) / (y0 - y1);
        const firstX = x0 + (first - y0) * slope;
        const [x, error] = splitFixed(BigInt(Math.trunc(firstX * FULL)) + 0x7fffffffn);
        const [step, stepError] = splitFixed(BigInt(Math.trunc(slope * FULL)));
        edges.push({first, last, op, x, error, step, stepError});
        startY = Math.min(startY, first);
        endY = Math.max(endY, last);
    }
}
