import {Pattern} from './Pattern.js';
import {PatternRelativeGUI} from './PatternRelativeGUI.js';
import {numericValue, attachGUI, onValues, setValue} from './GUI.js';
import {cosine, sine} from '../../../../_runtime/x87/X87Math.js';
export class Pattern_Relative extends Pattern {
    constructor() {
        super();
        this.data_addDist = 3; this.data_addAng = 3;
        this.data_powDist = 100; this.data_powAng = 100;
        this.gui = null; this.nextDist = 0; this.nextAng = 0; this.nextRot = -1;
    }
    GetPatternName() { return 'Relativní pohyb'; }
    DrawGUI(parent) {
        if (this.gui === null) {
            this.gui = new PatternRelativeGUI();
            setValue(this.gui.tbDist, this.data_addDist);
            setValue(this.gui.tbAng, this.data_addAng);
            setValue(this.gui.tbDistPow, this.data_powDist);
            setValue(this.gui.tbAngPow, this.data_powAng);
            onValues(this.gui, ['tbDist','tbAng','tbDistPow','tbAngPow'], () => this.NewData());
        }
        attachGUI(this.gui, parent);
    }
    NewData() {
        this.data_addDist = numericValue(this.gui.tbDist);
        this.data_addAng = numericValue(this.gui.tbAng);
        this.data_powDist = numericValue(this.gui.tbDistPow);
        this.data_powAng = numericValue(this.gui.tbAngPow);
    }
    Reset() { this.nextDist = this.data_addDist; this.nextAng = this.data_addAng; this.nextRot = -1; }
    DoStep(d) {
        if (this.nextRot === -1) this.nextRot = d.Rotation;
        d.Emul_Position_X_Last = d.Emul_Position_X;
        d.Emul_Position_Y_Last = d.Emul_Position_Y;
        d.Emul_Rotation_Last = d.Emul_Rotation;
        const radians = this.nextRot * (Math.PI / 180);
        const x = this.nextDist * cosine(radians);
        const y = this.nextDist * sine(radians);
        d.Emul_Position_X += x;
        d.Emul_Position_Y += y;
        this.nextRot += this.nextAng;
        this.nextDist = this.nextDist * (this.data_powDist / 100);
        this.nextAng = this.nextAng * (this.data_powAng / 100);
        for (const c of d.Children) {
            c.Emul_Position_X -= (d.Emul_Position_X_Last - d.Emul_Position_X);
            c.Emul_Position_Y -= (d.Emul_Position_Y_Last - d.Emul_Position_Y);
        }
    }
}
