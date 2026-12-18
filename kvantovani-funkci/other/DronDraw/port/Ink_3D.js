import {Ink} from './Ink.js';
import {Ink3DGUI} from './Ink3DGUI.js';
import {numericValue, attachGUI, onValues} from './GUI.js';
import {DrawLine} from './System.js';
export class Ink_3D extends Ink {
    constructor() { super(); this.data_width = 1; this.data_inc = 105; this.data_color = '#000000'; this.gui = null; this.nextSize = 0; }
    GetInkName() { return 'Čára v prostoru'; }
    DrawGUI(parent) {
        if (this.gui === null) {
            this.gui = new Ink3DGUI();
            onValues(this.gui, ['tbW','tbI','color'], () => this.NewVals());
        }
        attachGUI(this.gui, parent);
    }
    Reset() { this.nextSize = this.data_width; }
    NewVals() {
        this.data_width = numericValue(this.gui.tbW);
        this.data_color = this.gui.color.value;
        this.data_inc = numericValue(this.gui.tbI);
    }
    DoStep(d, gr) {
        DrawLine(gr, this.data_color, Math.fround(this.nextSize), d.Emul_Position_X_Last, d.Emul_Position_Y_Last, d.Emul_Position_X, d.Emul_Position_Y);
        this.nextSize = this.nextSize * (this.data_inc / 100);
    }
}
