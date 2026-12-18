export function pasteSwingField(event) {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || field.type !== 'text' || field.readOnly || field.disabled) return;
  const source = event.clipboardData?.getData('text/plain');
  if (!source || !/[\r\n]/.test(source)) return;
  event.preventDefault();
  // Keep one position for each break, including a paste containing only a break.
  const text = source.replace(/\r\n|[\r\n]/g, ' ');
  if (!field.ownerDocument.execCommand?.('insertText', false, text)) {
    field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
