import { Controller, $, grid, checkbox, colorPicker, spinner, slider, DOUBLE_MAX } from '../Controls.js';

export class HeartEffectsPropertiesController extends Controller {
    constructor() {
        super(); const pane = grid($('heartEffectsPropsPane'));
        this.allowDropShadow = checkbox(pane, 'allowDropShadow', 'Drop shadow', true, 'allow');
        this.dropShadowRadius = slider(pane, 'dropShadowRadius', 'Radius', 0, 127, 50);
        this.dropShadowOffsetX = spinner(pane, 'dropShadowOffsetX', 'Offset X', -DOUBLE_MAX, DOUBLE_MAX, 15, 1);
        this.dropShadowOffsetY = spinner(pane, 'dropShadowOffsetY', 'Offset Y', -DOUBLE_MAX, DOUBLE_MAX, 15, 1);
        this.dropShadowSpread = slider(pane, 'dropShadowSpread', 'Spread', 0, 1, 0.1, 0.25, 0.1);
        this.dropShadowColor = colorPicker(pane, 'dropShadowColor', 'Color', '#000000');
        pane.append(document.createElement('hr'));
        this.allowBloom = checkbox(pane, 'allowBloom', 'Bloom', false, 'allow');
        this.bloomThreshold = slider(pane, 'bloomThreshold', 'Threshold', 0, 1, 0.1, 0.25, 0.1);
        this.observe(this.allowDropShadow, this.dropShadowRadius, this.dropShadowOffsetX, this.dropShadowOffsetY, this.dropShadowSpread, this.dropShadowColor, this.allowBloom, this.bloomThreshold);
    }
    getEffects() {
        const effects = [];
        if (this.allowDropShadow.checked) effects.push(this.getDropShadowEffect());
        if (this.allowBloom.checked) effects.push({ type: 'Bloom', threshold: Number(this.bloomThreshold.value) });
        return effects;
    }
    getDropShadowEffect() {
        return { type: 'DropShadow', blurType: 'THREE_PASS_BOX', offsetX: this.dropShadowOffsetX.numberValue,
            offsetY: this.dropShadowOffsetY.numberValue, radius: Number(this.dropShadowRadius.value),
            spread: Number(this.dropShadowSpread.value), color: this.dropShadowColor.value };
    }
}
