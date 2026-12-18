import { f, jint } from './Java.js';

export class Progress {
  constructor(element = null) { this.value = 0; this.element = element; }
  paint() {
    if (!this.element) return;
    this.element.querySelector('span').style.width = `${jint(f(206 * this.value))}px`;
    this.element.querySelector('b').textContent = `${Math.ceil(f(this.value * 100))} %`;
    this.element.style.color = this.value < 0.5 ? 'black' : 'white';
  }
  setValue(value) {
    value = f(value);
    // The original paints the previous value, then assigns the new one.
    if (Math.ceil(f(this.value * 100)) !== Math.ceil(f(value * 100))) this.paint();
    this.value = value;
  }
}
