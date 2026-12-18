export function bindProgramMenu(menu) {
    const groups = [...menu.querySelectorAll('details')].map(details => ({
        details,
        heading: details.querySelector('summary'),
        items: [...details.querySelectorAll('button')],
    }));
    let active = -1, item = -1, previousFocus, altAlone = false;
    const enabled = () => !menu.inert && !menu.closest('[hidden]') && !document.querySelector('dialog[open]');

    function select(groupIndex, open, itemIndex = -1) {
        const previous = groups[active];
        previous?.heading.removeAttribute('data-menu-current');
        previous?.items[item]?.removeAttribute('data-menu-current');
        if (previous && (active !== groupIndex || !open)) previous.details.open = false;
        active = groupIndex;
        item = itemIndex;
        if (active < 0) return;
        const group = groups[active];
        group.details.open = open;
        group.heading.setAttribute('data-menu-current', '');
        const selected = group.items[item];
        selected?.setAttribute('data-menu-current', '');
        (selected || group.heading).focus({preventScroll: true});
    }

    function close(restoreFocus) {
        if (active < 0) return;
        select(-1, false);
        if (restoreFocus) previousFocus?.focus({preventScroll: true});
        previousFocus = undefined;
    }

    function toggleMenu() {
        if (active >= 0) close(true);
        else {
            previousFocus = document.activeElement;
            select(0, false);
        }
    }

    menu.addEventListener('pointerdown', () => {
        if (active < 0) previousFocus = document.activeElement;
    });
    menu.addEventListener('click', event => {
        if (event.target.closest('.menu button')) {
            close(true);
            return;
        }
        const group = groups.findIndex(entry => entry.heading === event.target.closest('summary'));
        if (group < 0) return;
        event.preventDefault();
        if (active === group && groups[group].details.open) close(true);
        else select(group, true);
    }, true);
    document.addEventListener('click', event => {
        if (!menu.contains(event.target)) close(menu.contains(document.activeElement));
    });
    menu.addEventListener('focusout', event => {
        if (event.relatedTarget && !menu.contains(event.relatedTarget)) close(false);
    });

    document.addEventListener('keydown', event => {
        if (!enabled()) { altAlone = false; return; }
        const {key} = event;
        if (key === 'Alt' && !event.repeat) altAlone = !event.ctrlKey && !event.shiftKey && !event.metaKey;
        if (key === 'Alt') return;
        altAlone = false;
        if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
        if (key === 'F10') {
            event.preventDefault();
            if (!event.repeat) toggleMenu();
            return;
        }
        if (active < 0) return;
        const group = groups[active];
        const open = group.details.open;
        const last = group.items.length - 1;
        switch (key) {
            case 'ArrowLeft':
            case 'ArrowRight': {
                const next = (active + groups.length + (key === 'ArrowLeft' ? -1 : 1)) % groups.length;
                select(next, open, open ? 0 : -1);
                break;
            }
            case 'ArrowUp': select(active, true, item <= 0 ? last : item - 1); break;
            case 'ArrowDown': select(active, true, item >= last ? 0 : item + 1); break;
            case 'Home': if (open) select(active, true, 0); break;
            case 'End': if (open) select(active, true, last); break;
            case 'Enter':
            case ' ':
                if (item >= 0) group.items[item].click();
                else select(active, true, 0);
                break;
            case 'Escape':
                if (open) select(active, false);
                else close(true);
                break;
            default: return;
        }
        event.preventDefault();
        event.stopPropagation();
    }, true);

    document.addEventListener('keyup', event => {
        if (event.key !== 'Alt') return;
        if (altAlone && enabled()) {
            event.preventDefault();
            toggleMenu();
        }
        altAlone = false;
    });
}
