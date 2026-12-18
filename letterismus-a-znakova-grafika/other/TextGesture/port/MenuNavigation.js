export function bindMenus(owner, heading, file, context) {
  let popup = null;
  let current = null;
  let press = null;
  let ignoreMouseClick = false;
  let altPending = false;
  const items = menu => [...menu.querySelectorAll('[role=menuitem]')];
  const headingSelected = () => heading.hasAttribute('data-menu-current');

  function select(item) {
    if (current === item) return;
    current?.removeAttribute('data-menu-current');
    current = item;
    current?.setAttribute('data-menu-current', '');
  }

  function show(next, keepHeading = next === file) {
    select(null);
    popup = next;
    heading.classList.toggle('open', next === file);
    heading.setAttribute('aria-expanded', String(next === file));
    heading.toggleAttribute('data-menu-current', keepHeading);
    context.style.display = next === context ? 'block' : 'none';
  }

  function close() {
    press = null;
    show(null);
  }

  function itemAt(target) {
    return popup?.contains(target) ? target.closest('[role=menuitem]') : null;
  }

  function showContext(x, y) {
    close();
    show(context);
    context.style.left = Math.max(0, Math.min(x, innerWidth - context.offsetWidth)) + 'px';
    context.style.top = Math.max(0, Math.min(y, innerHeight - context.offsetHeight)) + 'px';
  }

  document.addEventListener('pointerdown', event => {
    altPending = false;
    if (event.pointerType === 'mouse') ignoreMouseClick = false;
    const onHeading = event.target === heading;
    if (!onHeading && !popup?.contains(event.target)) {
      close();
      return;
    }
    if (event.pointerType !== 'mouse' || event.button !== 0 ||
        document.querySelector('dialog[open]')) return;
    ignoreMouseClick = true;
    press = {id: event.pointerId, opened: onHeading && popup !== file};
    if (press.opened) show(file);
    else if (!onHeading) select(itemAt(event.target));
    event.preventDefault();
  }, true);

  document.addEventListener('pointermove', event => {
    if (popup && event.pointerType === 'mouse') select(itemAt(event.target));
  });

  document.addEventListener('pointerup', event => {
    if (event.button !== 0 || press?.id !== event.pointerId) return;
    const {opened} = press;
    press = null;
    const item = itemAt(event.target);
    if (item) item.click();
    else if (event.target === heading && popup === file) {
      if (!opened) show(null, true);
    } else if (!popup?.contains(event.target)) close();
  }, true);

  document.addEventListener('pointercancel', event => {
    if (press?.id === event.pointerId) close();
  });

  document.addEventListener('click', event => {
    if (event.pointerType === 'mouse' && ignoreMouseClick &&
        (heading.contains(event.target) || context.contains(event.target))) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  heading.addEventListener('click', event => {
    if (event.target === heading) show(popup === file ? null : file, true);
  });

  function mainActive(event) {
    return event.target === document.body || owner.contains(event.target);
  }

  function openFile(last = false) {
    show(file);
    select(items(file).at(last ? -1 : 0));
  }

  document.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.isComposing ||
        event.ctrlKey || event.metaKey) return;
    if (event.key === 'Alt' && !event.shiftKey && mainActive(event)) {
      if (!event.repeat) altPending = true;
      return;
    }
    altPending = false;
    if (!popup && !headingSelected() && !mainActive(event)) return;
    const {key} = event;
    if (event.altKey) {
      if (key.toLowerCase() !== 'f' || event.shiftKey) return;
      openFile();
    } else if (key === 'F10' && !event.shiftKey) {
      if (!event.repeat) show(null, !headingSelected() && popup !== context);
    } else if (!popup) {
      if (key === 'Escape' && headingSelected()) close();
      else if ((headingSelected() || event.target === heading) &&
        ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) openFile(key === 'ArrowUp');
      else return;
    } else {
      const rows = items(popup);
      const index = rows.indexOf(current);
      switch (key) {
        case 'Escape': show(null, popup === file); break;
        case 'ArrowDown':
          select(rows[(index + 1) % rows.length]);
          break;
        case 'ArrowUp':
          select(rows[index <= 0 ? rows.length - 1 : index - 1]);
          break;
        case 'Enter': case ' ': current?.click(); break;
        case 'ArrowLeft': case 'ArrowRight':
          // Win32 hands a horizontal arrow in File to the system window menu.
          if (popup === file) close();
          break;
        case 'Home': case 'End': case 'Tab': break;
        default: return;
      }
    }
    event.preventDefault();
    event.stopPropagation();
  }, true);

  document.addEventListener('keyup', event => {
    if (event.key !== 'Alt') return;
    if (altPending && !document.querySelector('dialog[open]')) {
      show(null, !headingSelected() && popup !== context);
      event.preventDefault();
    }
    altPending = false;
  });

  window.addEventListener('blur', () => { altPending = false; close(); });

  return {close, showContext};
}
