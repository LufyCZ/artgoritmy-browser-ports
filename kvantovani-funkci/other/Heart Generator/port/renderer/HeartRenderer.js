import { getEquationResult } from './Equation.js';
import { applyEffects, rgba } from '../utils/JavaFX.js';
import { applyPrismEffects, cropPrismLayer } from '../utils/PrismEffects.js';
import { renderPolygon, supportsPolygonRaster } from '../../../../../_runtime/javafx-pisces/Polygon.js';

export { getEquationResult };

export class HeartRenderer {
    constructor(properties, renderCanvas) {
        this.properties = properties;
        this.basicProperties = properties.getBasicProperties();
        this.shapeProperties = properties.getShapeProperties();
        this.outlineProperties = properties.getOutlineProperties();
        this.effects = properties.getEffects();
        this.renderCanvas = renderCanvas;
        this.canvasWidth = renderCanvas.width; this.canvasHeight = renderCanvas.height;
    }
    render() {
        const gc = this.renderCanvas.getContext('2d');
        this.renderCanvas.fxShapeLayer = null;
        this.renderCanvas.fxShapeBlank = true;
        const w = this.canvasWidth, h = this.canvasHeight;
        // A shrinking Prism Canvas keeps the old texture. clearRect erases
        // only the visible upper-left rectangle, but drawing and whole-
        // Canvas effects still read and write the full texture.
        let backing = this.renderCanvas.fxBacking;
        if (typeof gc.putImageData !== 'function' || !supportsPolygonRaster(w, h)) backing = null;
        else if (!backing || w > backing.width || h > backing.height) {
            backing = {width: w, height: h, pixels: new Uint8ClampedArray(w * h * 4)};
        } else {
            const stride = backing.width * 4;
            if (backing.width === w) backing.pixels.fill(0, 0, stride * h);
            else for (let y = 0; y < h; ++y) backing.pixels.fill(0, y * stride, y * stride + w * 4);
        }
        this.renderCanvas.fxBacking = backing;
        gc.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
        const stepSize = this.getEquationStepSize();
        const parameterMaxSize = this.shapeProperties.getParameterMaxSize();
        const equationX = this.shapeProperties.getEquationX(), equationY = this.shapeProperties.getEquationY();
        const xPoints = getEquationResult(stepSize, parameterMaxSize, equationX);
        if (xPoints === null) return;
        const yPoints = getEquationResult(stepSize, parameterMaxSize, equationY);
        if (yPoints === null) return;
        this.renderCanvas.fxShapeBlank = false;
        const xArr = xPoints.map(n => this.sizeCorrectionX(n)).map(n => this.postionCorrectionX(n));
        const yArr = yPoints.map(n => this.sizeCorrectionY(n)).map(n => this.postionCorrectionY(n));
        const width = this.outlineProperties.getStrokeWidth();
        if (width > 0 && Number.isFinite(width)) this.renderCanvas.fxLineWidth = width;
        const lineWidth = this.renderCanvas.fxLineWidth ?? 1;
        const effects = this.effects.getEffects();
        const layer = backing
            ? renderPolygon(backing.width, backing.height, xArr, yArr,
                rgba(this.basicProperties.getFillColor()), rgba(this.outlineProperties.getColor()),
                lineWidth, this.outlineProperties.getLineJoin(), backing.pixels)
            : null;
        if (layer) {
            backing.pixels = applyPrismEffects(layer, backing.width, backing.height, effects);
            const rendered = cropPrismLayer(backing.pixels, backing.width, w, h);
            const image = new ImageData(this.canvasWidth, this.canvasHeight);
            for (let i = 0; i < rendered.length; i += 4) {
                const a = rendered[i + 3];
                if (!a) continue;
                for (let c = 0; c < 3; c++) image.data[i + c] = Math.round(rendered[i + c] * 255 / a);
                image.data[i + 3] = a;
            }
            gc.putImageData(image, 0, 0);
            this.renderCanvas.fxShapeLayer = rendered;
        } else {
            this.renderCanvas.fxBacking = null;
            this.renderHeart(gc, xArr, yArr);
            this.renderHeartOutline(gc, xArr, yArr, lineWidth);
            applyEffects(this.renderCanvas, effects);
        }
    }
    polygon(gc, xArr, yArr) {
        gc.beginPath();
        if (xArr.length) {
            if (xArr.length > yArr.length) throw new Error('java.lang.ArrayIndexOutOfBoundsException');
            gc.moveTo(Math.fround(xArr[0]), Math.fround(yArr[0]));
            for (let i = 1; i < xArr.length; i++) gc.lineTo(Math.fround(xArr[i]), Math.fround(yArr[i]));
            gc.closePath();
        }
    }
    renderHeart(gc, xArr, yArr) {
        gc.fillStyle = this.basicProperties.getFillColor();
        if (xArr.length >= 3) { this.polygon(gc, xArr, yArr); gc.fill('nonzero'); }
    }
    renderHeartOutline(gc, xArr, yArr, lineWidth) {
        gc.strokeStyle = this.outlineProperties.getColor();
        gc.lineJoin = this.outlineProperties.getLineJoin().toLowerCase();
        gc.lineWidth = Math.fround(lineWidth);
        gc.lineCap = 'square'; gc.miterLimit = 10;
        if (xArr.length >= 2) { this.polygon(gc, xArr, yArr); gc.stroke(); }
    }
    sizeCorrectionX(x) { return x * this.basicProperties.getSizeX(); }
    sizeCorrectionY(y) { return y * this.basicProperties.getSizeY(); }
    postionCorrectionX(positionX) {
        let x = positionX;
        if (this.basicProperties.centerHeart()) x += this.canvasWidth / 2;
        if (this.basicProperties.isFlipX()) x = this.canvasWidth - x;
        return x + this.basicProperties.getRelativePositionX();
    }
    postionCorrectionY(positionY) {
        let y = positionY;
        if (this.basicProperties.centerHeart()) y += this.canvasHeight / 2;
        if (this.basicProperties.isFlipY()) y = this.canvasHeight - y;
        return y + this.basicProperties.getRelativePositionY();
    }
    getEquationStepSize() { return 2 * Math.PI / this.basicProperties.getPrecision(); }
}
