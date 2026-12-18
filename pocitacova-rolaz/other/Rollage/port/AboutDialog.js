import { frame, showAwtDialog } from './AlertDialog.js';

export class AboutDialog {
  constructor(owner) {
    const dialog = document.createElement('dialog'); dialog.className = 'about';
    const { element, close } = frame('About ...');
    for (const text of ['Rollage Creator', 'Project FIMU - I995', '(C) 2001 - Tomas Darmovzal']) {
      const label = document.createElement('p'); label.textContent = text; element.append(label);
    }
    const btnOK = document.createElement('button'); btnOK.textContent = 'Hmm :-\\';
    btnOK.onclick = close.onclick = () => dialog.close();
    element.append(btnOK); dialog.append(element);
    this.closed = showAwtDialog(dialog, 'About ...');
  }
}
