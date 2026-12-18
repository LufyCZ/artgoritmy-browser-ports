import { RollageUI } from './RollageUI.js';
const rollage = new RollageUI(document.querySelector('main'));
window.rollage = rollage;
rollage.act(() => rollage.init());
