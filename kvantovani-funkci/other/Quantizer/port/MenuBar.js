import {dialog, displayError, download} from './Dialogs.js';
import {GIF, encodeImage} from './ImageExport.js';
import {bundleName} from './ZipStore.js';
import {KeyFileError} from './Config.js';
import {setupAnimation, advanceAnimation, exportAnimationFrames, exportAnimationFrameTime, getExtension} from './WorkArea.js';

export class MenuBar {
  constructor(workArea, defaultConfig, manifest) {
    this.mWorkArea = workArea; this.mCurrentConfig = defaultConfig; this.defaultConfig = defaultConfig; this.manifest = manifest;
    this.element = document.createElement('nav'); this.element.className = 'menubar'; this.element.setAttribute('aria-label', 'Menu');
    for (const [label, actions] of [['File', [['Reset Config', 'reset'], ['Default Settings', 'defaultSettings'], ['Load Config...', 'cfgLoad'], ['Save Config...', 'cfgSave'], ['Export Image...', 'imgExport'], ['Export Animation...', 'animExport'], ['Quit', 'quit']]], ['Help', [['About', 'about']]]]) {
      const details = document.createElement('details'), summary = document.createElement('summary'); summary.textContent = label;
      const menu = document.createElement('div'); menu.className = 'menu'; details.append(summary, menu);
      for (const [text, method] of actions) {
        const button = document.createElement('button'); button.textContent = text;
        button.addEventListener('click', async () => { details.open = false; try { await this[method](); } catch (error) { await displayError(error.message || 'Unknown error occurred!'); } });
        menu.append(button);
      }
      details.addEventListener('toggle', () => { if (details.open) for (const other of this.element.querySelectorAll('details')) if (other !== details) other.open = false; });
      this.element.append(details);
    }
    document.addEventListener('pointerdown', event => { if (!this.element.contains(event.target)) for (const d of this.element.querySelectorAll('details')) d.open = false; });
    document.addEventListener('keydown', event => {
      if (event.altKey && ['f', 'h'].includes(event.key.toLowerCase())) {
        event.preventDefault(); const d = this.element.querySelectorAll('details')[event.key.toLowerCase() === 'f' ? 0 : 1]; d.open = !d.open; d.querySelector('summary').focus();
      }
    });
  }
  reset() { this.mWorkArea.loadConfig(this.mCurrentConfig); }
  defaultSettings() { this.mWorkArea.loadConfig(this.defaultConfig); this.mCurrentConfig = this.defaultConfig; }
  savedConfigs() {
    try { return JSON.parse(localStorage.getItem('Quantizer.configs') || '{}'); }
    catch (error) { throw new Error(`Unable to open the file!\n${error.message}`); }
  }
  async cfgLoad() {
    const content = document.createElement('div'), list = document.createElement('div'); list.className = 'file-list';
    const file = document.createElement('input'); file.type = 'file'; file.accept = '.cfg'; file.setAttribute('aria-label', 'Configuration file (*.cfg)');
    const name = document.createElement('input'); name.className = 'file-name'; name.readOnly = true; name.setAttribute('aria-label', 'Selected configuration');
    let selection, source = '', pending = Promise.resolve();
    const saved = this.savedConfigs();
    for (const path of [...this.manifest, ...Object.keys(saved).filter(name => !this.manifest.includes(name))]) {
      const button = document.createElement('button'); button.textContent = path;
      button.addEventListener('click', () => { selection = path; source = 'bundled'; name.value = path; }); list.append(button);
    }
    content.append(file, list, name);
    file.addEventListener('change', () => {
      if (!file.files.length) return;
      source = 'file'; name.value = file.files[0].name;
      pending = file.files[0].text().then(text => { selection = text; });
    });
    const d = dialog('Load configuration.', content, [['Cancel', 'cancel'], ['Load', 'ok']], 'load-dialog');
    if (await d.result !== 'ok') return;
    await pending;
    if (selection === undefined) throw new Error('Unable to open the file!');
    let text = selection;
    if (source === 'bundled') {
      if (selection in saved) text = saved[selection];
      else {
        const response = await fetch(`app/${selection}`); if (!response.ok) throw new Error('Unable to open the file!'); text = await response.text();
      }
    }
    try {
      this.mWorkArea.loadConfig(text);
    } catch (error) {
      // GLib key-file errors are not std::runtime_error in the original
      // loader. Partial updates remain, but the file never becomes Reset's
      // target unless loading completed.
      if (error instanceof KeyFileError) throw new Error('Unknown error occurred!', {cause: error});
      throw error;
    }
    this.mCurrentConfig = text;
  }
  async filename(title, action, filter) {
    const content = document.createElement('div'), input = document.createElement('input');
    input.className = 'file-name'; input.setAttribute('aria-label', 'Name');
    content.append(input);
    if (filter) { const p = document.createElement('p'); p.textContent = filter; content.append(p); }
    if (title==='Export image.') {
      const note=document.createElement('p');
      note.hidden=true;
      input.addEventListener('input',()=>{
        const ext=getExtension(input.value).toLowerCase();
        note.textContent=ext==='mpc' ? 'MPC downloads as a ZIP with the header and its pixel cache.' :
          /^(html?)$/.test(ext) ? 'HTML and HTM download as a ZIP with the page, PNG and image map.' : '';
        note.hidden=!note.textContent;
      });
      content.append(note);
    }
    const d = dialog(title, content, [['Cancel', 'cancel'], [action, 'ok']], 'save-dialog');
    const result = await d.result;
    if (result !== 'ok') return null;
    if (!input.value) throw new Error('Unable to open the file!');
    return input.value;
  }
  async cfgSave() {
    let name = await this.filename('Save configuration.', 'Save', 'Configuration file (*.cfg)'); if (name === null) return;
    // getExtension returns "cfg", but the original compares it to ".cfg" and always appends.
    if (getExtension(name) !== '.cfg') name += '.cfg';
    const text = this.mWorkArea.getConfig(), saved = this.savedConfigs();
    if (name in saved && await dialog('', `A file named “${name}” already exists. Do you want to replace it?`, [['Cancel', 'cancel'], ['Replace', 'ok']]).result !== 'ok') return;
    saved[name] = text;
    try { localStorage.setItem('Quantizer.configs', JSON.stringify(saved)); }
    catch (err) { throw new Error(`Unable to open the file!\n${err.message}`); }
    // The distributed Windows build writes the file in text mode (CRLF).
    download(new Blob([text.replace(/\r?\n/g, '\r\n')], {type: 'text/plain'}), name);
  }
  async imgExport() {
    let name = await this.filename('Export image.', 'Export'); if (name === null) return;
    let ext = getExtension(name); if (!ext) { ext = 'jpg'; name += '.jpg'; }
    const started=performance.now();
    const work = this.mWorkArea; let structures;
    try {
      work.exporting = true; structures = work.prepareExportStructures();
      const data = work.resolveFramebuffer(structures);
      const result=await encodeImage(data, structures.width, structures.height, ext, name,performance.now()-started);
      download(result,result.type==='application/zip' ? bundleName(name) : name);
    } finally { work.exporting = false; work.destroyExportStructures(structures); work.redraw(); }
  }
  async animExport() {
    await displayError('Warning: Based on selected resolution and supersampling multiplier the generation of the animation can take a couple of minutes. In the mean time the application may seem unresponsive - this is completely normal (or at least it is at the current stage of development of this application :) ) . If the export fails you should also try lowering the target resolution/supersampling multiplier. Generated frame numbers should be written to the terminal output of the application (this is a temporary way to inform the user).');
    let name = await this.filename('Export animation.', 'Export', 'Animation (*.gif)'); if (name === null) return;
    if (getExtension(name) !== 'gif') name += '.gif';
    const work = this.mWorkArea, savedAnim = {...work.anim};
    const animation = setupAnimation(work.anim.animStart, work.anim.animEnd, work.value('temporal_period'), work.value('temporal_fps'));
    const frames = exportAnimationFrames(work.value('temporal_fps'), work.value('temporal_period'), work.selected('TemporalStyle'));
    if (!frames || !Number.isFinite(animation.animAdvance)) throw new Error('Unable to use the OpenGL context!');
    let structures;
    try {
      work.exporting = true; structures = work.prepareExportStructures();
      const gif = new GIF(structures.width, structures.height, true), delay = exportAnimationFrameTime(animation.animAdvance);
      for (let i = 0; i < frames; i++) {
        console.info(`Generating frame: ${i} / ${frames}`); work.glTime = animation.animState;
        gif.add(work.resolveFramebuffer(structures), delay);
        advanceAnimation(animation, work.selected('TemporalStyle'));
      }
      console.info('Generating the final gif file!'); download(gif.blob(), name); console.info('Finished the final gif file!');
    } finally {
      work.anim = savedAnim; work.glTime = savedAnim.animState; work.exporting = false;
      work.destroyExportStructures(structures); work.redraw();
    }
  }
  quit() { this.mWorkArea.disableAnimation(); document.querySelector('#application').hidden = true; }
  about() {
    return dialog('Quantizer', 'Version 1.0\n\nQuantizer is an application which can be used for creation of artistic imagery by using quantization of functions.\n\nThomas Polasek (xpolas34@stud.fit.vutbr.cz)\nhttps://github.com/T0mt0mp/FIT-VIN', [['Close', 'ok']]).result;
  }
}
