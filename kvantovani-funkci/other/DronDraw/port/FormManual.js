import definition from './FormManual.definition.js';
import {buildGUI} from './GUI.js';
import {modal} from './Dialogs.js';
export class FormManual {
    constructor() { Object.assign(this, buildGUI(definition)); this.element.classList.add('lightGUI'); }
    ShowDialog() {
        const done = modal('Manuál', this.element, [], definition.Size,
            {escapeDismisses: false, tabOrder: [this.textBox1, this.button1]});
        this.button1.onclick = () => this.element.closest('dialog').finish(true);
        return done;
    }
}
