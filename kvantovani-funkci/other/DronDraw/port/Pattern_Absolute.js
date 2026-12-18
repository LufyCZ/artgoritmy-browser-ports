import {Pattern} from './Pattern.js';
import {PatternAbsoluteGUI} from './PatternAbsoluteGUI.js';
import {numericValue, attachGUI, onValues, setValue} from './GUI.js';
export class Pattern_Absolute extends Pattern {
    constructor() {
        super();
        this.data_addX = 2; this.data_addY = 2;
        this.data_powX = 100; this.data_powY = 100;
        this.gui = null; this.nextX = 0; this.nextY = 0;
    }
    GetPatternName() { return 'Absolutní pohyb'; }
    DrawGUI(parent) {
        if (this.gui === null) {
            this.gui = new PatternAbsoluteGUI();
            setValue(this.gui.tbX, this.data_addX);
            setValue(this.gui.tbY, this.data_addY);
            setValue(this.gui.tbIncX, this.data_powX);
            setValue(this.gui.tbIncY, this.data_powY);
            onValues(this.gui, ['tbX','tbY','tbIncX','tbIncY'], () => this.NewData());
        }
        attachGUI(this.gui, parent);
    }
    NewData() {
        this.data_addX = numericValue(this.gui.tbX);
        this.data_addY = numericValue(this.gui.tbY);
        this.data_powX = numericValue(this.gui.tbIncX);
        this.data_powY = numericValue(this.gui.tbIncY);
    }
    Reset() { this.nextX = this.data_addX; this.nextY = this.data_addY; }
    DoStep(d) {
        d.Emul_Position_X_Last = d.Emul_Position_X;
        d.Emul_Position_Y_Last = d.Emul_Position_Y;
        d.Emul_Rotation_Last = d.Emul_Rotation;
        d.Emul_Position_X += this.nextX;
        d.Emul_Position_Y += this.nextY;
        this.nextX = this.nextX * (this.data_powX / 100);
        this.nextY = this.nextY * (this.data_powY / 100);
        for (const c of d.Children) {
            c.Emul_Position_X -= (d.Emul_Position_X_Last - d.Emul_Position_X);
            c.Emul_Position_Y -= (d.Emul_Position_Y_Last - d.Emul_Position_Y);
        }
    }
}
