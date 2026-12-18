import {FormMain} from './FormMain.js';
import {loadResources} from './Resources.js';
export class FormIntro {
    async timer1_Tick() {
        const lock = await loadResources();
        const main = new FormMain(lock);
        document.getElementById('intro').hidden = true;
        document.getElementById('application').hidden = false;
        return main;
    }
}
