import { Controller, $, grid, colorPicker, spinner, slider, DOUBLE_MAX } from '../Controls.js';

export class BasicHeartPropertiesController extends Controller {
    constructor() {
        super();
        const pane = grid($('basicHeartPropsPane'));
        this.heartColorPicker = colorPicker(pane, 'heartColorPicker', 'Color', '#ff0000');
        this.heartSizeXSpinner = spinner(pane, 'heartSizeXSpinner', 'Size X', -DOUBLE_MAX, DOUBLE_MAX, 40, 1);
        this.heartSizeYSpinner = spinner(pane, 'heartSizeYSpinner', 'Size Y', -DOUBLE_MAX, DOUBLE_MAX, 40, 1);
        this.heartPrecisionSpinner = spinner(pane, 'heartPrecisionSpinner', 'Precision', 3, DOUBLE_MAX, 500, 1);
        this.heartPositionXSlider = slider(pane, 'heartPositionXSlider', 'Position X', -500, 500, 0, 50, 1);
        this.heartPositionYSlider = slider(pane, 'heartPositionYSlider', 'Position Y', -500, 500, 0, 50, 1);
        this.observe(this.heartColorPicker, this.heartSizeXSpinner, this.heartSizeYSpinner, this.heartPrecisionSpinner, this.heartPositionXSlider, this.heartPositionYSlider);
    }
    canvasSizeChanged(width, height) {
        this.heartPositionXSlider.setBounds(-width, width);
        this.heartPositionYSlider.setBounds(-height, height);
    }
    getFillColor() { return this.heartColorPicker.value; }
    getPrecision() { return this.heartPrecisionSpinner.numberValue; }
    getSizeX() { return this.heartSizeXSpinner.numberValue; }
    getSizeY() { return this.heartSizeYSpinner.numberValue; }
    getRelativePositionX() { return Number(this.heartPositionXSlider.value); }
    getRelativePositionY() { return Number(this.heartPositionYSlider.value); }
    centerHeart() { return true; }
    isFlipX() { return true; }
    isFlipY() { return true; }
}
