import { Controller, $, grid, field, colorPicker, checkbox, spinner, DOUBLE_MAX } from '../Controls.js';

export class TextPropertiesController extends Controller {
    constructor() {
        super(); const pane = grid($('textPropsPane'));
        this.text = document.createElement('input'); this.text.type = 'text'; this.text.id = 'text';
        this.text.value = 'I love this app'; this.text.placeholder = 'Displayed text'; field(pane, 'Text', this.text);
        this.color = colorPicker(pane, 'color', 'Color');
        this.strikethrough = checkbox(pane, 'strikethrough', 'Strikethrough', false);
        this.underline = checkbox(pane, 'underline', 'Underline', false);
        this.sizeX = spinner(pane, 'sizeX', 'Size X', 0.1, DOUBLE_MAX, 1, 0.1);
        this.sizeY = spinner(pane, 'sizeY', 'Size Y', 0.1, DOUBLE_MAX, 1, 0.1);
        this.positionX = spinner(pane, 'positionX', 'Position X', -DOUBLE_MAX, DOUBLE_MAX, -75, 1);
        this.positionY = spinner(pane, 'positionY', 'Position Y', -DOUBLE_MAX, DOUBLE_MAX, 0, 1);
        this.observe(this.text, this.color, this.strikethrough, this.underline, this.sizeX, this.sizeY, this.positionX, this.positionY);
    }
    getText() { return this.text.value; }
    getColor() { return this.color.value; }
    isStrikethrough() { return this.strikethrough.checked; }
    isUnderline() { return this.underline.checked; }
    getSizeX() { return this.sizeX.numberValue; }
    getSizeY() { return this.sizeY.numberValue; }
    getPositionX() { return this.positionX.numberValue; }
    getPositionY() { return this.positionY.numberValue; }
}
