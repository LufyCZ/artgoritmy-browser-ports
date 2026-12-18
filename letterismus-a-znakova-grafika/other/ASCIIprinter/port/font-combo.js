const families = [
    "Arial", "Arial Black", "Calibri", "Cambria", "Comic Sans MS", "Consolas", "Courier", "Courier New",
    "DejaVu Sans", "DejaVu Sans Mono", "DejaVu Serif", "Georgia", "Impact", "Liberation Mono", "Liberation Sans",
    "Liberation Serif", "Lucida Console", "MS Shell Dlg 2", "Palatino Linotype", "Segoe UI", "Tahoma",
    "Times New Roman", "Trebuchet MS", "Verdana",
];

export function bindFontComboBox(input, trigger, list, activate) {
    const field = input.parentElement;
    let selected = input.value, current = -1;
    const options = families.map((family, index) => {
        const node = document.createElement('div');
        node.id = 'fontChoice' + index;
        node.textContent = family;
        node.style.fontFamily = '"' + family + '"';
        node.setAttribute('role', 'option');
        node.setAttribute('aria-selected', 'false');
        node.addEventListener('pointerdown', event => event.preventDefault());
        node.addEventListener('click', () => commit(family));
        list.append(node);
        return node;
    });

    function highlight(index) {
        options[current]?.setAttribute('aria-selected', 'false');
        current = index;
        options[current]?.setAttribute('aria-selected', 'true');
        if (list.hidden || !options[current]) {
            input.removeAttribute('aria-activedescendant');
        } else {
            input.setAttribute('aria-activedescendant', options[current].id);
            options[current].scrollIntoView({block: 'nearest', container: 'nearest'});
        }
    }
    function close() {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
    }
    function open() {
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        highlight(families.indexOf(selected));
    }
    function commit(family) {
        if (family) {
            selected = input.value = family;
            // Qt emits activated even when the current family is chosen again.
            activate(family);
        }
        close();
    }
    function typedName() {
        const value = input.value.trim(), low = value.toLowerCase();
        return families.find(family => family.toLowerCase() === low) || value;
    }

    trigger.addEventListener('pointerdown', event => event.preventDefault());
    trigger.addEventListener('click', () => {
        input.focus();
        if (list.hidden) open();
        else close();
    });
    input.addEventListener('keydown', event => {
        const key = event.key, expanded = !list.hidden;
        if ((key === 'ArrowDown' && event.altKey) || key === 'F4') {
            event.preventDefault();
            if (expanded) close(); else open();
        } else if (key === 'Escape' && expanded) {
            event.preventDefault();
            close();
        } else if (key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            commit(expanded ? families[current] : typedName());
        } else if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault();
            const base = expanded ? current : families.indexOf(selected);
            const next = Math.max(0, Math.min(families.length - 1, base + (key === 'ArrowDown' ? 1 : -1)));
            if (expanded) highlight(next);
            else if (next !== base) commit(families[next]);
        } else if (key === 'Tab') {
            close();
        }
    });
    input.addEventListener('blur', close);
    document.addEventListener('pointerdown', event => { if (!field.contains(event.target)) close(); });
}
