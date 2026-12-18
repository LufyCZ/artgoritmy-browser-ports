export function frame(title, className = '') {
  const element = document.createElement('section');
  element.className = `window ${className}`;
  const bar = document.createElement('header');
  const caption = document.createElement('span');
  caption.textContent = title;
  const close = document.createElement('button');
  close.textContent = '×'; close.setAttribute('aria-label', 'Close');
  close.onclick = () => element.remove();
  bar.append(caption, close); element.append(bar);
  return { element, bar, caption, close };
}

export function showAwtDialog(dialog, title) {
  dialog.setAttribute('aria-label', title);
  dialog.addEventListener('cancel', event => event.preventDefault());
  const closed = new Promise(resolve => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve();
    }, { once: true });
  });
  document.body.append(dialog);
  dialog.showModal();
  return closed;
}

export class AlertDialog {
  constructor(owner, alert) {
    const dialog = document.createElement('dialog');
    dialog.className = 'alert';
    const { element, close } = frame('Alert !');
    const label = document.createElement('p'); label.textContent = alert;
    const btnOK = document.createElement('button'); btnOK.textContent = 'OK';
    btnOK.onclick = () => dialog.close();
    // The original AlertDialog ignores its title-bar close request.
    close.onclick = null;
    element.append(label, btnOK); dialog.append(element);
    this.closed = showAwtDialog(dialog, 'Alert !');
  }
}
