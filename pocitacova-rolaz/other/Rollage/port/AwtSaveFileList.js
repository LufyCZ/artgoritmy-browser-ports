import { awtListKeyPosition, listPosition } from './AwtListKeys.js';

export function awtSaveFileList(list, { onSelect, onApprove }) {
  let options = [], selected = -1;
  list.tabIndex = 0;
  list.setAttribute('role', 'listbox');

  function select(index) {
    options[selected]?.setAttribute('aria-selected', 'false');
    selected = index;
    const option = options[index];
    option.setAttribute('aria-selected', 'true');
    list.setAttribute('aria-activedescendant', option.id);
    onSelect(option.textContent);
  }

  function approve() {
    if (selected !== -1) onApprove(options[selected].textContent);
  }

  list.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.metaKey ||
        event.key === 'Tab' || event.key === 'Escape') return;
    event.preventDefault();
    if (event.key === 'Enter') {
      approve();
      return;
    }
    const height = options[0]?.offsetHeight;
    if (!height) return;
    const position = listPosition(list, height, options.length);
    const movement = awtListKeyPosition(event, selected, options.length - 1, position);
    if (!movement) return;
    if (movement.next !== selected) select(movement.next);
    list.scrollTop = movement.nextTop * height;
  });

  return {
    replace(names) {
      selected = -1;
      list.removeAttribute('aria-activedescendant');
      options = names.map((name, index) => {
        const option = document.createElement('div');
        option.id = `${list.id}-file-${index}`;
        option.textContent = name;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.onclick = () => {
          list.focus({ preventScroll: true });
          select(index);
        };
        option.ondblclick = approve;
        return option;
      });
      list.replaceChildren(...options);
      list.scrollTop = 0;
    }
  };
}
