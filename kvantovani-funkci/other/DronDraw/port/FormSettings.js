import definition from './FormSettings.definition.js';
import {Settings} from './Settings.js';
import {numericValue, buildGUI, setValue} from './GUI.js';
import {modal} from './Dialogs.js';
export class FormSettings {
    constructor() { Object.assign(this, buildGUI(definition)); this.element.classList.add('lightGUI'); }
    FormSettings_Load() {
        setValue(this.tbWidth, Settings.canvasWidth);
        setValue(this.tbHeight, Settings.canvasHeight);
        this.tbColor.value = Settings.outputBackground;
        this.tbDrons.selectedIndex = Settings.DronColor;
        setValue(this.tbSteps, Settings.numberOfSteps);
        setValue(this.tbSpeed, Settings.drawSpeed);
    }
    button1_Click() {
        Settings.canvasWidth = numericValue(this.tbWidth);
        Settings.canvasHeight = numericValue(this.tbHeight);
        Settings.outputBackground = this.tbColor.value;
        if (this.tbDrons.selectedIndex === 0) Settings.DronColor = 0;
        if (this.tbDrons.selectedIndex === 1) Settings.DronColor = 1;
        Settings.numberOfSteps = numericValue(this.tbSteps);
        Settings.drawSpeed = numericValue(this.tbSpeed);
    }
    async ShowDialog() {
        this.FormSettings_Load();
        // The WinForms designer orders groups by TabIndex, independent of screen position.
        const tabOrder = [this.tbWidth, this.tbHeight, this.tbSteps, this.tbSpeed,
            this.button1, this.button2, this.tbDrons];
        this.tbColor.tabIndex = -1;
        this.tbColor.addEventListener('mousedown', event => event.preventDefault());
        const done = modal('Nastavení', this.element, [], definition.Size, {escapeDismisses: false, tabOrder});
        const dialog = this.element.closest('dialog');
        this.button1.onclick = () => { this.button1_Click(); dialog.finish(true); };
        this.button2.onclick = () => dialog.finish(false);
        return done;
    }
}
