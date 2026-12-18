import { Controller, $ } from '../Controls.js';
import { HeartEquationsEnum } from '../../renderer/HeartEquationsEnum.js';

export class HeartShapePropertiesController extends Controller {
    constructor() {
        super(); this.allowInvalidation = true;
        const pane = document.createElement('div'); pane.className = 'equations';
        pane.innerHTML = `<label for="listOfEquations">Predefined equations:</label>
          <select id="listOfEquations" aria-label="Select predefined heart shape"></select>
          <div class="parameter"><span>Parameter t:</span><input id="maxParamSize" aria-label="Parameter t:" placeholder='Parameter "t" is counter form 0 to value specified here'></div>
          <label for="equationX">Parametric equation for X:</label><textarea id="equationX" placeholder="Write your parametric equation for X dimension"></textarea>
          <label for="equationY">Parametric equation for Y:</label><textarea id="equationY" placeholder="Write your parametric equation for Y dimension"></textarea>`;
        $('heartShapePropsPane').append(pane);
        for (const id of ['listOfEquations', 'maxParamSize', 'equationX', 'equationY']) this[id] = $(id);
        HeartEquationsEnum.values().forEach((shape, i) => this.listOfEquations.add(new Option(shape.toString(), i)));
        this.listOfEquations.addEventListener('change', () => this.selectEquation());
        this.selectEquation(); this.observe(this.maxParamSize, this.equationX, this.equationY);
    }
    selectEquation() {
        const value = HeartEquationsEnum.values()[this.listOfEquations.selectedIndex];
        this.allowInvalidation = false;
        this.equationX.value = value.getEqX(); this.equationY.value = value.getEqY(); this.maxParamSize.value = value.getParamSize();
        this.allowInvalidation = true; this.invalidated(this);
    }
    invalidated(observable) { if (this.allowInvalidation) super.invalidated(observable); }
    getEquationX() { return this.equationX.value; }
    getEquationY() { return this.equationY.value; }
    getParameterMaxSize() { return this.maxParamSize.value; }
}
