import {Ink} from './Ink.js';
import {InkClassicGUI} from './InkClassicGUI.js';
import {numericValue, attachGUI, onValues} from './GUI.js';
import {DrawLine} from './System.js';
export class Ink_Classic extends Ink {
    constructor() { super(); this.data_width = 3; this.data_color = '#ff0000'; this.gui = null; }
    Reset() {}
    GetInkName() { return 'Klasická čára'; }
    DrawGUI(parent) {
        if (this.gui === null) {
            this.gui = new InkClassicGUI();
            onValues(this.gui, ['tbW','color'], () => this.NewVals());
        }
        attachGUI(this.gui, parent);
    }
    NewVals() { this.data_width = numericValue(this.gui.tbW); this.data_color = this.gui.color.value; }
    DoStep(d, gr) {
        DrawLine(gr, this.data_color, this.data_width, d.Emul_Position_X_Last, d.Emul_Position_Y_Last, d.Emul_Position_X, d.Emul_Position_Y);
    }
}
