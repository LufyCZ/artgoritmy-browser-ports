import { Controller, $, grid, colorPicker, slider, select } from '../Controls.js';

export class HeartOutlinePropertiesController extends Controller {
    constructor() {
        super(); const pane = grid($('heartOutlinePropsPane'));
        this.outlineColor = colorPicker(pane, 'outlineColor', 'Color', '#8b0000');
        this.outlineWidht = slider(pane, 'outlineWidht', 'Width', 0, 125, 6, 25, 1);
        this.outlineLineJoin = select(pane, 'outlineLineJoin', 'Line join', ['MITER', 'BEVEL', 'ROUND'], 2);
        this.observe(this.outlineColor, this.outlineWidht, this.outlineLineJoin);
    }
    getColor() { return this.outlineColor.value; }
    getStrokeWidth() { return Number(this.outlineWidht.value); }
    getLineJoin() { return this.outlineLineJoin.options[this.outlineLineJoin.selectedIndex].text; }
}
