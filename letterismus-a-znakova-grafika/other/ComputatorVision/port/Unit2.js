import { channels, cssColor, colorValue, htmlbarva } from './runtime.js';
export const moctmavy = c => channels(c).reduce((a, b) => a + b) < 384;
export function FormColours(app) {
  // Unit2's globals are zero-initialized, even though PanelBackground is white.
  let background = 0, characters = 0;
  const form = app.form('Colours', 141, 88, 'Colours');
  for (const [name, y, key] of [['Characters', 8, 'barvaTextu'], ['Background', 48, 'barvaPozadi']]) {
    const button = app.control(form, 'button', 'Panel' + name, name, 8, y, 129, 33);
    const input = app.control(form, 'input', 'ColorDialog' + name, '', 0, 0, 0, 0); input.type = 'color'; input.hidden = true;
    const paint = () => { button.style.background = cssColor(app.s[key]); button.style.color = moctmavy(app.s[key]) ? 'white' : 'black'; };
    paint();
    button.onclick = () => { input.value = cssColor(name === 'Background' ? background : characters); input.click(); };
    input.onchange = () => {
      const c = colorValue(input.value);
      if (name === 'Background') { background = c; app.s.SBbackground = c; } else { characters = c; app.s.SBtextcolor = c; }
      app.s[key] = c; button.textContent = name + ': ' + htmlbarva(c); paint(); app.zmena();
    };
  }
  return form;
}
