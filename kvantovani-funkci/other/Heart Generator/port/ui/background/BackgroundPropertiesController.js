import { Controller, $, grid, colorPicker, checkbox, spinner, slider, INT_MAX } from '../Controls.js';

export class BackgroundPropertiesController extends Controller {
    constructor() {
        super(); const pane = grid($('backgroundPropsPane'));
        this.baseColor = colorPicker(pane, 'baseColor', 'Base color');
        for (const kind of ['circle', 'rectangle']) {
            pane.append(document.createElement('hr'));
            const cap = kind[0].toUpperCase() + kind.slice(1);
            this[`allow${cap}`] = checkbox(pane, `allow${cap}`, `${cap} shape`, kind === 'circle', 'allow');
            this[`${kind}Color`] = colorPicker(pane, `${kind}Color`, 'Color', '#00008b');
            this[`${kind}Count`] = spinner(pane, `${kind}Count`, 'Count', 1, INT_MAX, 50, 10, true);
            this[`${kind}MinSize`] = slider(pane, `${kind}MinSize`, 'Min size', 0, 100, 4, 25, 1);
            this[`${kind}MaxSize`] = slider(pane, `${kind}MaxSize`, 'Max size', 0, 100, 40, 25, 1);
            this.observe(this[`allow${cap}`], this[`${kind}Color`], this[`${kind}Count`], this[`${kind}MinSize`], this[`${kind}MaxSize`]);
            this[`${kind}MinSize`].addEventListener('input', () => this[`${kind}MaxSize`].setBounds(Number(this[`${kind}MinSize`].value), this[`${kind}MaxSize`].max));
            this[`${kind}MaxSize`].addEventListener('input', () => this[`${kind}MinSize`].setBounds(this[`${kind}MinSize`].min, Number(this[`${kind}MaxSize`].value)));
        }
        this.observe(this.baseColor);
    }
    canvasSizeChanged(width, height) {
        const maxSize = this.computeMaxBackgroundObjectSize(width, height);
        this.circleMaxSize.setBounds(this.circleMaxSize.min, maxSize);
        this.rectangleMaxSize.setBounds(this.rectangleMaxSize.min, maxSize);
    }
    getBaseColor() { return this.baseColor.value; }
    getCircleProps() { return this; }
    getRecrangleProps() { return this; }
    isCircleAllowed() { return this.allowCircle.checked; }
    getCircleColor() { return this.circleColor.value; }
    getCircleCount() { return this.circleCount.numberValue; }
    getCircleMinSize() { return Number(this.circleMinSize.value); }
    getCircleMaxSize() { return Number(this.circleMaxSize.value); }
    isRectangleAllowed() { return this.allowRectangle.checked; }
    getRectangleColor() { return this.rectangleColor.value; }
    getRectangleCount() { return this.rectangleCount.numberValue; }
    getRectangleMinSize() { return Number(this.rectangleMinSize.value); }
    getRectangleMaxSize() { return Number(this.rectangleMaxSize.value); }
    computeMaxBackgroundObjectSize(width, height) { return Math.max(width, height) * 0.75; }
}
