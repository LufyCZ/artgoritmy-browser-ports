// Port of vin/vinApp.java
import { MainFrame } from './MainFrame.js';

export class vinApp {
  constructor() {
    this.packFrame = false;
    const root = document.getElementById('screen');
    const frame = this.frame = new MainFrame(root);
    frame.jSlider1_propertyChange(); // Swing addNotify fires the slider's "ancestor" property change.
    // Native window switching is represented inside the page, which cannot create OS windows.
    const taskbar = document.createElement('nav');
    taskbar.className = 'taskbar'; taskbar.setAttribute('aria-label', 'Windows');
    for (const win of [frame.el, frame.drawFrame1.el]) {
      const button = document.createElement('button');
      button.textContent = win.querySelector('.title').textContent;
      button.onclick = () => {
        win.classList.remove('minimized'); win.style.display = 'block'; frame.toFront(win);
        if (win === frame.drawFrame1.el) frame.drawFrame1.show();
      };
      taskbar.appendChild(button);
    }
    root.appendChild(taskbar);
    const exit = frame.jMenuFileExit_actionPerformed.bind(frame);
    frame.jMenuFileExit_actionPerformed = () => { exit(); taskbar.remove(); };
  }
  static main() { return new vinApp(); }
}
export const app = vinApp.main();
