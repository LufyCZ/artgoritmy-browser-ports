// WinForms DropDown keeps editable text and a selected list index separately.
// SuggestAppend offers completions without selecting until validation.
export function bindWinFormsCombo(input, arrow, list, items, {
  initial = 0, autocomplete = false, onSelect = () => {}, optionClass = 'combo-option',
  notifyUnselectedOnBlur = false, listHomeEnd = true, editablePopup = false,
} = {}) {
  let index = -1, lastNotified = -1, popupIndex = -1, expanded = false, suggestions;
  const options = items.map((text, i) => {
    const option = document.createElement('div');
    option.id = list.id + '-option-' + i;
    option.className = optionClass;
    option.setAttribute('role', 'option');
    option.textContent = text;
    option.addEventListener('pointerdown', event => event.preventDefault());
    option.addEventListener('click', () => { select(i); close(); input.focus(); });
    list.append(option);
    return option;
  });
  function refresh() {
    const current = options[index];
    for (const [i, option] of options.entries()) {
      option.hidden = Boolean(suggestions && !suggestions.includes(i));
      option.setAttribute('aria-selected', String(option === current));
    }
    if (expanded && current && !current.hidden) {
      input.setAttribute('aria-activedescendant', current.id);
      if (current.offsetTop < list.scrollTop) list.scrollTop = current.offsetTop;
      else if (current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = current.offsetTop + current.offsetHeight - list.clientHeight;
    } else input.removeAttribute('aria-activedescendant');
  }
  function select(next) {
    const changed = index !== next;
    index = next;
    if (expanded) popupIndex = next;
    input.value = items[index] ?? '';
    refresh();
    if (changed) notify();
  }
  function notify() {
    lastNotified = index;
    onSelect(index);
  }
  function open(matches) {
    if (!expanded) popupIndex = index;
    suggestions = matches;
    expanded = true;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    refresh();
  }
  function close() {
    if (!expanded) return;
    suggestions = undefined;
    expanded = false;
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    refresh();
  }
  function validate() {
    if (autocomplete && index < 0) {
      const exact = items.indexOf(input.value);
      if (exact >= 0) select(exact);
    }
    close();
  }
  arrow.addEventListener('pointerdown', event => event.preventDefault());
  arrow.addEventListener('click', () => {
    input.focus({ preventScroll: true });
    if (expanded && !suggestions) close();
    else open();
  });
  input.addEventListener('input', event => {
    if (!editablePopup) close();
    index = -1;
    const prefix = input.value;
    if (autocomplete && prefix && !event.inputType?.startsWith('delete')) {
      const matches = items.flatMap((item, i) => item.startsWith(prefix) ? [i] : []);
      if (matches.length && items[matches[0]] !== prefix && input.selectionEnd === prefix.length) {
        input.value = items[matches[0]];
        input.setSelectionRange(prefix.length, input.value.length);
        open(matches);
        return;
      }
    }
    refresh();
  });
  input.addEventListener('blur', () => {
    validate();
    // Editing clears the selection immediately. For controls that repaint
    // on selection notifications, WinForms reports the first unselected
    // edit on focus loss, but not subsequent edits while already unselected.
    if (notifyUnselectedOnBlur && index < 0 && lastNotified >= 0) {
      notify();
    }
  });
  input.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey) return;
    const key = event.key, visible = suggestions ?? items.map((_, i) => i);
    if (key === 'F4' || (event.altKey && (key === 'ArrowDown' || key === 'ArrowUp'))) {
      if (expanded) close();
      else open();
    // As in WinForms, arrow-key selections take effect immediately.
    } else if (expanded && key === 'Escape') {
      // The WinForms edit keeps the draft even when Escape restores the
      // selection that was last reported while the popup was open.
      if (editablePopup && index < 0) index = popupIndex;
      close();
    } else if (expanded && editablePopup && key === 'Enter' && index < 0) {
      input.value = '';
      close();
      if (lastNotified >= 0) notify();
    } else if (key === 'Enter' && (expanded || autocomplete)) validate();
    else if (listHomeEnd && expanded && (key === 'Home' || key === 'End'))
      select(visible[key === 'Home' ? 0 : visible.length - 1]);
    else if (key === 'ArrowDown' || key === 'ArrowUp') {
      const next = visible.indexOf(index) + (key === 'ArrowDown' ? 1 : -1);
      select(visible[Math.max(0, Math.min(visible.length - 1, next))]);
    } else return;
    event.preventDefault();
  });
  select(initial);
  return { get index(){return index;}, select, validate };
}
