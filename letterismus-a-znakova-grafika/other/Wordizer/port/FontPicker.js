import { bindWinFormsCombo } from '../../../../_runtime/winforms-combo.mjs';

export function bindFontPicker(input, arrow, list, fonts) {
  const picker = bindWinFormsCombo(input, arrow, list, fonts.map(([name]) => name), {
    optionClass: 'font-option',
  });
  return () => fonts[picker.index];
}
