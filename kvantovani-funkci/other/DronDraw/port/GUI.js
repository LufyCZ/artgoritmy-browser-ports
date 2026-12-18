import {ColorDialog} from './ColorDialog.js';
import {wireNumeric} from './NumericEditor.js';
export {setValue,wireNumeric,numericValue} from './NumericEditor.js';
export function buildGUI(definition) {
    const gui = {element: document.createElement('div'), Height: definition.Size[1]};
    gui.element.className = 'designer';
    gui.element.style.height = gui.Height + 'px';
    for (const [name, d] of Object.entries(definition.controls)) {
        let el;
        if (d.type === 'Label') {
            el = document.createElement(d.BackColor ? 'input' : 'label');
            if (d.BackColor) {
                el.type = 'color';
                el.value = d.BackColor;
                el.setAttribute('aria-label', 'Barva:');
                el.addEventListener('click', async e => {
                    e.preventDefault();
                    const color = await ColorDialog();
                    if (color !== null && color !== el.value) {
                        el.value = color;
                        el.dispatchEvent(new Event('backcolorchanged'));
                    }
                });
                el.addEventListener('change', () => el.dispatchEvent(new Event('backcolorchanged')));
            } else el.textContent = d.Text;
        } else if (d.type === 'NumericUpDown') {
            el = document.createElement('input');
            el.type = 'text'; el.min = d.Minimum; el.max = d.Maximum;
            el.value = d.Value;
        } else if (d.type === 'TextBox') {
            el = document.createElement('input'); el.type = 'text'; el.value = d.Text || '';
            el.readOnly = !!d.ReadOnly;
        } else if (d.type === 'ComboBox') {
            el = document.createElement('select');
            for (const text of d.Items || []) el.add(new Option(text, text));
        } else if (d.type === 'Button') {
            el = document.createElement('button'); el.type = 'button'; el.textContent = d.Text;
        } else {
            el = document.createElement('div'); el.className = 'winGroup';
            el.setAttribute('role', 'group'); el.setAttribute('aria-label', d.Text);
            const title = document.createElement('span'); title.className = 'winGroupTitle';
            title.textContent = d.Text; title.setAttribute('aria-hidden', 'true'); el.append(title);
        }
        el.id = name; el.dataset.control = name;
        el.classList.add('positioned');
        if (d.Location) { el.style.left = d.Location[0] + 'px'; el.style.top = d.Location[1] + 'px'; }
        if (d.Size) {
            el.style.width = d.Size[0] + 'px'; el.style.height = d.Size[1] + 'px';
            el.dataset.right = String(definition.Size[0] - d.Location[0] - d.Size[0]);
        }
        gui[name] = el;
    }
    for (const [name, d] of Object.entries(definition.controls)) {
        (d.Parent ? gui[d.Parent] : gui.element).append(gui[name]);
        if (d.type === 'NumericUpDown') wireNumeric(gui[name]);
        if (d.type === 'NumericUpDown' || d.type === 'TextBox' || d.type === 'ComboBox') {
            const labelEntry = Object.entries(definition.controls).find(([, l]) => l.type === 'Label' && !l.BackColor && l.Parent === d.Parent && Math.abs(l.Location[1] - d.Location[1]) <= 3);
            if (labelEntry) {
                gui[labelEntry[0]].htmlFor = name;
                gui[name].setAttribute('aria-label', labelEntry[1].Text);
            }
        }
    }
    return gui;
}
export function attachGUI(gui, parent) {
    parent.replaceChildren(gui.element);
    parent.style.height = gui.Height + 'px';
    for (const el of gui.element.querySelectorAll('input, select, .dronSpin')) {
        if (el.dataset.right !== undefined && !el.closest('.winGroup')) {
            el.style.width = `calc(100% - ${Number.parseFloat(el.style.left) + Number(el.dataset.right)}px)`;
        }
    }
}
export function onValues(gui, names, callback) {
    for (const name of names) gui[name].addEventListener(gui[name].type === 'color' ? 'backcolorchanged' : 'valuechanged', callback);
}
