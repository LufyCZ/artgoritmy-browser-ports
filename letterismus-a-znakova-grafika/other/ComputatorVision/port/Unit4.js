import { bindTrackbar } from './runtime.js';

export function FormLevels(app) {
  const form = app.form('Levels', 316, 113, 'Levels');
  for (const [label, key, y, max, line, page] of [['Brightness', 'svetlost', 8, 255, 3, 2], ['Contrast', 'kontrast', 56, 156, 2, 1]]) {
    app.control(form, 'label', '', label, 8, y, 100, 13);
    const range = app.control(form, 'input', key === 'svetlost' ? 'TrackBar1' : 'TrackBar2', '', 8, y + 16, 300, 30);
    range.type = 'range'; range.min = 0; range.max = max; range.step = 1; range.value = app.s[key]; range.setAttribute('aria-label', label);
    range.classList.add('level-track');
    range.oninput = () => { app.s[key] = +range.value; app.zmena(); };
    bindTrackbar(range, { line, page });
  }
  return form;
}
