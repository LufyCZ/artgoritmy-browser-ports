import { AppProp } from '../properties/AppProp.js';
import { parseSpinnerNumber, formatSpinnerDouble, decimalStep } from '../utils/Numbers.js';
import { rgba, hsbToRgb, rgbToHsb } from '../utils/JavaFX.js';

export const $ = id => document.getElementById(id);
export const DOUBLE_MAX = Number.MAX_VALUE;
export const INT_MAX = 2147483647;

export function showError(message) {
    $('errorText').textContent = message;
    if (!$('errorDialog').open) $('errorDialog').showModal();
}

export function field(parent, label, control) {
    const lab = document.createElement('label');
    lab.textContent = label;
    const input = control.matches('input,select,textarea') ? control : control.querySelector('input,select,button');
    if (input?.id) lab.htmlFor = input.id;
    const cell = document.createElement('div');
    cell.className = 'control';
    cell.append(control);
    parent.append(lab, cell);
    return input;
}

export function grid(parent) {
    const div = document.createElement('div');
    div.className = 'fields'; parent.append(div); return div;
}

export function spinner(parent, id, label, min, max, value, step, integer = false) {
    const wrap = document.createElement('div'); wrap.className = 'spinner';
    const input = document.createElement('input');
    input.type = 'text'; input.id = id; input.setAttribute('role', 'spinbutton');
    input.min = min; input.max = max; input.step = step;
    let numberValue = value;
    Object.defineProperty(input, 'numberValue', { get() {
        if (numberValue === null) throw new Error('java.lang.NullPointerException');
        return numberValue;
    } });
    input.value = integer ? String(value) : formatSpinnerDouble(value);
    input.setAttribute('aria-valuemin', min); input.setAttribute('aria-valuemax', max);
    input.setAttribute('aria-valuenow', value);
    input.setNumber = (v, preserveDraft = false) => {
        v = v === null ? null : v < min ? min : v > max ? max : v;
        const changed = !Object.is(v, numberValue);
        numberValue = v;
        if (changed || !preserveDraft) input.value = v === null ? '' : integer ? String(v) : formatSpinnerDouble(v);
        input.setAttribute('aria-valuenow', v);
        if (changed) input.dispatchEvent(new Event('valuechange'));
    };
    input.commit = () => input.setNumber(parseSpinnerNumber(input.value, integer), true);
    const stepValue = direction => {
        const increment = direction * step;
        input.setNumber(integer ? (input.numberValue + increment) | 0 : decimalStep(input.numberValue, increment), true);
    };
    input.addEventListener('keydown', e => {
        // The editable JavaFX 8 editor intercepts vertical keys before the spinner can step.
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
        if (e.key !== 'Enter') return;
        e.preventDefault(); e.stopPropagation();
        try { input.commit(); }
        catch (error) { showError(error.message); }
    });
    wrap.append(input);
    for (const [symbol, direction] of [['▴', 1], ['▾', -1]]) {
        const button = document.createElement('button'); button.textContent = symbol;
        button.setAttribute('aria-label', `${direction > 0 ? 'Increase' : 'Decrease'} ${label}`);
        button.tabIndex = -1;
        let repeat;
        const stop = () => { clearInterval(repeat); repeat = undefined; };
        const spin = () => {
            try { input.commit(); stepValue(direction); }
            catch (error) { stop(); showError(error.message); }
        };
        button.addEventListener('pointerdown', event => {
            if (!event.isPrimary) return;
            event.preventDefault(); input.focus(); button.setPointerCapture(event.pointerId);
            repeat = setInterval(spin, 750);
            spin();
        });
        button.addEventListener('contextmenu', event => event.preventDefault());
        button.addEventListener('pointerup', stop);
        button.addEventListener('pointercancel', stop);
        button.addEventListener('lostpointercapture', stop);
        button.addEventListener('click', event => { if (event.detail === 0) spin(); });
        wrap.append(button);
    }
    field(parent, label, wrap);
    return input;
}

export function slider(parent, id, label, min, max, value, major = 25, block = 10, snap = false, minor = 3) {
    const wrap = document.createElement('div'); wrap.className = 'slider';
    const input = document.createElement('input');
    input.type = 'range'; input.id = id; input.min = min; input.max = max; input.step = 'any'; input.value = value;
    const ticks = document.createElement('div'); ticks.className = 'ticks';
    const updateTicks = () => {
        ticks.replaceChildren();
        const low = Number(input.min), high = Number(input.max), span = high - low;
        const stride = major * Math.max(1, Math.ceil(span / major / 5));
        const values = [low];
        // Keep both endpoints and align the labels with their actual track positions.
        for (let t = low + stride; t < high - stride / 2; t += stride) values.push(t);
        if (high !== low) values.push(high);
        for (const t of values) {
            const tick = document.createElement('span');
            tick.textContent = Number(t.toFixed(2));
            tick.style.left = `${span > 0 ? (t - low) / span * 100 : 0}%`;
            ticks.append(tick);
        }
    };
    input.setBounds = (low, high) => {
        const old = input.value;
        input.min = low; input.max = high; updateTicks();
        if (old !== input.value) input.dispatchEvent(new Event('input'));
    };
    const snapValue = () => {
        const tickSpacing = major / (minor + 1), low = Number(input.min), high = Number(input.max);
        input.value = Math.max(low, Math.min(high, Math.floor((Number(input.value) - low) / tickSpacing + 0.5) * tickSpacing + low));
    };
    input.addEventListener('pointerdown', event => {
        const rect = input.getBoundingClientRect();
        const thumbX = rect.left + 7 + (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * (rect.width - 14);
        input.fxDragging = Math.abs(event.clientX - thumbX) <= 7;
    });
    input.addEventListener('pointerup', () => {
        const dragging = input.fxDragging; input.fxDragging = false;
        if (snap && dragging) {
            const value = input.value; snapValue();
            if (value !== input.value) input.dispatchEvent(new Event('input'));
        }
    });
    input.addEventListener('input', () => { if (snap && !input.fxDragging) snapValue(); });
    const setFromKey = value => {
        const previous = input.value;
        input.value = value;
        if (snap) snapValue();
        if (previous !== input.value) input.dispatchEvent(new Event('input'));
    };
    input.addEventListener('keydown', e => {
        if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)) e.preventDefault();
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            const increment = snap ? Math.max(block, major / (minor + 1)) : block;
            setFromKey(Number(input.value) + (e.key === 'ArrowRight' ? increment : -increment));
        }
    });
    input.addEventListener('keyup', e => {
        // JavaFX handles endpoints only when the key is released.
        if (e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        setFromKey(Number(e.key === 'Home' ? input.min : input.max));
    });
    updateTicks(); wrap.append(input, ticks); field(parent, label, wrap); return input;
}

export function checkbox(parent, id, label, selected, text = '') {
    const wrap = document.createElement('label');
    const input = document.createElement('input'); input.type = 'checkbox'; input.id = id; input.checked = selected;
    wrap.append(input, document.createTextNode(text));
    field(parent, label, wrap);
    if (text === 'allow') parent.children[parent.children.length - 2].style.fontWeight = 'bold';
    return input;
}

export function select(parent, id, label, items, selected) {
    const input = document.createElement('select'); input.id = id;
    items.forEach((item, i) => input.add(new Option(String(item), i)));
    input.selectedIndex = selected; field(parent, label, input); return input;
}

const names = { '#ffffff': 'White', '#ff0000': 'Red', '#8b0000': 'Dark Red', '#00008b': 'Dark Blue', '#000000': 'Black' };
const paletteColumns = 12;
// The stock JavaFX 8 Modena ColorPicker grid, in row and Tab order.
const colors = `
    ffffff f2f2f2 e6e6e6 cccccc b3b3b3 999999 808080 666666 4d4d4d 333333 1a1a1a 000000
    003333 001a80 1a0068 330033 4d001a 990000 993300 994d00 996600 999900 666600 003300
    1a4d4d 1a3399 331a80 4d1a4d 661a33 b31a1a b34d1a b3661a b3801a b3b31a 80801a 1a4d1a
    336666 334db3 4d3399 663366 80334d cc3333 cc6633 cc8033 cc9933 cccc33 999933 336633
    4d8080 4d66cc 664db3 804d80 994d66 e64d4d e6804d e6994d e6b34d e6e64d b3b34d 4d804d
    669999 6680e6 8066cc 996699 b36680 ff6666 ff9966 ffb366 ffcc66 ffff4d cccc66 669966
    80b3b3 8099ff 9980e6 b380b3 cc8099 ff8080 ff9980 ffcc80 ffe666 ffff66 e6e680 80b380
    99cccc 99b3ff b399ff cc99cc e699b3 ff9999 ffb380 ffcc99 ffe680 ffff80 e6e699 99cc99
    b3e6e6 b3ccff ccb3ff e6b3e6 e6b3cc ffb3b3 ffb399 ffe6b3 ffe699 ffff99 e6e6b3 b3e6b3
    ccffff cce6ff e6ccff ffccff ffcce6 ffcccc ffccb3 ffe6cc ffffb3 ffffcc e6e6cc ccffcc
`.trim().split(/\s+/).map(rgb => '#'+rgb);

export function dismissColorPalette(restoreFocus = false) {
    const popup = document.querySelector('.colorPalette');
    if (!popup) return;
    const owner = $(popup.dataset.owner);
    popup.remove();
    owner?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) owner?.focus();
}

export function colorPicker(parent, id, label, value = '#ffffff') {
    const customColors = [];
    let colorMode = 'hsb';
    const wrap = document.createElement('div'); wrap.style.width = '100%';
    const input = document.createElement('input'); input.type = 'hidden'; input.id = id;
    const button = document.createElement('button'); button.className = 'colorPicker'; button.id = `${id}Button`;
    button.setAttribute('aria-label', label); button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    const setValue = color => {
        const changed = color !== input.value;
        input.value = color;
        const swatch = document.createElement('span'); swatch.className = 'swatch'; swatch.style.background = color;
        button.replaceChildren(swatch, document.createTextNode(names[color.toLowerCase()] || color.toUpperCase()));
        if (changed) input.dispatchEvent(new Event('change'));
    };
    input.setColor = setValue; setValue(value);
    button.addEventListener('click', () => {
        if (button.getAttribute('aria-expanded') === 'true') {
            dismissColorPalette(true);
            return;
        }
        dismissColorPalette();
        const popup = document.createElement('div'); popup.className = 'colorPalette'; popup.setAttribute('role', 'dialog');
        popup.dataset.owner = button.id;
        popup.tabIndex = -1;
        popup.setAttribute('aria-label', 'Colors');
        const palette = document.createElement('div'); palette.className = 'colors';
        palette.setAttribute('role', 'group'); palette.setAttribute('aria-label', 'Palette');
        const makeSwatch = color => {
            const swatch = document.createElement('button'); swatch.style.background = color;
            swatch.title = color; swatch.setAttribute('aria-label', names[color] || color);
            swatch.onclick = () => { setValue(color); dismissColorPalette(true); };
            return swatch;
        };
        const cells = colors.map(makeSwatch);
        palette.append(...cells);
        popup.append(palette);
        if (customColors.length) {
            const heading = document.createElement('div'); heading.textContent = 'Custom Colors';
            const saved = document.createElement('div'); saved.className = 'colors';
            saved.setAttribute('role', 'group'); saved.setAttribute('aria-label', 'Custom Colors');
            const choices = customColors.map(makeSwatch);
            saved.append(...choices); cells.push(...choices);
            popup.append(heading,saved);
        }
        const custom = document.createElement('button'); custom.textContent = 'Custom Color...';
        custom.onclick = () => {
            const dialog = $('colorDialog');
            const web = $('webColor'), opacityInput = $('opacity');
            const original = input.value;
            let [r, g, b, a] = rgba(original);
            let webDraft = '', webSelection;
            const validWebDraft = /^#?[a-f0-9]{0,6}$/i;
            const readNumbers = ids => {
                const controls = ids.map($);
                return controls.every(control => control.value !== '' && control.validity.valid)
                    ? controls.map(control => Number(control.value)) : null;
            };
            const currentColor = () => {
                const opacity = readNumbers(['opacity']);
                if (!opacity) return null;
                const alpha = opacity[0] / 100;
                return [r, g, b].every(Number.isInteger) && alpha === 1 ? $('customColor').value : `rgba(${r},${g},${b},${alpha})`;
            };
            const refreshWebDraft = () => { webDraft = web.value = $('customColor').value; };
            const preview = (refreshWeb = false) => {
                const color = currentColor();
                if (!color) return;
                if (refreshWeb && color !== input.value) refreshWebDraft();
                setValue(color);
            };
            const sync = source => {
                const hex = '#' + [r, g, b].map(c => Math.floor(c + 0.5).toString(16).padStart(2, '0')).join('');
                $('customColor').value = hex;
                refreshWebDraft();
                if (source !== 'rgb') [r, g, b].forEach((v, i) => { $((['red', 'green', 'blue'])[i]).value = v; });
                if (source !== 'hsb') rgbToHsb(r / 255, g / 255, b / 255).forEach((v, i) => { $((['hue', 'saturation', 'brightness'])[i]).value = i ? v * 100 : v; });
            };
            sync();
            opacityInput.value = a / 255 * 100;
            for (const mode of dialog.querySelectorAll('[name=colorMode]')) {
                mode.checked = mode.value === colorMode;
                mode.onchange = () => {
                    colorMode = mode.value;
                    for (const name of ['hsb', 'rgb', 'web']) $(`${name}Fields`).hidden = name !== colorMode;
                };
            }
            for (const name of ['hsb', 'rgb', 'web']) $(`${name}Fields`).hidden = name !== colorMode;
            $('customColor').oninput = () => { [r, g, b] = rgba($('customColor').value); sync(); preview(); };
            web.onbeforeinput = event => {
                const start = web.selectionStart, end = web.selectionEnd;
                webSelection = [start, end];
                const inserted = event.data ?? event.dataTransfer?.getData('text/plain');
                if (!event.isComposing && event.inputType?.startsWith('insert') && inserted != null &&
                    !validWebDraft.test(web.value.slice(0, start) + inserted + web.value.slice(end))) {
                    event.preventDefault();
                }
            };
            const updateWeb = () => {
                const typed = web.value;
                if (!validWebDraft.test(typed)) {
                    web.value = webDraft;
                    if (webSelection) web.setSelectionRange(...webSelection);
                    return;
                }
                webDraft = typed;
                if (!/^#?[a-f0-9]{6}$/i.test(typed)) return;
                [r, g, b] = rgba(typed.startsWith('#') ? typed : '#' + typed);
                // JavaFX WebColorField commits Color.web(hex) including its opaque alpha.
                opacityInput.value = '100';
                sync();
                preview();
            };
            web.oninput = event => { if (!event.isComposing) updateWeb(); };
            web.oncompositionend = updateWeb;
            for (const id of ['red', 'green', 'blue']) $(id).oninput = () => {
                const values = readNumbers(['red', 'green', 'blue']);
                if (values) { [r, g, b] = values; sync('rgb'); preview(); }
            };
            for (const id of ['hue', 'saturation', 'brightness']) $(id).oninput = () => {
                const values = readNumbers(['hue', 'saturation', 'brightness']);
                if (values) { [r, g, b] = hsbToRgb(values[0], values[1] / 100, values[2] / 100).map(v => Math.fround(v) * 255); sync('hsb'); preview(); }
            };
            opacityInput.oninput = () => preview(true);
            dialog.returnValue = 'cancel';
            dialog.onclose = () => {
                const selected = currentColor();
                if (selected && (dialog.returnValue === 'save' || dialog.returnValue === 'use')) {
                    if (dialog.returnValue === 'save') customColors.push(selected);
                    setValue(selected);
                    dismissColorPalette(true);
                } else {
                    setValue(original);
                    custom.focus();
                }
            };
            dialog.showModal();
        };
        popup.append(custom); document.body.append(popup);
        popup.addEventListener('keydown', e => {
            if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
                if (!e.shiftKey && e.target === custom) {
                    e.preventDefault();
                    cells[0].focus();
                } else if (e.shiftKey && e.target === cells[0]) {
                    e.preventDefault();
                    custom.focus();
                }
                return;
            }
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            const i = cells.indexOf(e.target);
            const column = i % paletteColumns;
            let next;
            switch (e.key) {
                case 'ArrowLeft': if (i >= 0 && column > 0) next = cells[i - 1]; break;
                case 'ArrowRight': if (i >= 0 && column + 1 < paletteColumns) next = cells[i + 1]; break;
                case 'ArrowUp':
                    if (i >= paletteColumns) next = cells[i - paletteColumns];
                    else if (e.target === custom) next = cells[cells.length - paletteColumns] || cells[0];
                    break;
                case 'ArrowDown': if (i >= 0) next = cells[i + paletteColumns] || custom; break;
                case 'Home': case 'End': break;
                case 'Enter': case ' ': if (e.target !== popup) return; break;
                default: return;
            }
            e.preventDefault();
            next?.focus();
        });
        const rect = button.getBoundingClientRect();
        popup.style.left = `${Math.min(rect.left, innerWidth - popup.offsetWidth)}px`;
        popup.style.top = `${Math.min(rect.bottom, innerHeight - popup.offsetHeight)}px`;
        button.setAttribute('aria-expanded', 'true');
        (cells.find(cell => cell.title === input.value) || popup).focus();
    });
    wrap.append(input, button); field(parent, label, wrap);
    parent.querySelector('label:last-of-type')?.setAttribute('for', button.id);
    return input;
}

export class Controller extends AppProp {
    observe(...controls) {
        controls.forEach(control => control.addEventListener(control.commit ? 'valuechange' : control.type === 'range' || control.type === 'text' || control.tagName === 'TEXTAREA' ? 'input' : 'change', () => this.invalidated(this)));
    }
}
