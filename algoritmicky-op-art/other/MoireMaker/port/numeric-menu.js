export function bindNumericMenu(menu,editors) {
  const items = [...menu.querySelectorAll('button')];
  let input, active;

  function highlight(item) {
    active?.removeAttribute('data-current');
    active = item;
    active?.setAttribute('data-current','');
  }

  function close() {
    if (!input) return;
    input = null;
    menu.hidden = true;
    highlight(null);
  }

  function open(field,x,y) {
    field.focus();
    input = field;
    const length = field.value.length;
    const selected = field.selectionEnd-field.selectionStart;
    const enabled = [editors.get(field).canUndo(),selected,selected,
      navigator.clipboard?.readText,selected,length > selected];
    for (const [index,item] of items.entries()) item.disabled = !enabled[index];
    highlight(null);
    menu.hidden = false;
    const {width,height} = menu.getBoundingClientRect();
    menu.style.left = Math.max(0,Math.min(x,innerWidth-width))+'px';
    menu.style.top = Math.max(0,Math.min(y,innerHeight-height))+'px';
  }

  async function apply(item) {
    if (!input || item.disabled) return;
    const field = input;
    const {value,selectionStart:start,selectionEnd:end} = field;
    const editor = editors.get(field);
    const command = item.textContent;
    const stillEditing = () => document.activeElement === field && field.value === value &&
      field.selectionStart === start && field.selectionEnd === end;
    close();
    if (command === 'Undo') editor.undo();
    else if (command === 'Select All') field.select();
    else if (command === 'Delete') document.execCommand('delete');
    else {
      try {
        if (command === 'Paste') {
          const text = await navigator.clipboard.readText();
          if (text && stillEditing()) editor.insertText(text);
        } else {
          await navigator.clipboard.writeText(value.slice(start,end));
          if (command === 'Cut' && stillEditing()) document.execCommand('delete');
        }
      } catch {
        // The browser can deny clipboard access after the user picks a command.
      }
    }
  }

  document.addEventListener('pointerdown',event => {
    if (!menu.contains(event.target)) close();
    // A native EDIT right-click leaves the selection where it was.
    if (event.button === 2 && editors.has(event.target) && !event.target.disabled) event.preventDefault();
  });
  menu.addEventListener('mousedown',event => event.preventDefault());
  menu.addEventListener('contextmenu',event => event.preventDefault());
  menu.addEventListener('click',event => {
    const item = event.target.closest('button');
    if (item) void apply(item);
  });
  document.addEventListener('contextmenu',event => {
    if (!editors.has(event.target) || event.target.disabled) return;
    event.preventDefault();
    open(event.target,event.clientX,event.clientY);
  });
  document.addEventListener('keydown',event => {
    if (event.isComposing) return;
    if (!input) {
      const field = event.target;
      if (!editors.has(field) || field.disabled ||
          (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey))) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = field.getBoundingClientRect();
      open(field,rect.left,rect.bottom);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const enabled = items.filter(item => !item.disabled);
    if (event.key === 'Escape' || event.key === 'Tab') close();
    else if ((event.key === 'Enter' || event.key === ' ') && active) void apply(active);
    else if (event.key === 'Home') highlight(enabled[0]);
    else if (event.key === 'End') highlight(enabled.at(-1));
    else if (enabled.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      const index = enabled.indexOf(active);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const start = index < 0 && step < 0 ? 0 : index;
      highlight(enabled[(start+step+enabled.length)%enabled.length]);
    }
  },true);
  document.addEventListener('focusin',event => {
    if (input && input !== event.target) close();
  });
  window.addEventListener('blur',close);
}
