export function bindMenuNavigation(shell, bar, {
  blocked = () => document.querySelector('dialog[open]'),
  highlightDisabled = false,
} = {}) {
  const entries = [...bar.children];
  const dropdowns = entries.filter(entry => entry.tagName === 'DETAILS');
  const rowSelector = highlightDisabled ? 'button' : 'button:not(:disabled)';
  const rows = menu => [...menu.querySelectorAll(rowSelector)];
  let selected = null;
  let current = null;
  let press = null;
  let handledClick = false;
  let altPending = false;
  const openMenu = () => dropdowns.find(menu => menu.open);

  function show(entry = null, open = false, row = null) {
    selected?.removeAttribute('data-menu-current');
    current?.removeAttribute('data-menu-current');
    selected = entry;
    current = row;
    selected?.setAttribute('data-menu-current', '');
    current?.setAttribute('data-menu-current', '');
    for (const menu of dropdowns) menu.open = menu === entry && open;
  }

  function close() {
    press = null;
    show();
  }

  function heading(target) {
    return entries.find(entry =>
      entry.tagName === 'DETAILS' ? entry.firstElementChild === target : entry === target);
  }

  function command(target) {
    const menu = openMenu();
    return menu?.contains(target) ? target.closest(rowSelector) : null;
  }

  function open(entry, last = false) {
    show(entry, true, rows(entry).at(last ? -1 : 0));
  }

  function activateHeading(entry) {
    if (entry.tagName === 'DETAILS') open(entry);
    else entry.click();
  }

  function activeWindow(event) {
    return !shell.hidden && (shell.contains(event.target) ||
      (dropdowns.length > 0 && event.target === document.body));
  }

  for (const menu of dropdowns) {
    menu.firstElementChild.addEventListener('click', event => {
      event.preventDefault();
      if (menu.open) close();
      else open(menu);
    });
  }

  document.addEventListener('pointerdown', event => {
    altPending = false;
    if (event.pointerType === 'mouse') handledClick = false;
    if (!bar.contains(event.target)) {
      close();
      return;
    }
    if (event.pointerType !== 'mouse' || event.button !== 0 ||
        blocked()) return;

    const entry = heading(event.target);
    if (!entry && !command(event.target)) return;
    if (!shell.contains(document.activeElement)) shell.focus({preventScroll: true});
    handledClick = true;
    press = {id: event.pointerId, opened: entry?.tagName === 'DETAILS' && !entry.open ? entry : null};
    if (press.opened) show(press.opened, true);
    else if (entry?.tagName === 'BUTTON') show(entry);
    event.preventDefault();
  }, true);

  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const menu = openMenu();
    const entry = heading(event.target);
    if (menu) {
      if (entry && menu !== entry) show(entry, true);
      else {
        const row = command(event.target);
        if (row !== current) show(menu, true, row);
      }
    } else if (press && entry && entry !== selected) show(entry);
  });

  document.addEventListener('pointerup', event => {
    if (event.button !== 0 || press?.id !== event.pointerId) return;
    const {opened} = press;
    press = null;
    const entry = heading(event.target);
    const item = command(event.target);
    if (item) item.click();
    else if (entry?.tagName === 'BUTTON') entry.click();
    else if (entry && entry === opened) return;
    else if (entry || !openMenu()?.contains(event.target)) close();
  }, true);

  document.addEventListener('pointercancel', event => {
    if (press?.id === event.pointerId) close();
  });

  bar.addEventListener('click', event => {
    if (event.pointerType === 'mouse' && handledClick) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  document.addEventListener('keydown', event => {
    if (!activeWindow(event) || blocked() ||
        event.isComposing || event.ctrlKey || event.metaKey) return;
    const {key} = event;
    if (key === 'Alt' && !event.shiftKey) {
      if (!event.repeat) altPending = true;
      return;
    }
    altPending = false;
    if (event.altKey) {
      const match = entries.find(entry => entry.dataset.mnemonic === key.toLowerCase());
      if (!match || event.shiftKey) return;
      activateHeading(match);
    } else if (key === 'F10' && !event.shiftKey) {
      if (!event.repeat) show(selected ? null : entries[0]);
    } else {
      const entry = selected ?? heading(event.target);
      if (!entry) return;
      const menu = openMenu();
      switch (key) {
        case 'Escape':
          if (menu) show(menu);
          else close();
          break;
        case 'ArrowLeft': case 'ArrowRight': {
          const index = entries.indexOf(entry) + (key === 'ArrowLeft' ? -1 : 1);
          const next = entries[index];
          if (next && menu) open(next);
          else show(next);
          break;
        }
        case 'ArrowDown': case 'ArrowUp':
          if (entry.tagName !== 'DETAILS') return;
          if (!menu) open(entry, key === 'ArrowUp');
          else {
            const items = rows(menu), index = items.indexOf(current);
            const next = key === 'ArrowDown' ? (index + 1) % items.length :
              (index <= 0 ? items.length - 1 : index - 1);
            show(menu, true, items[next]);
          }
          break;
        case 'Enter': case ' ':
          if (current) current.click();
          else if (entry.tagName === 'BUTTON') entry.click();
          else if (!menu) open(entry);
          break;
        case 'Home': case 'End': case 'Tab':
          if (!menu) return;
          break;
        default: {
          if (key.length !== 1) return;
          const targets = menu ? rows(menu) : entries;
          const match = targets.find(target => target.dataset.mnemonic === key.toLowerCase());
          if (!match) return;
          if (menu) {
            close();
            match.click();
          } else activateHeading(match);
          break;
        }
      }
    }
    event.preventDefault();
    event.stopPropagation();
  }, true);

  document.addEventListener('keyup', event => {
    if (event.key !== 'Alt') return;
    if (altPending && activeWindow(event) && !blocked()) {
      show(selected ? null : entries[0]);
      event.preventDefault();
    }
    altPending = false;
  });

  window.addEventListener('blur', () => { altPending = false; close(); });

  return close;
}
