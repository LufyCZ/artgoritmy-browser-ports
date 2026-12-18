// QMenu keeps one active row per open menu, including the parent of a flyout.
export function bindMenuBar(bar) {
  const roots = [...bar.children];
  const popup = menu => menu.lastElementChild;
  const rows = menu => [...popup(menu).children]
    .filter(node => node.matches('button:not(:disabled), .submenu'));
  const rootMenu = () => roots.find(menu => menu.open);
  const submenu = menu => rows(menu).find(row => row.matches('.submenu[open]'));
  const rowFocus = row => row.matches('.submenu') ? row.firstElementChild : row;
  let previousFocus;
  let pressed, ignoreMouseClick = false;
  let pendingSubmenu, submenuTimer;

  function active(menu) {
    return rows(menu).find(row => row.classList.contains('menu-active'));
  }

  function collapse(menu) {
    for (const row of rows(menu)) {
      row.classList.remove('menu-active');
      if (row.matches('.submenu')) collapse(row);
    }
    menu.open = false;
  }

  function close(restoreFocus = true) {
    pressed = undefined;
    cancelSubmenu();
    for (const menu of roots) collapse(menu);
    if (restoreFocus && previousFocus?.isConnected) previousFocus.focus();
    previousFocus = undefined;
  }

  function select(menu, row, focus = true) {
    for (const item of rows(menu)) {
      item.classList.toggle('menu-active', item === row);
      if (item !== row && item.matches('.submenu[open]')) collapse(item);
    }
    if (focus && row) rowFocus(row).focus();
  }

  function open(menu, keyboard) {
    cancelSubmenu();
    if (!rootMenu()) {
      if (!bar.contains(document.activeElement)) previousFocus = document.activeElement;
      else previousFocus ??= menu.firstElementChild;
    }
    for (const root of roots) collapse(root);
    menu.open = true;
    if (keyboard) select(menu, rows(menu)[0]);
    else menu.firstElementChild.focus({preventScroll: true});
  }

  function openSubmenu(parent, child, keyboard) {
    cancelSubmenu();
    select(parent, child, false);
    child.open = true;
    if (keyboard) select(child, rows(child)[0]);
  }

  function wire(menu) {
    for (const row of rows(menu)) {
      if (row.matches('.submenu')) {
        row.firstElementChild.addEventListener('click', event => {
          event.preventDefault();
          openSubmenu(menu, row, true);
        });
        wire(row);
      } else {
        row.addEventListener('focus', () => select(menu, row, false));
      }
    }
  }

  for (const menu of roots) {
    menu.firstElementChild.addEventListener('click', event => {
      event.preventDefault();
      if (menu.open) close();
      else open(menu, event.detail === 0);
    });
    wire(menu);
  }

  function cancelSubmenu() {
    clearTimeout(submenuTimer);
    pendingSubmenu = undefined;
  }

  function headingAt(target) {
    return roots.find(menu => menu.firstElementChild === target);
  }

  function itemAt(target) {
    if (!bar.contains(target)) return null;
    const item = target.closest('button:not(:disabled), .submenu > summary');
    return item?.matches('summary') ? item.parentElement : item;
  }

  function trackMouse(target) {
    const root = rootMenu();
    if (!root) return;
    const heading = headingAt(target);
    if (heading && heading !== root) {
      open(heading, false);
      return;
    }
    const child = submenu(root);
    const item = itemAt(target);
    if (item?.matches('.submenu')) {
      select(root, item, false);
      if (!item.open && pendingSubmenu !== item) {
        cancelSubmenu();
        pendingSubmenu = item;
        submenuTimer = setTimeout(() => openSubmenu(root, item, false), 225);
      }
      return;
    }
    cancelSubmenu();
    if (child?.contains(target)) select(child, item, false);
    else if (item || !child) select(root, item, false);
    else select(child, null, false);
  }

  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') trackMouse(event.target);
  });
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') ignoreMouseClick = false;
    if (!bar.contains(event.target)) {
      close(false);
      return;
    }
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const heading = headingAt(event.target);
    if (!heading && !rootMenu()) return;
    event.preventDefault();
    ignoreMouseClick = true;
    if (heading === rootMenu()) {
      close();
      return;
    }
    pressed = heading ? 'heading' : 'popup';
    if (heading) open(heading, false);
    else {
      const item = itemAt(event.target);
      if (item?.matches('.submenu')) openSubmenu(rootMenu(), item, false);
      else trackMouse(event.target);
    }
  }, true);
  document.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !pressed) return;
    const origin = pressed;
    pressed = undefined;
    const item = itemAt(event.target);
    if (item?.matches('button')) item.click();
    else if (origin === 'popup' && !bar.contains(event.target)) close();
  }, true);
  bar.addEventListener('click', event => {
    if (event.pointerType !== 'mouse' || !ignoreMouseClick) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  document.addEventListener('pointercancel', () => { pressed = undefined; });
  window.addEventListener('blur', () => close(false));

  function handleKey(event) {
    const {key, altKey, ctrlKey, metaKey} = event;
    if (ctrlKey || metaKey) return false;
    cancelSubmenu();
    const letter = key.toLowerCase();
    if (altKey) {
      const match = roots.find(menu => menu.dataset.mnemonic === letter);
      if (!match) return false;
      open(match, true);
      return true;
    }
    const root = rootMenu();
    if (!root) {
      const title = roots.find(menu => menu.firstElementChild === event.target);
      if (!title || !['ArrowDown', 'ArrowUp'].includes(key)) return false;
      open(title, true);
      if (key === 'ArrowUp') select(title, rows(title).at(-1));
      return true;
    }
    const child = submenu(root);
    const menu = child || root;
    const items = rows(menu);
    const row = active(menu);
    const index = items.indexOf(row);

    function activate(item) {
      if (item.matches('.submenu')) openSubmenu(menu, item, true);
      else item.click();
    }

    switch (key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        const step = key === 'ArrowDown' ? 1 : -1;
        select(menu, items[index < 0 ? (step > 0 ? 0 : items.length - 1) :
          (index + step + items.length) % items.length]);
        return true;
      }
      case 'ArrowRight':
        if (row?.matches('.submenu')) {
          openSubmenu(menu, row, true);
          return true;
        }
        // Fall through when the active row has no child.
      case 'ArrowLeft': {
        if (child) {
          if (key === 'ArrowLeft') {
            collapse(child);
            select(root, child);
          }
          return true;
        }
        const step = key === 'ArrowRight' ? 1 : -1;
        open(roots[(roots.indexOf(root) + step + roots.length) % roots.length], true);
        return true;
      }
      case 'Escape':
        if (child) {
          collapse(child);
          select(root, child);
        } else close();
        return true;
      case ' ':
      case 'Enter':
        if (row) activate(row);
        return true;
      default: {
        const match = items.find(item => item.dataset.mnemonic === letter);
        if (!match) return false;
        activate(match);
        return true;
      }
    }
  }

  return {close, handleKey};
}
