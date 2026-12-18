import {Ink} from './Ink.js';
import {InkOpacGUI} from './InkOpacGUI.js';
import {numericValue, attachGUI, onValues} from './GUI.js';
import {DrawLine, opacityAlpha} from './System.js';
export class Ink_Opac extends Ink {
    constructor() { super(); this.data_width = 5; this.data_opac = 20; this.data_color = '#0000ff'; this.gui = null; }
    Reset() {}
    GetInkName() { return 'Průhledný štětec'; }
    DrawGUI(parent) {
        if (this.gui === null) {
            this.gui = new InkOpacGUI();
            onValues(this.gui, ['tbW','color','tbO'], () => this.NewVals());
        }
        attachGUI(this.gui, parent);
    }
    NewVals() {
        this.data_width = numericValue(this.gui.tbW);
        this.data_color = this.gui.color.value;
        this.data_opac = numericValue(this.gui.tbO);
    }
    DoStep(d, gr) {
        DrawLine(gr, this.data_color, this.data_width, d.Emul_Position_X_Last, d.Emul_Position_Y_Last, d.Emul_Position_X, d.Emul_Position_Y, opacityAlpha(this.data_opac));
    }
}
