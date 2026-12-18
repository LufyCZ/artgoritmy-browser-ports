import { Form1 } from './Form1.js';
import { Window, showError } from './window.js';
window.addEventListener('error', e => { e.preventDefault(); showError(e.error?.message || e.message); });
window.addEventListener('unhandledrejection', e => { e.preventDefault(); showError(e.reason?.message || String(e.reason)); });
const main = new Window('Form1', 776, 525, { left: 0, top: 0, resizable: true });
main.body.id = 'app';
main.show();
new Form1(main.body);
