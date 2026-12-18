import { paintLayerOverOpaque, supportsPolygonRaster } from '../../../../../_runtime/javafx-pisces/Polygon.js';
import { encodeImageIORGBA } from '../../../../../_runtime/java-imageio-png/ImageIO.mjs';
import { paintRotatedTextures, rotationComponents } from '../utils/PrismTexture.js';
import { layoutPrismText, paintPrismText, prismInkBounds } from '../utils/PrismText.js';
import { rgba } from '../utils/JavaFX.js';
import { AppProp } from '../properties/AppProp.js';
import { $, spinner, slider, INT_MAX, showError, dismissColorPalette } from './Controls.js';
import { BackgroundRenderer } from '../renderer/BackgroundRenderer.js';
import { HeartRenderer } from '../renderer/HeartRenderer.js';
import { BasicHeartPropertiesController } from './heart/BasicHeartPropertiesController.js';
import { HeartOutlinePropertiesController } from './heart/HeartOutlinePropertiesController.js';
import { HeartShapePropertiesController } from './heart/HeartShapePropertiesController.js';
import { HeartEffectsPropertiesController } from './heart/HeartEffectsPropertiesController.js';
import { HeartProperties } from './heart/HeartProperties.js';
import { BackgroundPropertiesController } from './background/BackgroundPropertiesController.js';
import { TextPropertiesController } from './text/TextPropertiesController.js';

const TEXT_FONT = '24px "Segoe UI", Arial, sans-serif';
// JavaFX's fixed 24px Windows System font uses this logical height. The
// text node scales around that line box, not around the fallback glyphs.
const TEXT_LINE_HEIGHT = 31.921875;
const windowsFileNames = /^Win/i.test(globalThis.navigator?.platform ?? '');
const hasFileExtension = path => path.split(/[\\/]/).pop().lastIndexOf('.') > 0;
const destinationKey = name => windowsFileNames ? name.toLowerCase() : name;

async function localSaveTarget(directory, fileName) {
    const path = windowsFileNames ? fileName.replaceAll('\\', '/') : fileName;
    const parts = path.split('/');
    const name = parts.pop();
    if (!name || name === '.' || name === '..' || path.startsWith('/') || windowsFileNames && /^[a-z]:/i.test(path))
        throw new Error('Choose a filename inside the selected folder.');
    const parent = [];
    for (const part of parts) {
        if (part === '..') {
            if (!parent.length) throw new Error('Choose a filename inside the selected folder.');
            parent.pop();
        } else if (part && part !== '.') parent.push(part);
    }
    for (const part of parent) directory = await directory.getDirectoryHandle(part);
    try {
        return {directory, name, entry: await directory.getFileHandle(name)};
    } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
    }
    if (windowsFileNames) {
        for await (const entry of directory.values()) {
            if (destinationKey(entry.name) !== destinationKey(name)) continue;
            if (entry.kind === 'directory') throw new Error('Choose a filename inside the selected folder.');
            return {directory, name, entry};
        }
    }
    return {directory, name};
}

export function snapshotBounds(width, height, textBounds, rotation) {
    const [cos,sin] = rotationComponents(rotation);
    // JavaFX Parent unions the transformed bounds of each child. Rotating
    // their untransformed union introduces corners with no content.
    const corners = [[0,0], [width,0], [width,height], [0,height]];
    const { x, y, width: textWidth, height: textHeight } = textBounds;
    // Even empty JavaFX Text has a zero-width line box that can extend the artboard.
    if (textHeight > 0) {
        corners.push([x,y], [x+textWidth,y], [x+textWidth,y+textHeight], [x,y+textHeight]);
    }
    const transformed = corners.map(([x,y]) => [
        (x - width / 2) * cos - (y - height / 2) * sin + width / 2,
        (x - width / 2) * sin + (y - height / 2) * cos + height / 2]);
    const left = Math.floor(Math.min(...transformed.map(c => c[0]))), top = Math.floor(Math.min(...transformed.map(c => c[1])));
    return { x: left, y: top, width: Math.ceil(Math.max(...transformed.map(c => c[0]))) - left,
        height: Math.ceil(Math.max(...transformed.map(c => c[1]))) - top };
}

export class MainFrameController extends AppProp {
    constructor() {
        super(); this.isInitDone = false;
        this.savedDestinations = new Set();
        this.heartCanvas = $('heartCanvas'); this.backgroundCanvas = $('backgroundCanvas'); this.canvasPane = $('canvasPane');
        this.autoUpdateCheck = $('autoUpdateCheck');
        this.heartProps = new HeartProperties();
        this.heartProps.setBasicHeartProperties(new BasicHeartPropertiesController());
        this.heartProps.setHeartOutlineProperties(new HeartOutlinePropertiesController());
        this.heartProps.setHeartShapeProperties(new HeartShapePropertiesController());
        this.heartProps.setHeartEffects(new HeartEffectsPropertiesController());
        this.heartProps.addListener(this);
        this.backgroundProps = new BackgroundPropertiesController(); this.backgroundProps.addListener(this);
        this.textProps = new TextPropertiesController(); this.textProps.addListener(this);
        this.imgWidthSpinner = spinner($('imageFields'), 'imgWidthSpinner', 'Width', 25, INT_MAX, 600, 10, true);
        this.imgHeightSpinner = spinner($('imageFields'), 'imgHeightSpinner', 'Height', 25, INT_MAX, 600, 10, true);
        this.imgWidthSpinner.addEventListener('valuechange', () => this.invalidated(this));
        this.imgHeightSpinner.addEventListener('valuechange', () => this.invalidated(this));
        this.canvasRotationSlider = slider($('imageFields'), 'canvasRotationSlider', 'Rotation', 0, 360, 0, 90, 1, true);
        this.canvasRotationSlider.addEventListener('input', () => { this.canvasPane.style.transform = `rotate(${this.getImageRotation()}deg)`; });
        $('updateImageButton').onclick = () => this.updateImageButtonAction();
        $('saveImageButton').onclick = () => this.saveImageButtonButtonAction();
        this.openSaveDialog = this.initSaveDialog();
        this.initWindow(); this.isInitDone = true; this.renderImage();
    }
    initSaveDialog() {
        const saveDialog = $('saveDialog');
        const overwrite = $('saveOverwriteDialog');
        const saveName = $('saveFileName');
        const choose = $('chooseSaveFolder');
        const fallback = $('useDownloads');
        const approve = saveDialog.querySelector('[value=save]');
        let directory, session, pendingDestination;
        let busy = false, writing = false;
        const setBusy = value => { busy = approve.disabled = choose.disabled = fallback.disabled = value; };
        const setDirectory = value => {
            directory = value;
            $('saveDestination').value = directory?.name ?? 'Downloads';
            fallback.hidden = !directory;
        };
        $('saveFolderControls').hidden = typeof window.showDirectoryPicker !== 'function';
        choose.onclick = async () => {
            const request = session;
            setBusy(true);
            try {
                const selected = await window.showDirectoryPicker({id:'heart-generator-output',mode:'readwrite'});
                if (saveDialog.open && session === request) setDirectory(selected);
            } catch (error) {
                if (saveDialog.open && session === request && error.name !== 'AbortError') showError(error.message);
            } finally {
                if (session === request) {
                    setBusy(false);
                    if (saveDialog.open && !$('errorDialog').open) saveName.focus();
                }
            }
        };
        fallback.onclick = () => { setDirectory(undefined); saveName.focus(); };
        const finishSave = ({fileName, target}) => {
            saveDialog.close();
            if (!target) { this.saveImage(fileName); return; }
            writing = $('saveImageButton').disabled = true;
            this.saveImage(fileName, target).finally(() => { writing = $('saveImageButton').disabled = false; });
        };
        const confirmSave = (destination, exists) => {
            if (!exists) { finishSave(destination); return; }
            pendingDestination = destination;
            $('saveOverwriteMessage').textContent = `A file named "${destination.fileName}" already exists. Do you want to replace it?`;
            overwrite.showModal();
        };
        overwrite.querySelector('form').addEventListener('submit', event => {
            if (event.submitter?.value !== 'replace') return;
            event.preventDefault();
            overwrite.close();
            finishSave(pendingDestination);
        });
        overwrite.addEventListener('close', () => {
            if (saveDialog.open && !overwrite.open) saveName.focus();
        });
        saveDialog.querySelector('form').addEventListener('submit', async event => {
            if (event.submitter?.value !== 'save') return;
            event.preventDefault();
            // JavaFX snapshots and writes the image as part of approving Save.
            if (overwrite.open || busy) return;
            const draft = saveName.value;
            const fileName = windowsFileNames && !hasFileExtension(draft) ? draft + '.png' : draft;
            if (!directory) {
                confirmSave({fileName}, this.savedDestinations.has(destinationKey(fileName)));
                return;
            }
            const request = session;
            setBusy(true);
            try {
                const target = await localSaveTarget(directory, fileName);
                if (saveDialog.open && session === request) confirmSave({fileName, target}, Boolean(target.entry));
            } catch (error) {
                if (saveDialog.open && session === request) showError(`Can't save an image: ${fileName}\n${error.message}`);
            } finally {
                if (session === request) setBusy(false);
            }
        });
        return () => {
            if (saveDialog.open || writing) return;
            session = {};
            setBusy(false);
            saveName.value = '';
            saveDialog.showModal();
        };
    }
    updateImageButtonAction() { this.renderImage(); }
    saveImageButtonButtonAction() {
        this.openSaveDialog();
    }
    async saveImage(fileName, target) {
        try {
            const canvas = this.snapshot();
            const png = encodeImageIORGBA(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height));
            if (target) {
                const entry = target.entry ?? await target.directory.getFileHandle(target.name, {create:true});
                await png.stream().pipeTo(await entry.createWritable());
                return;
            }
            const blob = hasFileExtension(fileName) ? png : png.slice(0, png.size, 'application/octet-stream');
            const url = URL.createObjectURL(blob), link = document.createElement('a');
            link.href = url; link.download = fileName;
            try {
                link.click();
                this.savedDestinations.add(destinationKey(fileName));
            } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
        } catch (error) { showError(`Can't save an image: ${fileName}\n${error.message}`); }
    }
    invalidated(observable) {
        super.invalidated(observable);
        if (this.isAutoUpdateEnabled()) this.renderImage();
    }
    renderImage() {
        if (!this.isInitDone) return;
        try {
            this.updateUI();
            new BackgroundRenderer(this.getBackgroundProperties(), this.backgroundCanvas).render();
            new HeartRenderer(this.getHeartProperties(), this.heartCanvas).render();
        } catch (error) { showError(`Rendering failed.\n${error.message}`); }
    }
    getBackgroundProperties() { return this.backgroundProps; }
    getHeartProperties() { return this.heartProps; }
    getTextProperties() { return this.textProps; }
    getImageWidth() { return this.imgWidthSpinner.numberValue; }
    getImageHeight() { return this.imgHeightSpinner.numberValue; }
    getImageRotation() { return Number(this.canvasRotationSlider.value); }
    isAutoUpdateEnabled() { return this.autoUpdateCheck.checked; }
    updateUI() { this.updateCanvas(); this.updateText(); }
    updateCanvas() {
        this.canvasPane.style.transform = `rotate(${this.getImageRotation()}deg)`;
        this.setCanvasSize(this.getImageWidth(), this.getImageHeight());
    }
    setCanvasSize(imgWidth, imgHeight) {
        const changed = this.heartCanvas.width !== imgWidth || this.heartCanvas.height !== imgHeight;
        for (const canvas of [this.backgroundCanvas, this.heartCanvas]) {
            if (canvas.width !== imgWidth) canvas.width = imgWidth;
            if (canvas.height !== imgHeight) canvas.height = imgHeight;
            // Chromium can allocate a zero-sized backing surface for unsupported dimensions.
            if (!canvas.getContext('2d')) throw new Error('java.lang.OutOfMemoryError');
        }
        if (changed) {
            this.resizePreview(imgWidth, imgHeight);
            this.heartProps.getBasicProperties().canvasSizeChanged(imgWidth, imgHeight);
            this.backgroundProps.canvasSizeChanged(imgWidth, imgHeight);
        }
    }
    updateText() {
        const p = this.textProps, canvas = $('textCanvas'), gc = canvas.getContext('2d');
        const text = p.getText();
        const sx = p.getSizeX(), sy = p.getSizeY();
        const prism = layoutPrismText(text,p.isUnderline(),p.isStrikethrough());
        this.prismText = null;
        if (prism && supportsPolygonRaster(prism.width*sx+8,prism.height*sy+8)) {
            const x=this.heartCanvas.width / 2 + p.getPositionX()+prism.width/2*(1-sx);
            const y=this.heartCanvas.height / 2 + p.getPositionY()+prism.height/2*(1-sy);
            const color=rgba(p.getColor());
            const unscaled=sx===1 && sy===1;
            const ink=prismInkBounds(prism,unscaled?x:0,unscaled?y:0);
            const left=unscaled?ink.left:Math.floor(x+ink.left*sx)-2;
            const top=unscaled?ink.top:Math.floor(y+ink.top*sy)-2;
            const right=unscaled?ink.right:Math.ceil(x+ink.right*sx)+2;
            const bottom=unscaled?ink.bottom:Math.ceil(y+ink.bottom*sy)+2;
            canvas.width=right-left;
            canvas.height=bottom-top;
            const image=gc.createImageData(canvas.width,canvas.height);
            if(paintPrismText(image.data,canvas.width,canvas.height,prism,x-left,y-top,color,[sx,0,0,sy])){
                // The transparent preview uses straight RGBA. Save composites
                // the masks onto the artwork directly to avoid this conversion.
                for(let i=0;i<image.data.length;i+=4){
                    const a=image.data[i+3];
                    if(a && a!==255)for(let k=0;k<3;k++)image.data[i+k]=Math.round(image.data[i+k]*255/a);
                }
                gc.putImageData(image,0,0);
                canvas.style.left=`${left}px`;canvas.style.top=`${top}px`;
                this.textCanvasPosition={x:left,y:top};
                // The outside stroke of width zero still pads the decoration
                // rectangle's geometric bounds by half a pixel on each side.
                const pad=prism.decorations.length?0.5:0;
                const bounds=prism.bounds??{left:-pad,top:0,right:prism.width+pad,bottom:prism.height};
                this.textBounds={x:x+bounds.left*sx,y:y+bounds.top*sy,
                    width:(bounds.right-bounds.left)*sx,height:(bounds.bottom-bounds.top)*sy};
                this.prismText={layout:prism,x,y,sx,sy,color};
                return;
            }
        }
        gc.font = TEXT_FONT;
        const metrics = gc.measureText(text);
        const width = metrics.width, ascent = metrics.fontBoundingBoxAscent ?? 22;
        const height = ascent + (metrics.fontBoundingBoxDescent ?? 6);
        const x = this.heartCanvas.width / 2 + p.getPositionX() + width / 2 * (1 - sx);
        const y = this.heartCanvas.height / 2 + p.getPositionY() + TEXT_LINE_HEIGHT / 2 * (1 - sy);
        this.textBounds = { x, y, width: width * sx, height: TEXT_LINE_HEIGHT * sy };
        const left = Math.floor(x), top = Math.floor(y);
        canvas.width = Math.max(1, Math.ceil(width * sx + x - left) + 2);
        canvas.height = Math.max(1, Math.ceil(height * sy + y - top) + 2);
        canvas.style.left = `${left}px`; canvas.style.top = `${top}px`;
        gc.font = TEXT_FONT; gc.fillStyle = p.getColor(); gc.strokeStyle = p.getColor();
        gc.translate(x - left, y - top); gc.scale(sx, sy);
        gc.fillText(text, 0, ascent);
        gc.lineWidth = 1.2;
        for (const [enabled, offset] of [[p.isUnderline(), 2], [p.isStrikethrough(), -7]]) if (enabled) {
            gc.beginPath(); gc.moveTo(0, ascent + offset); gc.lineTo(width, ascent + offset); gc.stroke();
        }
        this.textCanvasPosition = { x: left, y: top };
    }
    snapshot() {
        const width = this.heartCanvas.width, height = this.heartCanvas.height;
        const rotation = this.getImageRotation();
        const bounds = snapshotBounds(width, height, this.textBounds, rotation);
        const snapshot = document.createElement('canvas'); snapshot.width = bounds.width; snapshot.height = bounds.height;
        const gc = snapshot.getContext('2d');
        gc.fillStyle = 'white'; gc.fillRect(0, 0, snapshot.width, snapshot.height);
        gc.translate(-bounds.x + width / 2, -bounds.y + height / 2);
        gc.rotate(rotation % 360 * Math.PI / 180); gc.translate(-width / 2, -height / 2);
        const background = this.backgroundCanvas.fxBackgroundLayer;
        const layer = this.heartCanvas.fxShapeLayer;
        const unrotated = rotation % 360 === 0;
        const prismRotate = !unrotated && background && (layer || this.heartCanvas.fxShapeBlank) &&
            supportsPolygonRaster(bounds.width, bounds.height);
        if (prismRotate) {
            const base = gc.getImageData(0, 0, bounds.width, bounds.height);
            paintRotatedTextures(base.data, bounds, width, height, rotation, layer ? [background, layer] : [background]);
            gc.putImageData(base, 0, 0);
        } else if (!unrotated || !background) gc.drawImage(this.backgroundCanvas, 0, 0);
        if (unrotated && (background || layer)) {
            // Keep the original integer premultiplied samples through Save.
            // Drawing the visible HTML canvas would round them a second time.
            const base = gc.getImageData(-bounds.x, -bounds.y, width, height);
            if (background) paintLayerOverOpaque(base.data, background);
            if (layer) paintLayerOverOpaque(base.data, layer);
            gc.putImageData(base, -bounds.x, -bounds.y);
        }
        if (!prismRotate && (!unrotated || !layer)) gc.drawImage(this.heartCanvas, 0, 0);
        if (this.prismText && supportsPolygonRaster(bounds.width,bounds.height)) {
            const data=gc.getImageData(0,0,bounds.width,bounds.height);
            const {layout,x,y,sx,sy,color}=this.prismText;
            const [cos,sin]=rotationComponents(rotation);
            const dx=x-width/2,dy=y-height/2;
            if(paintPrismText(data.data,bounds.width,bounds.height,layout,
                width/2-bounds.x+cos*dx-sin*dy,height/2-bounds.y+sin*dx+cos*dy,color,
                [cos*sx,sin*sx,-sin*sy,cos*sy])){
                gc.putImageData(data,0,0);
                return snapshot;
            }
        }
        gc.drawImage($('textCanvas'), this.textCanvasPosition.x, this.textCanvasPosition.y);
        return snapshot;
    }
    initWindow() {
        const accordion = $('accordion');
        const titles = Array.from(accordion.querySelectorAll('.paneTitle'));
        const expand = selected => {
            for (const title of titles) {
                const expanded = title === selected;
                title.parentElement.classList.toggle('expanded', expanded);
                title.setAttribute('aria-expanded', String(expanded));
            }
        };
        for (const title of titles) title.onclick = () => {
            expand(title.getAttribute('aria-expanded') === 'true' ? null : title);
        };
        const directions = new Map([
            ['ArrowDown', 1], ['ArrowRight', 1], ['ArrowUp', -1], ['ArrowLeft', -1],
            ['PageDown', 1], ['PageUp', -1],
        ]);
        accordion.addEventListener('keydown', event => {
            if (event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
            const index = titles.indexOf(event.target);
            if (index < 0) return;
            const {key} = event;
            if (key === 'Enter') {
                event.preventDefault();
                if (!event.repeat) this.saveImageButtonButtonAction();
                return;
            }
            const direction = directions.get(key);
            let next;
            if (direction) next = (index + titles.length + direction) % titles.length;
            else if (key === 'Home') next = 0;
            else if (key === 'End') next = titles.length - 1;
            else return;
            event.preventDefault();
            if (!key.startsWith('Arrow')) expand(titles[next]);
            titles[next].focus();
        });
        $('updateMenuButton').onclick = () => {
            $('updateMenu').hidden = !$('updateMenu').hidden;
            $('updateMenuButton').setAttribute('aria-expanded', String(!$('updateMenu').hidden));
        };
        const hideUpdateMenu = () => {
            $('updateMenu').hidden = true;
            $('updateMenuButton').setAttribute('aria-expanded', 'false');
        };
        $('autoUpdateCheck').onchange = hideUpdateMenu;
        document.addEventListener('pointerdown', event => {
            if (!event.target.closest('.updateRow')) hideUpdateMenu();
            if (!$('colorDialog').open && !event.target.closest('.colorPalette, .colorPicker')) dismissColorPalette();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                if (!$('colorDialog').open) dismissColorPalette(true);
                hideUpdateMenu();
            }
            if (event.key === 'Enter' && !event.defaultPrevented && !event.target.closest('textarea,select,button,dialog')) this.saveImageButtonButtonAction();
        });
        $('errorDialog').querySelector('button').onclick = () => $('errorDialog').close();
        this.initDividers();
        const viewport = $('renderCanvasContainer');
        const horizontal = {offset:'scrollLeft', size:'clientWidth', content:'scrollWidth'};
        const vertical = {offset:'scrollTop', size:'clientHeight', content:'scrollHeight'};
        const scrollOffsets = new Map();
        const scrollPosition = (axis, range) => {
            const current = viewport[axis.offset], previous = scrollOffsets.get(axis);
            return previous?.pixel === current && previous.range === range ? previous.position : current;
        };
        const setScrollPosition = (axis, position, range) => {
            position = Math.max(0, Math.min(range, position));
            viewport[axis.offset] = -Math.round(-position);
            scrollOffsets.set(axis, {position, pixel:viewport[axis.offset], range});
        };
        const scrollByDelta = (axis, delta) => {
            const contentSize = viewport[axis.content];
            const range = contentSize - viewport[axis.size];
            if (!delta || range <= 0) return false;
            setScrollPosition(axis, scrollPosition(axis, range) + delta * range / contentSize, range);
            return true;
        };
        const holder = $('canvasHolder');
        this.resizePreview = (width, height) => {
            const before = [horizontal, vertical].map(axis => {
                const content = viewport[axis.content], range = content - viewport[axis.size];
                return {axis, content, range, position:scrollPosition(axis, range)};
            });
            holder.style.setProperty('--art-width', `${width}px`);
            holder.style.setProperty('--art-height', `${height}px`);
            for (const {axis, content, range, position} of before) {
                const size = viewport[axis.size], nextContent = viewport[axis.content], nextRange = nextContent-size;
                if (content === nextContent && range === nextRange) continue;
                let fraction = range > 0 ? position / range : 0;
                if (content !== nextContent && fraction > 0 && nextRange > 0) {
                    // JavaFX compensates for changed content bounds using
                    // the snapped positions before and after the change.
                    const oldOffset = Math.round(1 - fraction * (content - size));
                    const newOffset = Math.round(1 - fraction * nextRange);
                    if (oldOffset || newOffset) fraction *= oldOffset / newOffset;
                }
                setScrollPosition(axis, fraction * nextRange, nextRange);
            }
        };
        let drag;
        viewport.addEventListener('pointerdown', event => {
            if (drag || event.button < 0 || event.button > 2) return;
            scrollOffsets.clear();
            viewport.focus({preventScroll:true});
            drag = {id:event.pointerId, x:event.clientX, y:event.clientY,
                left:viewport.scrollLeft, top:viewport.scrollTop};
            viewport.setPointerCapture(drag.id);
        });
        viewport.addEventListener('pointermove', event => {
            if (drag?.id !== event.pointerId) return;
            viewport.scrollLeft = drag.left + drag.x - event.clientX;
            viewport.scrollTop = drag.top + drag.y - event.clientY;
        });
        viewport.addEventListener('lostpointercapture', event => {
            if (drag?.id === event.pointerId) drag = undefined;
        });
        viewport.addEventListener('contextmenu', event => event.preventDefault());
        viewport.addEventListener('wheel', event => {
            const mode = event.deltaMode;
            for (const [delta, axis] of [[event.deltaX,horizontal], [event.deltaY,vertical]]) {
                const unit = mode === 1 ? 16 : mode === 2 ? viewport[axis.size] : 1;
                if (scrollByDelta(axis, delta * unit)) event.preventDefault();
            }
        }, {passive:false});
        const steps = new Map([
            ['ArrowLeft',[horizontal,-1]], ['ArrowRight',[horizontal,1]],
            ['ArrowUp',[vertical,-1]], ['ArrowDown',[vertical,1]],
            ['PageUp',[vertical,-1]], ['PageDown',[vertical,1]], [' ',[vertical,1]],
        ]);
        viewport.addEventListener('keydown', event => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === 'Tab') {
                event.preventDefault();
                const next = event.shiftKey ? $('saveImageButton') : document.querySelector('#accordion .paneTitle');
                next.focus();
                return;
            }
            const step = steps.get(event.key);
            const end = event.key === 'End';
            if (!step && !end && event.key !== 'Home') return;
            event.preventDefault();
            if (event.shiftKey) return;
            if (step) {
                // JavaFX's ScrollPane routes page and Space bindings to
                // the same unit step as the arrow keys.
                const [axis,direction] = step;
                scrollByDelta(axis, direction * viewport[axis.size] * 0.1);
            } else {
                const delta = end ? Infinity : -Infinity;
                scrollByDelta(horizontal, delta);
                scrollByDelta(vertical, delta);
            }
        });
    }

    initDividers() {
        const frame = $('mainFrame'), properties = $('properties');
        const columns = $('horizontalDivider'), rows = $('verticalDivider');
        let sidebar = 252, top = 459, availableHeight = 653;
        // JavaFX divides window height changes between the two resizable
        // panes and alternates which one receives the remaining pixel.
        let extraToTop = false;
        const setTop = height => {
            top = height;
            properties.style.setProperty('--content-height', `${top}px`);
        };
        const resize = () => {
            const available = Math.max(0, properties.clientHeight - rows.offsetHeight);
            const delta = available - availableHeight;
            let share = Math.trunc(delta / 2);
            if (delta % 2 !== 0) {
                if (extraToTop) share += Math.sign(delta);
                extraToTop = !extraToTop;
            }
            const bottom = availableHeight - top;
            if (top + share < 0 && bottom + delta >= 0) share = 0;
            else if (bottom + delta - share < 0 && top + delta >= 0) share = delta;
            setTop(Math.max(0, Math.min(available, top + share)));
            availableHeight = available;
        };
        const bind = (divider, coordinate, size, limit, set) => {
            let drag;
            divider.addEventListener('pointerdown', event => {
                if (drag || event.button < 0 || event.button > 2) return;
                drag = {id:event.pointerId, origin:event[coordinate], size:size()};
                divider.setPointerCapture(drag.id);
            });
            divider.addEventListener('pointermove', event => {
                if (drag?.id !== event.pointerId) return;
                const requested = Math.round(drag.size + event[coordinate] - drag.origin);
                set(Math.max(0, Math.min(limit(), requested)));
            });
            divider.addEventListener('lostpointercapture', event => {
                if (drag?.id === event.pointerId) drag = undefined;
            });
            divider.addEventListener('contextmenu', event => event.preventDefault());
        };
        bind(columns, 'clientX', () => sidebar, () => frame.clientWidth - columns.offsetWidth, width => {
            sidebar = width;
            frame.style.setProperty('--sidebar-width', `${width}px`);
        });
        bind(rows, 'clientY', () => top, () => availableHeight, setTop);
        resize();
        document.defaultView?.addEventListener('resize', resize);
    }
}
