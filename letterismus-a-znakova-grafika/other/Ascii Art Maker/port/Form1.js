// Form1.cs  (namespace ColorReduction)
import { encodeMemoryBmpPNG } from '../../../../_runtime/gdip-png/MemoryBmp.mjs';
import { AboutBox } from './AboutBox.js';
import { SYSTEM_GLYPH_FILL } from './system-glyphs.js';
import { glyphCoverage, stampCoverage } from './gdi-coverage.js';
import { readBitmap } from './bitmap-input.js';
import { bindScrollbar } from './scrollbar.js';
import { bindTrackbar } from './trackbar.js';
import { windowsLinearRgb16 } from '../../../../_runtime/tiff/LinearRgb16.mjs';

const $ = (id) => document.getElementById(id);
const FONT_FAMILY = '"Microsoft Sans Serif", Arial, "Liberation Sans", Helvetica, sans-serif';
const CELL_ASCENT = 0.905; // GDI+ places the first baseline at top + cell ascent (Arial / MS Sans Serif)

class DotNetError extends Error {}

function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
const multiplyAlpha = (value, alpha) => Math.round(value * alpha / 255);
function copyDrawnPixels(source) {
    const data = new Uint8ClampedArray(source);
    for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha === 255) continue;
        const reciprocal = alpha ? Math.floor(255 * 65536 / alpha) : 0;
        for (let c = i; c < i + 3; c++) data[c] = (multiplyAlpha(data[c], alpha) * reciprocal) >>> 16;
    }
    return data;
}

// Canvas only presents the decoded raster. Its premultiplied storage can't
// round-trip the straight GDI+ samples at low alpha or keep hidden RGB.
function readPixels(form, x, y, w, h) {
    if (!form.displayPixels) return form.pbCtx.getImageData(x, y, w, h);
    const region = new ImageData(w, h);
    for (let row = 0; row < h; row++) {
        const from = ((y + row) * form.imgW + x) * 4;
        region.data.set(form.displayPixels.subarray(from, from + w * 4), row * w * 4);
    }
    return region;
}
function rememberPixels(form, region, x, y) {
    if (!form.displayPixels) return;
    form.sourceSaveBlocked = false;
    form.sourceGraphicsError = null;
    if (form.pngProfile) form.pngProfile.omitDensity = false;
    const wide = form.pngProfile?.wide?.samples;
    for (let row = 0; row < region.height; row++) {
        const start = row * region.width * 4;
        const dest = ((y + row) * form.imgW + x) * 4;
        form.displayPixels.set(region.data.subarray(start, start + region.width * 4), dest);
        if (wide) {
            for (let col = 0; col < region.width; col++) {
                for (let channel = 0; channel < 3; channel++) {
                    wide[(dest / 4 + col) * 3 + channel] =
                        windowsLinearRgb16(region.data[start + col * 4 + channel] * 257);
                }
            }
        }
    }
}
function writePixels(form, region, x, y) {
    form.pbCtx.putImageData(region, x, y);
    rememberPixels(form, region, x, y);
}
function rememberCanvasRect(form, x, y, w, h) {
    if (!form.displayPixels) return;
    const width = Math.min(w, form.imgW - x), height = Math.min(h, form.imgH - y);
    if (width > 0 && height > 0) rememberPixels(form, form.pbCtx.getImageData(x, y, width, height), x, y);
}
// C# int division (truncating)
function idiv(a, b) { return Math.trunc(a / b); }

export class Form1 {
    constructor(gdiCoverage) {
        this.gdiCoverage = gdiCoverage;
        this.mouse_down = false;
        this.imageCopy = null;       // {width,height,data} (Bitmap imageCopy, read via GetPixel)
        this.imagePixelFormatIndexed = false;
        this.imageConverted = false;
        this.imageLoaded = false;
        this.numOfColors = 0;
        this.palette = null;
        this.charFillTable = null;
        this.drawCycle = 0;
        this.lastPosX = 0;
        this.lastPosY = 0;

        // controls
        this.pictureBox = $('pictureBox');
        this.pbCtx = this.pictureBox.getContext('2d', { willReadFrequently: true });
        this.imagePanel1 = $('imagePanel1');
        this.setHorizontalOverflow = bindScrollbar($('hScrollBar1'), value => this.hScrollBar1_ValueChanged_1(value));
        this.setVerticalOverflow = bindScrollbar($('vScrollBar1'), value => this.vScrollBar1_ValueChanged_1(value));
        this.lettersSize = $('lettersSize');
        this.charValues = $('charValues');
        this.checkBox1 = $('checkBox1');
        this.checkBox2 = $('checkBox2');
        this.sliderAlpha = $('sliderAlpha');
        this.sliderBrigh = $('sliderBrigh');
        this.sliderPrah = $('sliderPrah');
        this.alphaValue = $('alphaValue');
        this.alphaFrom = $('alphaFrom');
        this.alphaTo = $('alphaTo');
        this.pbLeft = 0; this.pbTop = 0;

        this.InitializeComponent();
        this.updateSliderAlpha();

        this.imageConverted = false;
        this.imageLoaded = false;
        this.numOfColors = 0;

        this.charFillTable = SYSTEM_GLYPH_FILL.slice();
    }

    isDrawable(i) { return !(i < 32 || (i >= 127 && i < 160)); }

    InitializeComponent() {
        this.aboutBox = new AboutBox();
        for (const id of ['fileMenu', 'helpMenu']) {
            const menu = $(id), dropdown = menu.querySelector('.dd');
            // WinForms dismisses the dropdown before invoking the selected item's handler.
            dropdown.addEventListener('click', () => { dropdown.style.display = 'none'; }, true);
            menu.addEventListener('mouseleave', () => { dropdown.style.display = ''; });
        }
        $('openToolStripMenuItem').onclick = () => this.openToolStripMenuItem_Click();
        $('saveFileToolStripMenuItem').onclick = () => this.saveFileToolStripMenuItem_Click();
        $('exitToolStripMenuItem').onclick = () => this.exitToolStripMenuItem_Click();
        $('aboutToolStripMenuItem').onclick = () => this.aboutToolStripMenuItem_Click();
        $('button1').onclick = () => this.handleEvent(() => this.button1_Click());
        $('button2').onclick = () => this.handleEvent(() => this.button2_Click());
        this.sliderAlpha.addEventListener('input', () => this.sliderAlpha_Scroll());
        for (const slider of [this.sliderAlpha, this.sliderBrigh, this.sliderPrah]) bindTrackbar(slider);
        this.charValues.addEventListener('input', () => this.charValues_TextChanged());
        // lettersSize: NumericUpDown clamps to [1,10] and integer
        this.lettersSize.addEventListener('change', () => {
            let v = Math.round(parseFloat(this.lettersSize.value));
            if (isNaN(v)) v = 2;
            this.lettersSize.value = Math.max(1, Math.min(10, v));
        });
        this.fileInput = $('fileInput');
        this.fileInput.addEventListener('change', () => this.onFileChosen());
        $('tabControl').addEventListener('click', (e) => {
            // WinForms child-control clicks do not bubble to TabControl.Click.
            if (e.target === $('tabControl') || e.target === $('tabHeader'))
                this.handleEvent(() => this.tabControl_Click());
        });
        window.addEventListener('resize', () => this.handleEvent(() => this.Form1_Resize()));
        document.addEventListener('dragover', (e) => e.preventDefault());
        document.addEventListener('drop', async (e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) await this.openFile(f);
        });
        const pb = this.pictureBox;
        pb.addEventListener('contextmenu', (e) => e.preventDefault());
        pb.addEventListener('pointerdown', (e) => {
            try { pb.setPointerCapture(e.pointerId); } catch (_) {}
            if (e.pointerType !== 'mouse') {
                e.preventDefault();
                this.pictureBox_MouseDown(e);
            }
        });
        // WinForms receives a separate down/up for each mouse button,
        // even while another button holds capture. Pointer up waits for
        // the last release, so it cannot drive the mouse event state.
        pb.addEventListener('mousedown', (e) => this.pictureBox_MouseDown(e));
        pb.addEventListener('mousemove', (e) => this.handleEvent(() => this.pictureBox_MouseMove(e)));
        pb.addEventListener('mouseup', (e) => this.handleEvent(() => this.pictureBox_MouseUp(e)));
        pb.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') this.handleEvent(() => this.pictureBox_MouseMove(e));
        });
        pb.addEventListener('pointerup', (e) => {
            if (e.pointerType !== 'mouse') this.handleEvent(() => this.pictureBox_MouseUp(e));
        });
        pb.addEventListener('pointercancel', (e) => this.handleEvent(() => this.pictureBox_MouseUp(e)));
        this.imageHasFocus = false;
    }

    handleEvent(action) {
        try { action(); }
        catch (error) {
            // WinForms reports unhandled UI exceptions and aborts the current event.
            if (!(error instanceof DotNetError)) throw error;
            alert(error.message);
        }
    }

    // mouse coords relative to pictureBox in image pixels
    mpos(e) {
        const r = this.pictureBox.getBoundingClientRect();
        return [Math.floor(e.clientX - r.left), Math.floor(e.clientY - r.top)];
    }

    // ---- file open ----
    openToolStripMenuItem_Click() { this.fileInput.value = ''; this.fileInput.click(); }
    async onFileChosen() {
        const f = this.fileInput.files[0];
        if (f) await this.openFile(f);
    }
    async openFile(f) {
        try {
            await this.loadImageFromFile(f);
            this.imageConverted = false;
        } catch (ex) {
            alert('Error loading image file');
        }
    }

    getIntensity(r, g, b) { return Math.trunc(0.3 * r + 0.59 * g + 0.11 * b) & 0xFF; }

    async loadImageFromFile(file) {
        this.imageConverted = false;
        this.imageLoaded = true;
        const header = new Uint8Array(await file.slice(0, 54).arrayBuffer());
        const decoded = await readBitmap(file, header);
        if (decoded) {
            const { image, profile, sourceSaveBlocked, sourceGraphicsError = null, playback } = decoded;
            const { width, height, data, indexed } = image;
            const pixels = data instanceof Uint8ClampedArray ? data : new Uint8ClampedArray(data);
            this.pictureBox.width = width;
            this.pictureBox.height = height;
            this.pbCtx.putImageData(new ImageData(pixels, width, height), 0, 0);
            this.displayPixels = pixels;
            this.sourceSaveBlocked = sourceSaveBlocked;
            this.sourceGraphicsError = sourceGraphicsError;
            this.imageCopy = { width, height, data: copyDrawnPixels(pixels) };
            this.imagePixelFormatIndexed = indexed;
            this.pngProfile = profile;
            this.startAnimation(playback);
            this.checkScrollBars();
            return;
        }
        const bmpBits = header[14] === 12 ? header[24] : header[28];
        const indexed = (header[0] === 71 && header[1] === 73 && header[2] === 70) ||
            (header[0] === 137 && header[1] === 80 && header[25] === 3) ||
            (header[0] === 66 && header[1] === 77 && [1, 4, 8].includes(bmpBits));
        const url = URL.createObjectURL(file);
        try {
            const img = new Image();
            await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('load')); img.src = url; });
            this.stopAnimation();
            this.pictureBox.width = img.naturalWidth;
            this.pictureBox.height = img.naturalHeight;
            this.pbCtx.clearRect(0, 0, img.naturalWidth, img.naturalHeight);
            this.pbCtx.drawImage(img, 0, 0);
        } finally { URL.revokeObjectURL(url); }
        const w = this.pictureBox.width, h = this.pictureBox.height;
        this.displayPixels = null;
        this.sourceSaveBlocked = false;
        this.sourceGraphicsError = null;
        const id = this.pbCtx.getImageData(0, 0, w, h);
        this.imageCopy = { width: w, height: h, data: new Uint8ClampedArray(id.data) };
        this.imagePixelFormatIndexed = indexed;
        // Formats outside the shared Windows decoders keep the browser's
        // raster and writer. They don't have a measured PNG profile.
        this.pngProfile = null;
        this.checkScrollBars();
    }

    stopAnimation() {
        clearTimeout(this.animationTimer);
        this.animationTimer = null;
        this.animation = null;
    }

    startAnimation(playback) {
        this.stopAnimation();
        if (!playback) return;
        // WinForms ImageAnimator advances in five-centisecond ticks.
        // Keep the decoded frame bytes separate from in-place painting.
        this.animation = playback;
        const schedule = () => {
            this.animationTimer = setTimeout(() => {
                if (this.animation !== playback) return;
                let frame;
                try { frame = playback.advance(); }
                catch { this.stopAnimation(); return; }
                this.displayPixels = new Uint8ClampedArray(frame);
                this.pbCtx.putImageData(new ImageData(this.displayPixels, this.imgW, this.imgH), 0, 0);
                schedule();
            }, Math.max(1, Math.ceil(playback.delay / 5)) * 50);
        };
        schedule();
    }

    get imgW() { return this.pictureBox.width; }
    get imgH() { return this.pictureBox.height; }

    checkScrollBars() {
        if (!this.imageCopy) throw new DotNetError('Object reference not set to an instance of an object.');
        this.pictureBox.style.width = this.pictureBox.width + 'px';
        this.pictureBox.style.height = this.pictureBox.height + 'px';
        if (this.imageLoaded) {
            this.setHorizontalOverflow(this.imgW - this.imagePanel1.clientWidth);
            this.setVerticalOverflow(this.imgH - this.imagePanel1.clientHeight);
        }
    }

    hScrollBar1_ValueChanged_1(value) {
        this.pbLeft = -value;
        this.pictureBox.style.left = this.pbLeft + 'px';
    }
    vScrollBar1_ValueChanged_1(value) {
        this.pbTop = -value;
        this.pictureBox.style.top = this.pbTop + 'px';
    }
    Form1_Resize() { this.checkScrollBars(); }
    tabControl_Click() { this.checkScrollBars(); }
    exitToolStripMenuItem_Click() { window.close(); }

    saveFileToolStripMenuItem_Click() {
        // SaveFileDialog filter "Png files (*.png)|*.png"; pictureBox.Image.Save(..., Png)
        try {
            if (!this.imageCopy) throw new DotNetError('Object reference not set to an instance of an object.');
            if (this.sourceSaveBlocked) throw new DotNetError('Error loading image file');
            const download = blob => {
                try {
                    if (!blob) throw new Error('PNG encoding failed');
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'image.png';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                } catch (ex) {
                    alert('Error loading image file');
                }
            };
            if (this.pngProfile) {
                const pixels = this.displayPixels
                    ? { width: this.imgW, height: this.imgH, data: this.displayPixels }
                    : this.pbCtx.getImageData(0, 0, this.imgW, this.imgH);
                download(encodeMemoryBmpPNG(pixels, this.pngProfile));
            } else {
                this.pictureBox.toBlob(download, 'image/png');
            }
        } catch (ex) {
            alert('Error loading image file');
        }
    }

    aboutToolStripMenuItem_Click() { this.aboutBox.Show(); }

    pictureBox_MouseDown(e) { this.mouse_down = true; }

    // GDI+ pixel fill of an (already integer) rectangle, clipped to the image
    fillRect(x, y, w, h, style) {
        this.pbCtx.fillStyle = style;
        this.pbCtx.fillRect(x, y, w, h);
        rememberCanvasRect(this, x, y, w, h);
    }

    // g.DrawImage(imageCopy, dest(x,y,w,h), srcX, srcY, w, h, Pixel, ia) with ColorMatrix alpha over black
    drawImageAlpha(dx, dy, w, h, sx, sy, alpha) {
        const ic = this.imageCopy;
        const W = this.imgW, H = this.imgH;
        const A = Math.round(alpha * 255); // alpha = Matrix33 * source alpha (255)
        const x0 = Math.max(dx, 0), y0 = Math.max(dy, 0);
        const x1 = Math.min(dx + w, W), y1 = Math.min(dy + h, H);
        if (x1 <= x0 || y1 <= y0) return;
        const out = readPixels(this, x0, y0, x1 - x0, y1 - y0);
        for (let y = y0; y < y1; y++)
            for (let x = x0; x < x1; x++) {
                const sxx = sx + (x - dx), syy = sy + (y - dy);
                const o = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
                if (sxx < 0 || syy < 0 || sxx >= ic.width || syy >= ic.height) continue; // outside source: nothing drawn
                const so = (syy * ic.width + sxx) * 4;
                const sa = ic.data[so + 3] * A / 255;
                for (let k = 0; k < 3; k++)
                    out.data[o + k] = Math.round((ic.data[so + k] * sa + out.data[o + k] * (255 - sa)) / 255);
                out.data[o + 3] = 255;
            }
        writePixels(this, out, x0, y0);
    }

    // g.DrawString(text, Font("System", size px), brush, rect, Center/Near)
    drawString(text, size, color, rx, ry, rw, rh) {
        const ctx = this.pbCtx;
        if (text.length == 0) return;
        const code = text.charCodeAt(0);
        const mask = glyphCoverage(this.gdiCoverage, size, code);
        if (mask) {
            const width = Math.min(rw, this.imgW - rx), height = Math.min(rh, this.imgH - ry);
            if (width <= 0 || height <= 0 || !mask.some(value => value !== 0)) return;
            const ink = color.match(/\d+/g).map(Number);
            const image = readPixels(this, rx, ry, width, height);
            stampCoverage(image.data, width, height, ink, mask, size);
            writePixels(this, image, rx, ry);
            return;
        }
        if (!this.isDrawable(code)) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.fillStyle = color;
        ctx.font = size + 'px ' + FONT_FAMILY;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(text, rx + rw / 2, ry + CELL_ASCENT * size);
        ctx.restore();
        rememberCanvasRect(this, rx, ry, rw, rh);
    }

    checkGraphicsImage() {
        if (!this.imageCopy) throw new DotNetError('Value cannot be null.\nParameter name: image');
        if (this.imagePixelFormatIndexed)
            throw new DotNetError('A Graphics object cannot be created from an image that has an indexed pixel format.');
        if (this.sourceGraphicsError) {
            this.mouse_down = false;
            throw new DotNetError(this.sourceGraphicsError);
        }
    }

    draw(X, Y, b_delete) {
        if (this.mouse_down) {
            this.checkGraphicsImage();
            const fsize = { X: parseInt(this.lettersSize.value) * 5, Y: parseInt(this.lettersSize.value) * 5 };
            const W = this.imgW, H = this.imgH;
            const posX = Math.max(Math.min(idiv(X, fsize.X) * fsize.X, fsize.X * idiv(W, fsize.X)), 0);
            const posY = Math.max(Math.min(idiv(Y, fsize.Y) * fsize.Y, fsize.Y * idiv(H, fsize.Y)), 0);

            if (b_delete == false) {
                // Prumerna barva oblasti
                const colArea = this.getColorArea(posX, posY, fsize.X);
                const alpha = this.sliderAlpha.value / 100.0;

                this.fillRect(posX, posY, fsize.X, fsize.Y, '#000');

                if (this.sliderAlpha.value == 0)
                    this.fillRect(posX, posY, fsize.X, fsize.Y, `rgb(${colArea.R},${colArea.G},${colArea.B})`);
                else
                    this.drawImageAlpha(posX, posY, fsize.X, fsize.Y, posX, posY, Math.fround(alpha));

                const br = parseInt(this.sliderBrigh.value);
                const charCol = `rgb(${Math.min(colArea.R + br, 255)},${Math.min(colArea.G + br, 255)},${Math.min(colArea.B + br, 255)})`;

                if (this.checkBox1.checked) {
                    // Pouzijeme uzivatelske znaky
                    const t = this.charValues.value;
                    if (this.drawCycle >= t.length)
                        throw new DotNetError('Index was outside the bounds of the array.');
                    this.drawString(t[this.drawCycle], fsize.X, charCol, posX, posY, fsize.X, fsize.Y);
                } else {
                    const intensity = Math.trunc(this.getIntensityArea(posX, posY, 10) * (parseInt(this.sliderPrah.value) * 0.002));
                    const c = this.getProbChar(intensity);
                    this.drawString(String.fromCharCode(c), fsize.X, charCol, posX, posY, fsize.X, fsize.Y);
                }

                if ((posX != this.lastPosX) || (posY != this.lastPosY)) {
                    this.drawCycle++;
                    if (this.charValues.value.length === 0) throw new DotNetError('Attempted to divide by zero.');
                    this.drawCycle %= this.charValues.value.length;
                }
                this.lastPosX = posX;
                this.lastPosY = posY;
            }

            if (b_delete) {
                // GDI+ DrawImage uses source-over. A transparent source
                // pixel leaves the stamp intact, and partial alpha blends.
                const ic = this.imageCopy;
                const x0 = Math.max(posX, 0), y0 = Math.max(posY, 0);
                const x1 = Math.min(posX + fsize.X, W), y1 = Math.min(posY + fsize.Y, H);
                if (x1 > x0 && y1 > y0) {
                    const out = readPixels(this, x0, y0, x1 - x0, y1 - y0);
                    for (let y = y0; y < y1; y++)
                        for (let x = x0; x < x1; x++) {
                            const so = (y * ic.width + x) * 4, o = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
                            const sourceAlpha = ic.data[so + 3];
                            if (!sourceAlpha) {
                                // The GDI+ write discards hidden RGB where both pixels are transparent.
                                if (!out.data[o + 3]) out.data.fill(0, o, o + 3);
                                continue;
                            }
                            const inverseAlpha = 255 - sourceAlpha, destAlpha = out.data[o + 3];
                            const alpha = sourceAlpha + multiplyAlpha(destAlpha, inverseAlpha);
                            const toStraight = Math.floor(255 * 65536 / alpha);
                            for (let c = 0; c < 3; c++) {
                                const src = multiplyAlpha(ic.data[so + c], sourceAlpha);
                                const dst = multiplyAlpha(multiplyAlpha(out.data[o + c], destAlpha), inverseAlpha);
                                out.data[o + c] = Math.floor((src + dst) * toStraight / 65536);
                            }
                            out.data[o + 3] = alpha;
                        }
                    writePixels(this, out, x0, y0);
                }
            }
        }
    }

    pictureBox_MouseMove(e) {
        const [x, y] = this.mpos(e);
        this.draw(x, y, e.buttons === 2);
    }

    pictureBox_MouseUp(e) {
        const [x, y] = this.mpos(e);
        if (e.type === 'mouseup' || e.type === 'pointerup') this.draw(x, y, e.button === 2);
        this.lastPosX = -1;
        this.lastPosY = -1;
        this.mouse_down = false;
    }

    button1_Click() {
        // pictureBox.Image = new Bitmap(imageCopy)
        if (!this.imageCopy) throw new DotNetError('Object reference not set to an instance of an object.');
        this.stopAnimation();
        const ic = this.imageCopy;
        const restored = this.displayPixels ? copyDrawnPixels(ic.data) : new Uint8ClampedArray(ic.data);
        if (this.displayPixels) this.displayPixels = restored;
        this.pbCtx.putImageData(new ImageData(restored, ic.width, ic.height), 0, 0);
        this.imagePixelFormatIndexed = false; // new Bitmap(imageCopy) is a non-indexed copy.
        this.sourceSaveBlocked = false;
        this.sourceGraphicsError = null;
        this.pngProfile = { reduceWindow: true };
    }

    charValues_TextChanged() { this.drawCycle = 0; }

    getIntensityArea(X, Y, size) {
        const canvas = this.imageCopy;
        let cyclesDone = 1;
        let intensity = 0;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (X + x < this.imgW && Y + y < this.imgH) {
                    cyclesDone++;
                    const o = ((Y + y) * canvas.width + (X + x)) * 4;
                    const R = canvas.data[o], B = canvas.data[o + 2];
                    // (int)(col.R * 0.3f + col.B * 0.59f + col.B * 0.11f)   (float arithmetic; G is not used - original bug)
                    const f = Math.fround;
                    const bw = Math.trunc(f(f(f(R * f(0.3)) + f(B * f(0.59))) + f(B * f(0.11))));
                    intensity += bw;
                }
            }
        }
        return idiv(intensity, cyclesDone);
    }

    getColorArea(X, Y, size) {
        const canvas = this.imageCopy;
        let R = 0, G = 0, B = 0;
        let cyclesDone = 1;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (X + x < this.imgW && Y + y < this.imgH) {
                    const o = ((Y + y) * canvas.width + (X + x)) * 4;
                    R += canvas.data[o]; G += canvas.data[o + 1]; B += canvas.data[o + 2];
                    cyclesDone++;
                }
            }
        }
        R = idiv(R, cyclesDone);
        G = idiv(G, cyclesDone);
        B = idiv(B, cyclesDone);
        return { R, G, B };
    }

    getProbChar(intensity) {
        let probChar = 0;
        let probIntenstity = 0;
        let minIntensityDif = 99999999;
        for (let i = 0; i < 255; i++) {
            if (Math.abs(intensity - this.charFillTable[i]) < minIntensityDif) {
                probChar = i;
                minIntensityDif = Math.abs(intensity - this.charFillTable[i]);
                probIntenstity = this.charFillTable[i];
            }
        }
        return probChar;
    }

    button2_Click() {
        this.checkGraphicsImage();
        const alpha = Math.fround(this.sliderAlpha.value / 100.0);
        for (let y = 0; y < idiv(this.imgH, 10); y++) {
            for (let x = 0; x < idiv(this.imgW, 10); x++) {
                const col = this.getColorArea(x * 10, y * 10, 10);
                this.fillRect(x * 10, y * 10, 10, 10, '#000');

                if (this.checkBox2.checked == false) {
                    if (this.sliderAlpha.value == 0)
                        this.fillRect(x * 10, y * 10, 10, 10, `rgb(${col.R},${col.G},${col.B})`);
                    else
                        // note: source rectangle is (x, y), not (x*10, y*10) - as in the original
                        this.drawImageAlpha(x * 10, y * 10, 10, 10, x, y, alpha);
                }

                const intensity = Math.trunc(this.getIntensityArea(x * 10, y * 10, 10) * (parseInt(this.sliderPrah.value) * 0.002));
                const br = parseInt(this.sliderBrigh.value);
                const charCol = `rgb(${Math.min(col.R + br, 255)},${Math.min(col.G + br, 255)},${Math.min(col.B + br, 255)})`;
                const c = this.getProbChar(intensity);
                this.drawString(String.fromCharCode(c), 10, charCol, x * 10, y * 10, 10, 10);
            }
        }
    }

    updateSliderAlpha() {
        this.alphaValue.textContent = this.sliderAlpha.value.toString() + '%';
        this.alphaFrom.textContent = this.sliderAlpha.min.toString() + '%';
        this.alphaTo.textContent = this.sliderAlpha.max.toString() + '%';
    }
    sliderAlpha_Scroll() { this.updateSliderAlpha(); }
}
