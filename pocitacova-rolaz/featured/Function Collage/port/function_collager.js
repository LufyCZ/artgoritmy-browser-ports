import * as function_generator from './function_generator.js';
import {MaskParams} from './MaskParams.js';
import {mask_grid, compile_mask} from './expression.js';
import {broadcastShape, projectIndex} from './expression-grid.js';
import {uint8} from './python.js';
import {maskAbs,maskRound} from './numpy-types.js';
import {componentType} from './numpy-complex.js';
import {image, convertRGB, resize, open, encodePNG, encodeBMP, encodeJPEG, encodeTIFF} from './pillow.js';
import {PillowRasterError} from './pillow-errors.js';
import {encodeQOI, encodePCX, encodeTGA} from './pillow-raster-export.js';
import {encodeIM} from './pillow-im.js';
import {encodeWebP} from './pillow-webp.js';
import {encodeAVIF} from './pillow-avif.js';
import {encodeDDS} from './pillow-dds.js';
import {encodeGifRGB} from './pillow-gif.js';
import {encodeICO} from './pillow-ico.js';
import {encodeICNS} from './pillow-icns.js';
import {encodeSGI} from './pillow-sgi.js';
import {encodeJP2} from './pillow-jp2.js';
import {encodeEPS, encodePDF} from './pillow-page-export.js';
import {bindQtSpinbox} from '../../../../_runtime/qt-spinbox.mjs';
import {collageFileExtension, collageFilterDraft, collageSaveName} from './save-name.js';

const rgbExportErrors = new Map([
    ['.blp', 'Unsupported BLP image mode'],
    ['.bufr', 'BUFR save handler not installed'],
    ['.grib', 'GRIB save handler not installed'],
    ['.h5', 'HDF5 save handler not installed'],
    ['.hdf', 'HDF5 save handler not installed'],
    ['.emf', 'WMF save handler not installed'],
    ['.wmf', 'WMF save handler not installed'],
    ['.msp', 'cannot write mode RGB as MSP'],
    ['.palm', 'cannot write mode RGB as Palm'],
    ['.xbm', 'cannot write mode RGB as XBM'],
]);

const f = Math.fround;
export function create_collage_function(images, amp, freq, angle) {
    if (!images.length) return null;
    const {width: w, height: h} = images[0];
    const imgs = images.map(img => resize(img, w, h)), pixels = [];
    const result = image(w, h), n = imgs.length;
    const frequency = freq * 2 * Math.PI / w, alpha = angle * (Math.PI / 180);
    const boundaries = [], cx = w / 2, cy = h / 2;
    for (let i = 1; i < n; i++) {
        const curve = [], base = (i * h / n) / Math.cos(alpha);
        for (let x = 0; x < w; x++) {
            const y = base + amp * Math.sin(frequency * x + i);
            const y_rot = (x - cx) * Math.sin(alpha) + (y - cy) * Math.cos(alpha) + cy;
            curve.push(Math.trunc(y_rot));
        }
        boundaries.push(curve);
    }
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
        let idx = 0;
        for (const b of boundaries) if (y >= b[x]) idx++;
        const p = (y * w + x) * 3;
        // Pixel tuple validation occurs only for a source the original
        // actually samples, not merely because the source was loaded.
        const source = pixels[idx] ??= convertRGB(imgs[idx], true);
        if (x >= source.width || y >= source.height) throw new Error('image index out of range');
        const sample = (y * source.width + x) * 3;
        result.data.set(source.data.subarray(sample, sample + 3), p);
    }
    return result;
}
export function functional_mask_blend(img_a, img_b, mask_expr, alpha_scale = 100, mask_scale = 10000, float32Trig) {
    const {width: w, height: h} = img_a;
    const a = convertRGB(resize(img_a, w, h)), b = convertRGB(resize(img_b, w, h));
    const mask = mask_grid(mask_expr, w, h, mask_scale, false, float32Trig);
    const precision = maskRound(mask.dtype), absMask = maskAbs(mask.dtype), strength = precision(alpha_scale / 100);
    const blendPrecision = ['float16','float32'].includes(componentType(mask.dtype)) ? f : v=>v;
    const alphaShape = [...mask.shape, 1];
    let dims;
    try {
        const aShape = broadcastShape([[a.height, a.width, 3], alphaShape]);
        const bShape = broadcastShape([[b.height, b.width, 3], alphaShape]);
        dims = broadcastShape([aShape, bShape]);
    } catch (error) {
        throw new Error(error.message + ' ');
    }
    if (dims.length !== 3) throw new Error('Too many dimensions for RGB collage');
    const [outH, outW] = dims, result = image(outW, outH);
    const sameShape = mask.shape.length === 2 && mask.shape[0] === outH && mask.shape[1] === outW;
    for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
        const index = [y, x], V = mask.at(sameShape ? index : projectIndex(index, mask.shape));
        const normalized = precision(Math.max(0,Math.min(1,absMask(V)))), alpha = precision(normalized * strength);
        const pa = ((a.height === 1 ? 0 : y) * a.width + (a.width === 1 ? 0 : x)) * 3;
        const pb = ((b.height === 1 ? 0 : y) * b.width + (b.width === 1 ? 0 : x)) * 3;
        const q = (y * outW + x) * 3;
        for (let k = 0; k < 3; k++) {
            const v = blendPrecision(blendPrecision(a.data[pa+k]*precision(1-alpha)) + blendPrecision(b.data[pb+k]*alpha));
            result.data[q + k] = uint8(Math.max(0, Math.min(255, v)));
        }
    }
    return result;
}
export function generate_mask_preview(expr, w, h, alpha_scale = 255, mask_scale = 10000, float32Trig) {
    const mask = mask_grid(expr, Math.ceil(w), Math.ceil(h), mask_scale, true, float32Trig);
    if (mask.shape.length > 2) throw new Error('Cannot handle this data type: (1, 1, 1), |u1');
    const [outH, outW = 1] = mask.shape;
    const result = image(outW, outH, new Uint8Array(outW * outH), 'L');
    const precision = maskRound(mask.dtype), absMask = maskAbs(mask.dtype), strength = precision(alpha_scale / 100);
    for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
        const V = mask.at(mask.shape.length === 1 ? [y] : [y, x]);
        const normalized = precision(Math.max(0,Math.min(1,absMask(V)))), alpha = precision(normalized * strength);
        result.data[y * outW + x] = uint8(precision(alpha * 255));
    }
    return result;
}

const $ = id => document.getElementById(id);
const spins = new WeakMap();
const value = id => spins.get($(id))?.value ?? Number($(id).value);
const setSpin = (id, value) => spins.get($(id)).set(value);
export function display_image(im, canvas) {
    im = convertRGB(im);
    canvas.width = im.width; canvas.height = im.height;
    const rgba = new Uint8ClampedArray(im.width * im.height * 4);
    for (let i = 0; i < im.width * im.height; i++) { rgba.set(im.data.subarray(i * 3, i * 3 + 3), i * 4); rgba[i * 4 + 3] = 255; }
    canvas.getContext('2d').putImageData(new ImageData(rgba, im.width, im.height), 0, 0);
    canvas.hidden = false;
}
export class CollageCreator {
    constructor(grammar, config, float32Trig) {
        this.images = [];
        this.mask_params = Array.from({length: 4}, () => new MaskParams());
        this.active_preview = 0;
        this.initUI();
        this.camera = null;
        this.aplitude = 100;
        this.frequency = 2 * Math.PI;
        this.grammar = grammar;
        this.expression = null;
        this.config = config;
        this.float32Trig = float32Trig;
        this.functions_history = [];
        this.previous_function = null;
    }
    initUI() {
        $('mode_combo').addEventListener('change', () => this.update_mode_ui());
        for (const id of ['load_btn', 'load_image_btn']) $(id).onclick = () => $('image_files').click();
        for (const id of ['clear_btn', 'clear_btn_r']) $(id).onclick = () => this.clear_images();
        $('image_files').onchange = event => {
            const input = event.target, files = [...input.files];
            input.value = '';
            return this.run_file_operation(() => this.load_images(files));
        };
        for (const [id, method] of [['mask_fun_generate', 'generate_function_random'], ['mask_btn', 'preview_mask'], ['undo_btn', 'load_previous_function'], ['create_btn', 'create_collage'], ['save_btn', 'save_collage']]) $(id).onclick = () => this[method]();
        for (const id of ['constants_check', 'sin', 'cos', 'tan', 'inv', 'min', 'max', 'mod', 'pow']) $(id).addEventListener('change', () => this.update_function_config());
        for (let i = 0; i < 4; i++) {
            $('preview_' + i).onpointerdown = () => this.select_preview(i);
            $('preview_' + i).onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.select_preview(i); } };
        }
        $('save_cancel').onclick = () => $('save_dialog').close();
        $('save_confirm').onclick = () => this.write_collage();
        $('save_filename').addEventListener('keydown', event => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            this.write_collage();
        });
        $('save_filter').onchange = () => {
            const input = $('save_filename');
            input.value = collageFilterDraft(input.value, this.saveFilter, $('save_filter').value);
            this.saveFilter = $('save_filter').value;
        };
        const onValue = {
            mask_scale_spin: v => this.on_global_scale_changed(v),
            alpha_scale_spin: v => this.on_global_alpha_changed(v),
        };
        for (const id of ['min_iter_spin', 'max_iter_spin', 'osc_spin'])
            onValue[id] = () => this.update_function_config();
        for (let i = 0; i < 4; i++)
            for (const component of ['alpha','scale'])
                onValue[component+'_'+i] = v => this.on_preview_spinner_changed(i,v,component);
        for (const input of document.querySelectorAll('input[type=number]'))
            spins.set(input,bindQtSpinbox(input,onValue[input.id]));
        this.select_preview(0);
        this.update_mode_ui();
    }
    message(title, text) {
        $('message_title').textContent = title;
        $('message_text').textContent = text;
        if (!$('message_dialog').open) $('message_dialog').showModal();
        return new Promise(resolve => $('message_dialog').addEventListener('close', resolve, {once: true}));
    }
    async run_file_operation(action) {
        const workspace = document.querySelector('main');
        if (workspace.inert) return;
        const focus = document.activeElement;
        workspace.inert = true;
        try {
            await action();
        } finally {
            workspace.inert = false;
            if (workspace.contains(focus)) focus.focus({preventScroll: true});
        }
    }
    update_function_config() {
        this.config.minIters = value('min_iter_spin');
        this.config.maxIters = value('max_iter_spin');
        this.config.unary = ['sin', 'cos', 'tan', 'inv'].filter(name => $(name).checked);
        this.config.binary = ['min', 'max', 'mod', 'pow'].filter(name => $(name).checked);
        this.config.constants = $('constants_check').checked;
        this.config.oscillations = value('osc_spin');
        this.grammar = function_generator.create_grammar_from_config(this.config);
    }
    update_mode_ui() {
        const is_mask_mode = $('mode_combo').selectedIndex === 0;
        $('images_scroll').classList.toggle('mask-images', is_mask_mode);
        for (const w of document.querySelectorAll('.sinus-widget')) w.hidden = is_mask_mode;
        for (const w of document.querySelectorAll('.mask-widget')) w.hidden = !is_mask_mode;
        $('create_btn').textContent = is_mask_mode ? 'Create Collage' : 'Create Sinus Collage';
        if (is_mask_mode) { this.images = this.images.slice(0, 2); this.update_images_preview(); }
    }
    on_preview_spinner_changed(index, v, component) {
        if (index !== this.active_preview) return;
        setSpin(component === 'scale' ? 'mask_scale_spin' : 'alpha_scale_spin', v);
    }
    on_global_scale_changed(v) { setSpin('scale_' + this.active_preview, v); }
    on_global_alpha_changed(v) { setSpin('alpha_' + this.active_preview, v); }
    select_preview(index) {
        this.active_preview = index;
        for (let i = 0; i < 4; i++) {
            $('preview_' + i).classList.toggle('selected', i === index);
            $('preview_' + i).setAttribute('aria-pressed', String(i === index));
        }
        setSpin('mask_scale_spin', value('scale_' + index));
        setSpin('alpha_scale_spin', value('alpha_' + index));
    }
    async load_images(files) {
        for (const file of files) {
            try {
                const loaded = await open(new Uint8Array(await file.arrayBuffer()), file.name);
                if (loaded.thumbnailError) throw new PillowRasterError(loaded.thumbnailError, 'ValueError');
                this.images.push(loaded);
            }
            catch (e) {
                // Pillow may decode recognized files while painting thumbnails,
                // outside the original application's chooser error handler.
                const text = e instanceof PillowRasterError ? `${e.name}: ${e.message}` : `Could not load ${file.name}: ${e.message}`;
                await this.message('Error', text);
            }
        }
        if ($('mode_combo').selectedIndex === 0) this.images = this.images.slice(-2);
        this.update_images_preview();
    }
    clear_images() {
        this.images.length = 0;
        this.update_images_preview();
        $('collage_canvas').hidden = true;
        $('collage_placeholder').hidden = false;
    }
    update_images_preview() {
        for (const thumb of document.querySelectorAll('.thumbnail')) thumb.remove();
        // Qt sizes thumbnails from the viewport at the last image refresh.
        // On switch to sinus the viewport grows without recreating those thumbnails.
        const side = Math.max(64, $('images_scroll').clientHeight - 10) - 4;
        for (const im of this.images) {
            const thumb = document.createElement('div'); thumb.className = 'thumbnail';
            thumb.style.setProperty('--thumb-size', side + 'px');
            const canvas = document.createElement('canvas'); thumb.append(canvas);
            display_image(im, canvas);
            $('images_layout').insertBefore(thumb, $('load_right_widget'));
        }
    }
    eval_mask_function(expr, x, y) { return compile_mask(expr, {x, y}).get(x, y); }
    compile_mask(expr) { return compile_mask(expr, null, null, this.float32Trig); }
    functional_mask_blend(a, b, expr, alpha, scale) {
        return functional_mask_blend(a, b, expr, alpha, scale, this.float32Trig);
    }
    generate_mask_preview(expr, width, height, alpha, scale) {
        return generate_mask_preview(expr, width, height, alpha, scale, this.float32Trig);
    }
    create_collage_function(...args) { return create_collage_function(...args); }
    display_mask(mask_img, i) { display_image(mask_img, $('mask_' + i)); $('preview_text_' + i).hidden = true; }
    generate_function_random() {
        try {
            this.expression = function_generator.generate_expression_from_grammar(this.grammar, this.config.minIters, this.config.maxIters, this.config.oscillations);
            $('mask_function_edit').value = this.expression;
            this.preview_mask();
        } catch (e) { this.message('Error', e.message); }
    }
    load_previous_function() {
        if (this.functions_history.length > 0) { $('mask_function_edit').value = this.functions_history.pop(); this.preview_mask_undo(); }
    }
    preview_mask() {
        try {
            const expr = $('mask_function_edit').value.trim();
            if (expr) {
                const w = value('width_spin') / 4, h = value('height_spin') / 4, current = $('mask_function_edit').value;
                if (!this.functions_history.includes(current)) {
                    if (this.previous_function !== null) {
                        this.functions_history.push(this.previous_function);
                        if (this.functions_history.length > 30) this.functions_history.shift();
                    }
                    this.previous_function = current;
                }
                for (let i = 0; i < 4; i++) this.display_mask(this.generate_mask_preview(expr, w, h, value('alpha_' + i), value('scale_' + i) / 4), i);
            }
        } catch (e) { this.message('Error', e.message); }
    }
    preview_mask_undo() {
        try {
            const expr = $('mask_function_edit').value.trim();
            if (expr) for (let i = 0; i < 4; i++) this.display_mask(this.generate_mask_preview(expr, value('width_spin'), value('height_spin'), value('alpha_' + i), value('scale_' + i)), i);
        } catch (e) { this.message('Error', e.message); }
    }
    create_collage() {
        if (this.images.length < 2) { this.message('Error', 'Load at least 2 images for mask mode!'); return; }
        try {
            const expr = $('mask_function_edit').value.trim();
            let collage;
            if ($('mode_combo').selectedIndex === 0) {
                if (expr) collage = this.functional_mask_blend(this.images[0], this.images[1], expr, value('alpha_scale_spin'), value('mask_scale_spin'));
                else throw new Error("cannot access local variable 'collage' where it is not associated with a value");
            } else collage = this.create_collage_function(this.images, value('amplitude_spin'), value('frequency_spin'), value('angle_spin'));
            collage = resize(collage, value('width_spin'), value('height_spin'), 'LANCZOS');
            this.display_collage(collage);
        } catch (e) { this.message('Error', e.message); }
    }
    display_collage(collage) { display_image(collage, $('collage_canvas')); $('collage_placeholder').hidden = true; this.current_collage = collage; }
    save_collage() {
        if (!this.current_collage) { this.message('Error', 'No collage to save!'); return; }
        $('save_filename').value = '';
        this.saveFilter = $('save_filter').value = '.png';
        $('save_dialog').showModal(); $('save_filename').focus();
    }
    write_collage() {
        if (!$('save_dialog').open) return;
        const filename = collageSaveName($('save_filename').value, $('save_filter').value);
        if (!filename) return;
        $('save_dialog').close();
        return this.run_file_operation(() => this.export_collage(filename));
    }
    async export_collage(filename) {
        try {
            const ext = collageFileExtension(filename);
            let bytes, type;
            if (ext === '.png' || ext === '.apng') { bytes = await encodePNG(this.current_collage); type = 'image/png'; }
            else if (ext === '.bmp' || ext === '.dib') { bytes = encodeBMP(this.current_collage); if (ext === '.dib') bytes = bytes.subarray(14); type = 'image/bmp'; }
            else if (['.ppm', '.pnm', '.pbm', '.pgm', '.pfm'].includes(ext)) {
                const header = new TextEncoder().encode(`P6\n${this.current_collage.width} ${this.current_collage.height}\n255\n`);
                bytes = new Uint8Array(header.length + this.current_collage.data.length); bytes.set(header); bytes.set(this.current_collage.data, header.length); type = 'image/x-portable-pixmap';
            } else if (['.jpg', '.jpeg', '.jpe', '.jfif', '.mpo'].includes(ext)) {
                bytes = encodeJPEG(this.current_collage); type = 'image/jpeg';
            } else if (ext === '.tif' || ext === '.tiff') {
                bytes = encodeTIFF(this.current_collage); type = 'image/tiff';
            } else if (ext === '.qoi') {
                bytes = encodeQOI(this.current_collage); type = 'image/qoi';
            } else if (ext === '.dds') {
                bytes = encodeDDS(this.current_collage); type = 'image/vnd-ms.dds';
            } else if (ext === '.pcx') {
                bytes = encodePCX(this.current_collage); type = 'image/x-pcx';
            } else if (['.tga', '.icb', '.vda', '.vst'].includes(ext)) {
                bytes = encodeTGA(this.current_collage); type = 'image/x-tga';
            } else if (ext === '.webp') {
                bytes = await encodeWebP(this.current_collage); type = 'image/webp';
            } else if (ext === '.avif' || ext === '.avifs') {
                bytes = await encodeAVIF(this.current_collage); type = 'image/avif';
            } else if (ext === '.gif') {
                bytes = await encodeGifRGB(this.current_collage); type = 'image/gif';
            } else if (ext === '.ico') {
                bytes = await encodeICO(this.current_collage); type = 'image/x-icon';
            } else if (ext === '.icns') {
                bytes = await encodeICNS(this.current_collage); type = 'image/icns';
            } else if (['.sgi', '.rgb', '.rgba', '.bw'].includes(ext)) {
                bytes = encodeSGI(this.current_collage, filename); type = 'image/sgi';
            } else if (ext === '.im') {
                bytes = encodeIM(this.current_collage, filename); type = 'application/octet-stream';
            } else if (['.jp2', '.j2k', '.jpc', '.jpf', '.jpx', '.j2c'].includes(ext)) {
                bytes = await encodeJP2(this.current_collage, filename);
                type = filename.endsWith('.j2k') ? 'image/j2c' : 'image/jp2';
            } else if (ext === '.pdf') {
                bytes = encodePDF(this.current_collage, filename); type = 'application/pdf';
            } else if (ext === '.eps' || ext === '.ps') {
                bytes = encodeEPS(this.current_collage); type = 'application/postscript';
            } else throw new Error(rgbExportErrors.get(ext) ?? `unknown file extension: ${ext}`);
            const url = URL.createObjectURL(new Blob([bytes], {type}));
            const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
        } catch (e) { await this.message('Error', 'Could not save collage: ' + e.message); }
    }
}
