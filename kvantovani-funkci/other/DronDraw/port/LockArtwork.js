const floatValue = new Float32Array(1);
const floatBits = new Uint32Array(floatValue.buffer);

function down32(value) {
    floatValue[0] = value;
    if (floatValue[0] > value) floatBits[0] += value < 0 ? 1 : -1;
    return floatValue[0];
}

function renderLock(canvas, size, left, top, {alpha, width}) {
    const context = canvas.getContext('2d');
    const image = context.createImageData(size, size);
    // GDI+ inverts the destination transform with downward single-precision
    // rounding. Each scan line steps between its transformed endpoints.
    const scale = size / width;
    const inverseDet = down32(1 / down32(scale * scale));
    const inverseScale = down32(scale * inverseDet);
    const translate = offset => down32(down32(-offset * scale) * inverseDet);
    const project = (pixel, shift) => down32(down32(pixel * inverseScale) + shift);
    const xShift = translate(left), yShift = translate(top);
    let sourceX = project(left, xShift);
    const xStep = down32(down32(project(left + size, xShift) - sourceX) / size);
    const tap = position => {
        // The bilinear weights use eleven fractional bits before mixing.
        const source = Math.min(width - 1, Math.max(0, Math.round(position * 2048) / 2048));
        const first = Math.floor(source);
        return {first, next:Math.min(first+1,width-1), weight:source-first};
    };
    const xs = Array.from({length:size}, () => {
        const sample = tap(sourceX);
        sourceX = down32(sourceX + xStep);
        return sample;
    });
    let dest = 0;
    for (let row = 0; row < size; row++) {
        const y = tap(project(top + row, yShift));
        const upperRow = y.first * width, lowerRow = y.next * width;
        for (const x of xs) {
            const upper = alpha[upperRow+x.first]*(1-x.weight) + alpha[upperRow+x.next]*x.weight;
            const lower = alpha[lowerRow+x.first]*(1-x.weight) + alpha[lowerRow+x.next]*x.weight;
            const coverage = Math.round(upper*(1-y.weight) + lower*y.weight);
            const gray = 50 + Math.round(205*coverage/255);
            image.data[dest++] = gray;
            image.data[dest++] = gray;
            image.data[dest++] = gray;
            image.data[dest++] = 255;
        }
    }
    context.putImageData(image, 0, 0);
}

export function observeDrawingLocks(panels, bitmap) {
    const observer = new ResizeObserver(entries => {
        for (const {target} of entries) {
            const width = target.clientWidth, height = target.clientHeight;
            const size = Math.min(width,height);
            if (!size) continue;
            const canvas = target.firstElementChild;
            const left = Math.floor((width-size)/2), top = Math.floor((height-size)/2);
            if (canvas.width === size && canvas.height === size &&
                canvas.style.left === left+'px' && canvas.style.top === top+'px') continue;
            canvas.style.left = left+'px';
            canvas.style.top = top+'px';
            canvas.width = canvas.height = size;
            renderLock(canvas,size,left,top,bitmap);
        }
    });
    for (const panel of panels) observer.observe(panel);
}
