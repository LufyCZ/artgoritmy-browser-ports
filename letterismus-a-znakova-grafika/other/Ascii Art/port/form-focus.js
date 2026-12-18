// The panel markup is in WinForms TabIndex order. Dialogs and the browser
// menu use their own focus handling.
export function bindFormFocus(root) {
  const controls = [...root.querySelectorAll('.Panel :is(button,input)')];
  const menus = root.querySelector('nav');
  const usable = control => !control.disabled && !control.closest('[hidden]') &&
    getComputedStyle(control).visibility === 'visible';
  const focus = control => control.focus({ preventScroll: true });
  const entered = new WeakSet();
  let anchor, lastControl;

  function advance(from, direction, tabbing = false) {
    const start = controls.indexOf(from);
    for (let step = 1; step <= controls.length; step++) {
      const next = controls[(start + direction * step + controls.length) % controls.length];
      if (usable(next)) {
        const select = tabbing && next.classList.contains('TextBox') && !entered.has(next);
        focus(next);
        if (select) next.select();
        return true;
      }
    }
    return false;
  }
  function returnToForm() {
    for (const menu of menus.querySelectorAll('details[open]')) menu.open = false;
    if (anchor) focus(root);
    else if (lastControl && usable(lastControl)) focus(lastControl);
    else if (!advance(undefined, 1)) focus(root);
  }

  root.tabIndex = -1;
  root.addEventListener('focusin', ({ target }) => {
    if (controls.includes(target)) {
      entered.add(target);
      lastControl = target;
      anchor = undefined;
    }
  });
  root.addEventListener('keydown', event => {
    const active = document.activeElement;
    if (event.key === 'F10' && !event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (menus.contains(active)) returnToForm();
      else focus(menus.querySelector('summary'));
    } else if (event.key === 'Escape' && menus.contains(active)) {
      event.preventDefault();
      returnToForm();
    } else if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey &&
      (controls.includes(active) || (active === root && anchor))) {
      if (advance(active === root ? anchor : active, event.shiftKey ? -1 : 1, true)) event.preventDefault();
    }
  });
  advance(undefined, 1);
  return {
    returnToForm,
    setDisabled(control, disabled) {
      const focused = document.activeElement === control;
      control.disabled = disabled;
      if (focused && disabled && !advance(control, 1)) focus(root);
    },
    toggle(panel) {
      if (!panel.hidden && panel.contains(document.activeElement)) {
        // WinForms assigns the first selectable member of the hidden group as
        // its logical active control. The DOM can't focus a hidden element.
        anchor = controls.find(control => panel.contains(control) && usable(control));
        focus(root);
      }
      panel.hidden = !panel.hidden;
      if (!panel.hidden && anchor && panel.contains(anchor) && document.activeElement === root)
        focus(anchor);
    }
  };
}
