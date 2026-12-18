import { homepage, email, version } from './Unit1.js';
export function FormAbout(app) {
  const form = app.form('About', 400, 150, 'About Computatorvision', true); form.classList.add('about');
  const image = app.control(form, 'img', '', '', 8, 8, 89, 121); image.src = 'port/about.jpg'; image.alt = '';
  app.control(form, 'label', 'LabelVersion', version, 104, 8, 286, 21);
  app.control(form, 'label', 'LabelAutor', 'Jindřich Morávek (c) 2004', 104, 40, 286, 17);
  const mail = app.control(form, 'a', 'LabelEmail', email, 104, 64, 286, 16); mail.href = 'mailto: ' + email;
  const home = app.control(form, 'a', 'LabelHomepage', homepage, 104, 88, 290, 16); home.href = 'http://' + homepage; home.target = '_blank'; home.rel = 'noopener';
  const ok = app.control(form, 'button', '', 'OK', 320, 120, 75, 25); ok.onclick = () => app.hide('About');
  form.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } });
  return form;
}
