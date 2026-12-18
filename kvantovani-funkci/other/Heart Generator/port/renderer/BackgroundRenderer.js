import { JavaRandom } from '../utils/JavaRandom.js';
import { RandomStuffUtil } from '../utils/RandomStuffUtil.js';
import { rgba } from '../utils/JavaFX.js';
import { blendShapePixel, paintEllipse, supportsPolygonRaster } from '../../../../../_runtime/javafx-pisces/Polygon.js';

const f = Math.fround, FIXED = 65536;
const swColor = color => rgba(color).map(x => Math.trunc(f(f(x / 255) * 255)));
function paintRectangle(width, height, shape, [r, g, b, a], pixels) {
    const x = f(shape.x), y = f(shape.y);
    const left = Math.trunc(x * FIXED), top = Math.trunc(y * FIXED);
    const right = left + Math.trunc(f(f(x + f(shape.radiusX)) - x) * FIXED);
    const bottom = top + Math.trunc(f(f(y + f(shape.radiusY)) - y) * FIXED);
    if (left >= right || top >= bottom || !a) return;
    const x0 = Math.max(0, Math.floor(left / FIXED)), x1 = Math.min(width, Math.ceil(right / FIXED));
    const y0 = Math.max(0, Math.floor(top / FIXED)), y1 = Math.min(height, Math.ceil(bottom / FIXED));
    // Pisces fillRect quantizes vertical coverage first, then multiplies the horizontal edge.
    for (let row = y0; row < y1; row++) {
        const full = (a * (Math.min(bottom, (row + 1) * FIXED) - Math.max(top, row * FIXED))) >> 16;
        for (let col = x0, i = 4 * (row * width + x0); col < x1; col++, i += 4) {
            const fraction = Math.min(right, (col + 1) * FIXED) - Math.max(left, col * FIXED);
            const alpha = full === 255 && fraction !== FIXED ? fraction >> 8 : (full * fraction) >> 16;
            blendShapePixel(pixels, i, r, g, b, alpha);
        }
    }
}

export function backgroundObjects(random, count, min, max, canvasWidth, canvasHeight) {
    const objects = [];
    for (let i = 0; i < count; i++) {
        const radiusX = RandomStuffUtil.doubleInRange(random, min, max);
        const radiusY = radiusX;
        const x = random.nextDouble() * (canvasWidth + canvasWidth / 10) - radiusX;
        const y = random.nextDouble() * (canvasHeight + canvasHeight / 10) - radiusY;
        objects.push({ x, y, radiusX, radiusY });
    }
    return objects;
}

export class BackgroundRenderer {
    constructor(properties, renderCanvas) {
        this.properties = properties; this.circleProps = properties.getCircleProps(); this.recrangleProps = properties.getRecrangleProps();
        this.renderCanvas = renderCanvas; this.canvasWidth = renderCanvas.width; this.canvasHeight = renderCanvas.height;
    }
    render() {
        const gc = this.renderCanvas.getContext('2d');
        gc.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
        this.renderCanvas.fxBackgroundLayer = null;
        if (supportsPolygonRaster(this.canvasWidth, this.canvasHeight) && this.renderSoftware(gc)) return;
        this.renderBaseColor(gc);
        if (this.circleProps.isCircleAllowed()) this.renderCircles(gc);
        if (this.recrangleProps.isRectangleAllowed()) this.renderRectangles(gc);
    }
    renderBaseColor(gc) {
        gc.fillStyle = this.properties.getBaseColor(); gc.fillRect(0, 0, this.canvasWidth, this.canvasHeight);
    }
    renderSoftware(gc) {
        const w = this.canvasWidth, h = this.canvasHeight;
        const pixels = new Uint8ClampedArray(w * h * 4);
        const [r, g, b, a] = swColor(this.properties.getBaseColor());
        if (r === 255 && g === 255 && b === 255 && a === 255) pixels.fill(255);
        else if (a) for (let i = 0; i < pixels.length; i += 4) blendShapePixel(pixels, i, r, g, b, a);
        if (this.circleProps.isCircleAllowed() && !this.renderCircles(gc, pixels)) return false;
        if (this.recrangleProps.isRectangleAllowed()) this.renderRectangles(gc, pixels);
        const image = new ImageData(w, h);
        for (let i = 0; i < pixels.length; i += 4) {
            const a = pixels[i + 3];
            if (!a) continue;
            for (let c = 0; c < 3; c++) image.data[i + c] = Math.round(pixels[i + c] * 255 / a);
            image.data[i + 3] = a;
        }
        gc.putImageData(image, 0, 0);
        this.renderCanvas.fxBackgroundLayer = pixels;
        return true;
    }
    renderCircles(gc, pixels) {
        const p = this.circleProps;
        const color = p.getCircleColor();
        const sample = pixels ? swColor(color) : null;
        if (!pixels) gc.fillStyle = color;
        for (const o of backgroundObjects(new JavaRandom(), p.getCircleCount(), p.getCircleMinSize(), p.getCircleMaxSize(), this.canvasWidth, this.canvasHeight)) {
            if (pixels) {
                if (!paintEllipse(this.canvasWidth, this.canvasHeight, o, sample, pixels)) return false;
                continue;
            }
            const x = Math.fround(o.x), y = Math.fround(o.y), width = Math.fround(o.radiusX), height = Math.fround(o.radiusY);
            if (width > 0 && height > 0) {
                gc.beginPath(); gc.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, 2 * Math.PI); gc.fill();
            }
        }
        return true;
    }
    renderRectangles(gc, pixels) {
        const p = this.recrangleProps;
        const color = p.getRectangleColor();
        const sample = pixels ? swColor(color) : null;
        if (!pixels) gc.fillStyle = color;
        for (const o of backgroundObjects(new JavaRandom(), p.getRectangleCount(), p.getRectangleMinSize(), p.getRectangleMaxSize(), this.canvasWidth, this.canvasHeight)) {
            if (pixels) paintRectangle(this.canvasWidth, this.canvasHeight, o, sample, pixels);
            else gc.fillRect(f(o.x), f(o.y), f(o.radiusX), f(o.radiusY));
        }
    }
}
