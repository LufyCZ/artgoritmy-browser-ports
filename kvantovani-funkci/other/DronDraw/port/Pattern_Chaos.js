import {Pattern} from './Pattern.js';
import {PatternChaosGUI} from './PatternChaosGUI.js';
import {Settings} from './Settings.js';
import {numericValue, attachGUI, onValues, setValue} from './GUI.js';
export class Pattern_Chaos extends Pattern {
    constructor() {
        super();
        this.data_minX = 0; this.data_minY = 0; this.data_maxX = 400; this.data_maxY = 400;
        this.gui = null;
    }
    GetPatternName() { return 'Chaotický pohyb'; }
    DrawGUI(parent) {
        if (this.gui === null) {
            this.gui = new PatternChaosGUI();
            onValues(this.gui, ['tbMinX','tbMinY','tbMaxX','tbMaxY'], () => this.NewData());
        }
        setValue(this.gui.tbMinX, this.data_minX);
        setValue(this.gui.tbMinY, this.data_minY);
        setValue(this.gui.tbMaxX, this.data_maxX);
        setValue(this.gui.tbMaxY, this.data_maxY);
        attachGUI(this.gui, parent);
    }
    NewData() {
        this.data_minX = numericValue(this.gui.tbMinX);
        this.data_minY = numericValue(this.gui.tbMinY);
        this.data_maxX = numericValue(this.gui.tbMaxX);
        this.data_maxY = numericValue(this.gui.tbMaxY);
    }
    Reset() {}
    DoStep(d) {
        d.Emul_Position_X_Last = d.Emul_Position_X;
        d.Emul_Position_Y_Last = d.Emul_Position_Y;
        d.Emul_Rotation_Last = d.Emul_Rotation;
        d.Emul_Position_X = Settings.random.Next(this.data_minX, (this.data_maxX + 1) | 0);
        d.Emul_Position_Y = Settings.random.Next(this.data_minY, (this.data_maxY + 1) | 0);
        for (const c of d.Children) {
            c.Emul_Position_X -= (d.Emul_Position_X_Last - d.Emul_Position_X);
            c.Emul_Position_Y -= (d.Emul_Position_Y_Last - d.Emul_Position_Y);
        }
    }
}
