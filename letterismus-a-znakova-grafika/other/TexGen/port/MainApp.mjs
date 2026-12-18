import { MainFrame } from './MainFrm.mjs';
import { MSVCRTRandom } from './common.mjs';

export class MainApp {
  constructor() {
    this.random = new MSVCRTRandom();
  }

  async OnInit() {
    const response = await fetch('port/manifest.json');
    if (!response.ok) throw new Error('Failed to open image directory.');
    this.frame = new MainFrame(await response.json(),this.random);
    // On the Windows reference, initializing the focused text input
    // seeds the main thread's C runtime once, to whole Unix seconds.
    const seedOnFocus = () => {
      if (!document.hasFocus()) return;
      this.random.state = Math.floor(Date.now()/1000) >>> 0;
      window.removeEventListener('focus',seedOnFocus);
    };
    window.addEventListener('focus',seedOnFocus);
    seedOnFocus();
    return true;
  }
  OnExit() { return 0; }
}

export const app = new MainApp();
try { await app.OnInit(); }
catch (error) {
  document.getElementById('message_title').textContent = 'TexGen Error';
  document.getElementById('message_text').textContent = error.message;
  document.getElementById('message_ok').onclick = () => document.getElementById('message_dialog').close();
  document.getElementById('message_dialog').showModal();
}
