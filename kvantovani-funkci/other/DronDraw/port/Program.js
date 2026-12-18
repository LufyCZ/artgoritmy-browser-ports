import {FormIntro} from './FormIntro.js';
import {ShowException} from './Dialogs.js';
export let main;
setTimeout(async () => {
    try { main = await new FormIntro().timer1_Tick(); }
    catch (error) { await ShowException(error); }
}, 5000);
