import { el, TabbedPane, FileChooser, VFS, File, ImageIO, showException, withWindowBlocked } from './swing.js';
import { FirstPane } from './FirstPane.js';
import { Mozaic } from './Mozaic.js';
import { decodeProject, encodeProject } from './ProjectText.js';

const title = (text, color) => ({ text, color });
const blank = () => ({ el: el('div') });
const textFilter = {
 accept(f) { return f.isDirectory() || /^.+\.txt$/i.test(f.getName()); },
 description: 'Text files (*.txt)'
};

export class Main {
 constructor() {
  this.projectEncoding = 'utf-8';
  this.listener = () => this.stateChanged();
  this.saveToString = { actionPerformed: () => withWindowBlocked(() => this.saveProject()).catch(showException) };
  this.loadFromString = { actionPerformed: () => withWindowBlocked(() => this.openProject()).catch(showException) };
 }
 run() {
  this.tp = new TabbedPane();
  document.getElementById('window').appendChild(this.tp.el);
  this.tp.addChangeListener(this.listener);
  this.fp = new FirstPane(this);
  this.tp.add(title('Soubory', 'blue'), this.fp);
  this.tp.add(title('Nová mozaika', 'green'), blank());
 }
 stateChanged() {
  const tp = this.tp;
  tp.removeChangeListener(this.listener);
  const sel = tp.getSelectedIndex(), count = tp.getTabCount();
  if (sel === 0) {
  } else if (count === 2 && sel === 1) {
   tp.remove(1);
   const moz = new Mozaic(this.fp);
   tp.add(title('Mozaika 1'), moz);
   tp.add(title('Odstranit Mozaiku 1', 'red'), blank());
   tp.add(title('Další mozaika', 'green'), blank());
   tp.setSelectedIndex(1);
   moz.updateImage();
  } else if (count === 4 && sel === 2) {
   tp.remove(3); tp.remove(2); tp.remove(1);
   tp.add(title('Nová mozaika', 'green'), blank());
  } else if (sel === count - 1) {
   tp.remove(count - 1); tp.remove(count - 2);
   const prevMoz = tp.getComponentAt(sel - 2);
   const newmoz = new Mozaic(prevMoz);
   tp.add(title('Mozaika ' + (sel - 1)), newmoz);
   tp.add(title('Odstranit Mozaiku ' + (sel - 1), 'red'), blank());
   tp.add(title('Další mozaika', 'green'), blank());
   tp.setSelectedIndex(sel - 1);
   newmoz.updateImage();
  } else if (sel === count - 2) {
   tp.remove(count - 1); tp.remove(count - 2); tp.remove(count - 3);
   tp.add(title('Odstranit Mozaiku ' + (sel - 2), 'red'), blank());
   tp.add(title('Další mozaika', 'green'), blank());
  } else {
   tp.getSelectedComponent().updateImage();
  }
  tp.addChangeListener(this.listener);
 }
 async saveProject() {
  const jfc = new FileChooser(FirstPane.path);
  jfc.addChoosableFileFilter(textFilter);
  const file = await jfc.showSaveDialog();
  if (!file) return;
  // FileOutputStream truncates the chosen file before asking the final tab for its state.
  if (!await jfc.writeOutput(file, new Blob([]), false)) return;
  let lastTab = this.tp.getTabCount();
  lastTab -= lastTab > 2 ? 2 : 1;
  const string = this.tp.getComponentAt(lastTab - 1).saveToString();
  const blob = new Blob([encodeProject(string, this.projectEncoding)], { type: 'text/plain;charset=' + this.projectEncoding });
  await jfc.writeOutput(file, blob);
 }
 async openProject() {
  const jfc = new FileChooser(FirstPane.path);
  jfc.addChoosableFileFilter(textFilter);
  const file = await jfc.showOpenDialog();
  // The original catches FileNotFoundException before changing the workspace.
  if (file && VFS.exists(file)) await this.loadProject(file);
 }
 async loadProject(file) {
  const bytes = new Uint8Array(await (await VFS.readBlob(file)).arrayBuffer());
  const parent = file.getParentFile();
  const {encoding,lines} = decodeProject(bytes, name=>VFS.exists(new File(parent,name)));
  this.projectEncoding = encoding;
  let p = 0;
  this.fp.cleanFiles();
  this.tp.removeChangeListener(this.listener);
  for (let i = this.tp.getTabCount() - 1; i >= 1; i--) this.tp.remove(i);
  while (p < lines.length) {
   const line = lines[p++];
   if (line === '') break;
   const fo = this.fp.getLatestFO();
   const imageFile = new File(parent, line);
   await ImageIO.prepare(imageFile);
   fo.loadFromFile(imageFile);
  }
  let prevMoz = this.fp, n = 0;
  while (p < lines.length) {
   const line = lines[p++];
   if (line === '') break;
   const moz = new Mozaic(prevMoz);
   prevMoz = moz;
   moz.loadFromString(line);
   this.tp.add(title('Mozaika ' + ++n), moz);
  }
  if (n === 0) this.tp.add(title('Nová mozaika', 'green'), blank());
  else {
   this.tp.add(title('Odstranit Mozaiku ' + n, 'red'), blank());
   this.tp.add(title('Další mozaika', 'green'), blank());
  }
  this.tp.addChangeListener(this.listener);
 }
}

async function start() {
 const app = new URL('./', location.href);
 if (location.pathname === new URL('tool.html', app).pathname) {
  // The public tool URL can be opened in a new profile or after its site data is cleared.
  const ready = await globalThis.caches?.match(new URL('.assets-ready', app), {
   cacheName: 'artgoritmy-assets:' + app.pathname
  }).catch(() => undefined);
  if (!ready) {
   location.replace(new URL('index.html', app));
   return;
  }
 }
 await VFS.init();
 const main = new Main();
 main.run();
 window.randomMosaic = main;
}

if (typeof window !== 'undefined') {
 window.addEventListener('error', event => { event.preventDefault(); showException(event.error || event.message); });
 window.addEventListener('unhandledrejection', event => { event.preventDefault(); showException(event.reason); });
 start().catch(showException);
}
