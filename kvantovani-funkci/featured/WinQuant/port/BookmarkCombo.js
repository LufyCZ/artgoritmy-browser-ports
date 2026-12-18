export function bindBookmarkCombo(input) {
  const control = document.createElement('div');
  control.className = 'bookmark-combo';
  control.style.cssText = input.style.cssText;
  input.removeAttribute('style');
  input.replaceWith(control);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'bookmark-toggle';
  button.tabIndex = -1;
  button.setAttribute('aria-label', 'Show bookmark list');

  const list = document.createElement('div');
  list.id = 'BookmarkNames';
  list.className = 'bookmark-options';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Bookmarks');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-autocomplete', 'none');
  control.append(input, button, list);

  const visibleRows = 8;
  const rowHeight = () => list.firstElementChild?.offsetHeight ?? 0;
  let names = [];
  let index = -1;
  let hasOpened = false;
  let wheelDelta = 0;

  function showSelection() {
    for (const [i, option] of Array.from(list.children).entries()) {
      option.setAttribute('aria-selected', String(i === index));
    }
    if (list.hidden || index < 0) input.removeAttribute('aria-activedescendant');
    else input.setAttribute('aria-activedescendant', list.children[index].id);
  }
  function choose(i, selectText = true) {
    index = i;
    input.value = names[i] ?? '';
    input.setSelectionRange(0, selectText ? input.value.length : 0);
    if (!list.hidden && i >= 0) {
      const row = rowHeight();
      const top = Math.floor(list.scrollTop / row);
      if (i < top) list.scrollTop = i * row;
      if (i >= top + visibleRows) list.scrollTop = (i - visibleRows + 1) * row;
    }
    showSelection();
  }
  function prefixIndex() {
    const text = input.value.toUpperCase();
    return names.findIndex(name => name.toUpperCase().startsWith(text));
  }
  function setOpen(open) {
    const wasOpen = !list.hidden;
    list.hidden = !open;
    input.setAttribute('aria-expanded', String(open));
    if (open) {
      hasOpened = true;
      const match = index < 0 ? prefixIndex() : index;
      if (match >= 0) choose(match);
      list.scrollTop = Math.max(0, match) * rowHeight();
    } else if (wasOpen && input.value !== names[index]) {
      // Hover changes the popup's highlight without changing its edit text.
      index = names.indexOf(input.value);
    }
    showSelection();
  }
  function stepSelection(step) {
    const current = index < 0 ? prefixIndex() : index;
    choose(Math.max(0, Math.min(names.length - 1, current + step)));
  }
  setOpen(false);

  input.addEventListener('mousedown', event => {
    if (event.button !== 0 || !names.length || document.activeElement === input) return;
    event.preventDefault();
    input.focus({ preventScroll: true });
    input.select();
  });
  input.addEventListener('input', () => {
    index = -1;
    showSelection();
  });
  input.addEventListener('blur', () => setOpen(false));
  input.addEventListener('keydown', event => {
    if (!names.length || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key, altKey } = event;
    const open = !list.hidden;
    if ((!altKey && key === 'F4') || (altKey && (key === 'ArrowDown' || key === 'ArrowUp'))) {
      setOpen(!open);
    } else if (!altKey && (key === 'ArrowDown' || key === 'ArrowUp')) {
      stepSelection(key === 'ArrowDown' ? 1 : -1);
    } else if (!altKey && (key === 'PageDown' || key === 'PageUp')) {
      // The desktop list has no page size until it first drops down.
      if (hasOpened) {
        const step = Math.min(visibleRows, names.length) - 1;
        stepSelection(key === 'PageDown' ? step : -step);
      }
    } else if (!altKey && open && (key === 'Enter' || key === 'Escape')) {
      setOpen(false);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });

  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', () => {
    input.focus({ preventScroll: true });
    setOpen(list.hidden);
  });
  list.addEventListener('pointermove', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    const hovered = Array.prototype.indexOf.call(list.children, option);
    if (hovered === index) return;
    index = hovered;
    showSelection();
  });
  control.addEventListener('wheel', event => {
    const { deltaMode, deltaY } = event;
    if (!names.length || !deltaY) return;
    event.preventDefault();
    const units = deltaMode === 1 ? 40 : deltaMode === 2 ? 120 : 1;
    wheelDelta += deltaY * units;
    const notches = Math.trunc(wheelDelta / 120);
    wheelDelta -= notches * 120;
    if (!notches) return;
    if (list.hidden) stepSelection(notches);
    else list.scrollTop += notches * 3 * rowHeight();
  }, { passive: false });
  list.addEventListener('mousedown', event => {
    if (event.target.closest('[role="option"]')) event.preventDefault();
  });
  list.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    choose(Array.from(list.children).indexOf(option));
    setOpen(false);
  });

  return {
    update(items, selected) {
      setOpen(false);
      if (!names.length || !items.length) {
        hasOpened = false;
        wheelDelta = 0;
      }
      names = items;
      button.hidden = names.length === 0;
      input.value = '';
      list.replaceChildren(...names.map((name, i) => {
        const option = document.createElement('div');
        option.id = 'BookmarkOption' + i;
        option.setAttribute('role', 'option');
        option.textContent = name;
        return option;
      }));
      choose(selected >= 0 && selected < names.length ? selected : -1, false);
    },
  };
}
