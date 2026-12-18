import { ansi } from './runtime.js';
export function FormHTMLsettings(app) {
  const form = app.form('HTMLsettings', 171, 319, 'HTML settings');
  app.control(form, 'label', '', 'Title', 8, 8, 100, 13);
  const title = app.control(form, 'input', 'Edit1', '', 8, 24, 153, 21);
  app.control(form, 'label', '', 'Author', 8, 56, 100, 13);
  const author = app.control(form, 'input', 'Edit2', '', 8, 72, 153, 21);
  const check = (id, text, y) => {
    const label = app.control(form, 'label', '', '', 8, y, 161, 17); label.classList.add('check');
    const input = document.createElement('input'); input.type = 'checkbox'; input.id = id; label.append(input, text); return input;
  };
  const cut = check('CBcutspaces', 'Cut spaces at ends of lines', 104), scroll = check('CBusescroll', 'Use colour scrollbar', 128);
  const edit = app.control(form, 'button', 'ButtonEdit', 'edit scrollbar...', 80, 152, 83, 17);
  scroll.onchange = () => { edit.disabled = !scroll.checked; };
  edit.onclick = () => app.show('Scrollbar');
  const group = app.control(form, 'fieldset', '', '', 8, 176, 153, 105);
  const legend = document.createElement('legend'); legend.textContent = 'Align'; group.append(legend);
  const radios = {};
  for (const [text, value, y] of [['Left', -1, 24], ['Right', 1, 48], ['Center', 0, 72]]) {
    const label = app.control(group, 'label', '', '', 16, y, 113, 17); label.classList.add('check');
    const radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'align'; radio.value = value; label.append(radio, text); radios[value] = radio;
  }
  form.onshow = () => {
    title.value = app.s.titulek; author.value = app.s.autor; cut.checked = app.s.cutSpaces; scroll.checked = app.s.slider; radios[app.s.zarovnani].checked = true; scroll.onchange();
  };
  const ok = app.control(form, 'button', 'HTMLsettingsOK', 'OK', 88, 288, 75, 25);
  ok.onclick = () => {
    app.s.titulek = ansi(title.value); app.s.autor = ansi(author.value); app.s.cutSpaces = cut.checked; app.s.slider = scroll.checked;
    app.s.zarovnani = +Object.keys(radios).find(key => radios[key].checked);
    app.refresh(); app.hide('HTMLsettings');
  };
  form.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } });
  app.control(form, 'button', '', 'Cancel', 8, 288, 75, 25).onclick = () => app.hide('HTMLsettings');
  return form;
}
