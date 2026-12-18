import {Decimal,numberFormat} from '../../../../_runtime/winforms-decimal.mjs';
import {bindSpinnerButton} from '../../../../_runtime/winforms-updown.mjs';

const format = numberFormat(navigator.language);
const editors = new WeakMap();

export function wireNumeric(input) {
    const min = Decimal.fromInt(Number(input.getAttribute('min')));
    const max = Decimal.fromInt(Number(input.getAttribute('max')));
    let value = Decimal.fromInt(Number(input.value)), dirty = false, wheel = 0;
    const box = document.createElement('span');
    box.className = 'dronSpin';
    box.style.cssText = input.style.cssText;
    input.removeAttribute('style');
    if (input.classList.contains('positioned')) {
        input.classList.remove('positioned');
        box.classList.add('positioned');
    }
    if (input.dataset.right !== undefined) {
        box.dataset.right = input.dataset.right;
        delete input.dataset.right;
    }
    input.before(box);
    box.append(input);
    input.type = 'text';
    input.inputMode = 'decimal';
    input.setAttribute('role','spinbutton');
    input.setAttribute('aria-valuemin',min.toString());
    input.setAttribute('aria-valuemax',max.toString());

    function show() {
        const text = value.toFixed(0, format);
        if (input.value !== text) {
            input.value = text;
            input.setSelectionRange(0, 0);
        }
        input.setAttribute('aria-valuenow',value.toDouble());
    }
    function update(next) {
        if (Decimal.cmp(value, next) === 0) return;
        value = next;
        show();
        input.dispatchEvent(new Event('valuechanged'));
    }
    function clamp(next) {
        if (Decimal.cmp(next, min) < 0) return min;
        if (Decimal.cmp(next, max) > 0) return max;
        return next;
    }
    function parseDraft() {
        if (!dirty) return;
        dirty = false;
        const parsed = Decimal.parse(input.value, format);
        if (parsed !== null) update(clamp(parsed));
    }
    function commit() {
        if (!dirty) return;
        parseDraft();
        if (input.value !== '' && input.value !== format.minus) show();
    }
    function step(direction) {
        // The spinner parses a pending draft before stepping. At a limit,
        // an unchanged Value leaves that text in the editor.
        parseDraft();
        update(clamp(value.add(Decimal.fromInt(direction))));
    }
    input.addEventListener('beforeinput', event => {
        const key = event.data;
        if (event.inputType === 'insertText' && key?.length === 1 && !event.isComposing &&
            !/\p{Nd}/u.test(key) && ![format.decimal, format.group, format.minus].includes(key)) {
            event.preventDefault();
        }
    });
    input.addEventListener('input', () => { dirty = true; });
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter') commit();
        else if (!event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey &&
            (event.key === 'ArrowUp' || event.key === 'ArrowDown')) step(event.key === 'ArrowUp' ? 1 : -1);
        else return;
        event.preventDefault();
    });
    for (const [direction, name] of [[1,'Zvýšit'],[-1,'Snížit']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.tabIndex = -1;
        button.dataset.step = direction;
        button.setAttribute('aria-label',name);
        box.append(button);
        bindSpinnerButton(button, input, step);
    }
    box.addEventListener('wheel', event => {
        // WinForms handles a Control-wheel gesture as a numeric edit.
        if (input.disabled || event.shiftKey || event.altKey || event.metaKey || event.buttons) return;
        const unit = event.deltaMode === 1 ? 1 : event.deltaMode === 2 ? 3 : 1/40;
        const delta = -event.deltaY * unit;
        if (!delta || !Number.isFinite(delta)) return;
        event.preventDefault();
        wheel += delta;
        const steps = Math.trunc(wheel);
        wheel -= steps;
        if (steps) step(steps);
    }, {passive:false});
    editors.set(input, {
        integer() { commit(); return value.trunc(); },
        set(number) {
            const next = Decimal.fromInt(number);
            if (Decimal.cmp(next, min) < 0 || Decimal.cmp(next, max) > 0) {
                throw new Error("Value of '" + number + "' is not valid for 'Value'. 'Value' should be between 'Minimum' and 'Maximum'.\nParameter name: Value");
            }
            if (Decimal.cmp(value, next) !== 0) dirty = false;
            update(next);
        },
    });
    show();
}

export const setValue = (input, value) => editors.get(input).set(value);
export const numericValue = input => editors.get(input).integer();
