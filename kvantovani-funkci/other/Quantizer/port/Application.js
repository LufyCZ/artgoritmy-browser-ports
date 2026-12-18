import {Glade} from './Glade.js';
import {WorkArea} from './WorkArea.js';
import {MenuBar} from './MenuBar.js';
import {chooseColor, displayError, dialog} from './Dialogs.js';

async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Unable to open the file!\n${path}`);
  return response.text();
}
try {
  const [workGlade, helpGlade, vs, fs, defaultConfig, manifest] = await Promise.all([
    read('app/WorkArea.glade'), read('app/HelpWindow.glade'), read('app/basic.vs'), read('app/basic.fs'), read('port/default.cfg'), read('port/manifest.json'),
  ]);
  const app = document.querySelector('#application'), ui = new Glade(workGlade), root = ui.build('work_area');
  app.append(root);
  const work = new WorkArea(ui, vs, fs, chooseColor, displayError);
  const menu = new MenuBar(work, defaultConfig, JSON.parse(manifest));
  app.prepend(menu.element);
  work.loadConfig(defaultConfig); work.generateSeed(); work.colorsChanged(); work.glResize();
  ui.widgets.function_help.addEventListener('click', () => {
    const existing = document.querySelector('#help-dialog'); if (existing) { existing.focus(); return; }
    const help = new Glade(helpGlade), all = help.build('help_window');
    const content = all.querySelector('.GtkScrolledWindow'); content.classList.add('help-content');
    dialog('Help: Function input', content, [['Close', 'ok']], 'help-dialog', false);
  });
  // A small inspection surface also lets the verification harness read the actual GPU framebuffer.
  window.quantizer = {work, menu, ui};
} catch (error) { await displayError(error.message); }
