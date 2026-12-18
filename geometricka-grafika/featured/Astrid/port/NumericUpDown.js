// The app uses Decimal for spinner values, division, and status text, then casts to Int32.
const maxDecimal = (1n << 96n) - 1n;
const pow10 = n => 10n ** BigInt(n);
function roundEven(n, d) {
  const q = n / d, r = n % d;
  return q + (r * 2n > d || (r * 2n === d && q % 2n !== 0n) ? 1n : 0n);
}
function fit(coefficient, scale) {
  const negative = coefficient < 0n, magnitude = negative ? -coefficient : coefficient;
  for (let removed = Math.max(0, scale - 28); removed <= scale; removed++) {
    const value = roundEven(magnitude, pow10(removed));
    if (value <= maxDecimal) return {coefficient: negative ? -value : value, scale: scale - removed};
  }
  throw Error('Value was either too large or too small for a Decimal.');
}
export const decimalSeparator = new Intl.NumberFormat().formatToParts(1.1).find(p => p.type === 'decimal').value;
const groupSeparator = new Intl.NumberFormat().formatToParts(1000).find(p => p.type === 'group')?.value;
export function parseDecimal(text, separator = '.', group = ',') {
  text = text.trim();
  if (group) text = text.split(group).join('');
  if (separator !== '.') text = text.replace(separator, '.');
  // NumberStyles.Number permits a leading or trailing sign, but no exponent.
  const match = /^([+-]?)(\d+(?:\.\d*)?|\.\d+)([+-]?)$/.exec(text);
  if (!match || match[1] && match[3]) throw Error('Input string was not in a correct format.');
  const sign = match[1] || match[3], parts = match[2].split('.');
  return fit(BigInt((sign === '-' ? '-' : '') + (parts[0] || '0') + (parts[1] || '')), (parts[1] || '').length);
}
export function decimalInt(value) { return Number(value.coefficient / pow10(value.scale)); }
export function decimalText(value, separator = '.') {
  const negative = value.coefficient < 0n, digits = (negative ? -value.coefficient : value.coefficient).toString().padStart(value.scale + 1, '0');
  return (negative ? '-' : '') + (value.scale ? digits.slice(0, -value.scale) + separator + digits.slice(-value.scale) : digits);
}
export function decimalProduct(value, factor) { return fit(value.coefficient * BigInt(factor), value.scale); }
export function decimalQuotientInt(numerator, denominator) {
  const n = BigInt(numerator) * pow10(denominator.scale), d = denominator.coefficient;
  for (let scale = 28; scale >= 0; scale--) {
    const coefficient = roundEven(n * pow10(scale), d);
    if (coefficient <= maxDecimal) return Number(coefficient / pow10(scale));
  }
  throw Error('Value was either too large or too small for a Decimal.');
}
export function numericValue(input) { return input.astridNumeric?.value ?? parseDecimal(input.value); }

// WinForms keeps the fractional Value even after DecimalPlaces=0 rounds its displayed text.
export class NumericUpDown {
  constructor(input, changed) {
    this.input = input; this.changed = changed; this.value = parseDecimal(input.value);
    input.astridNumeric = this; input.type = 'text'; input.inputMode = 'decimal'; input.setAttribute('role', 'spinbutton');
    input.maxLength = 32767;
    input.setAttribute('aria-valuemin', input.min); input.setAttribute('aria-valuemax', input.max);
    input.addEventListener('input', () => { this.edited = true; });
    input.addEventListener('beforeinput', e => {
      if (e.inputType === 'insertText' && e.data && [...e.data].some(c => !('0123456789+-' + decimalSeparator + (groupSeparator || '')).includes(c))) e.preventDefault();
    });
    input.addEventListener('change', () => this.commit());
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' || ['ArrowUp', 'ArrowDown'].includes(e.key) && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
        e.preventDefault(); this.commit(); if (e.key !== 'Enter') this.step(e.key === 'ArrowUp' ? 1 : -1);
      }
    });
    input.addEventListener('wheel', e => {
      if (e.shiftKey || e.altKey || e.buttons) return;
      e.preventDefault(); this.commit();
      // shortcut: Windows' wheel-line preference is private, use its default three lines per notch.
      this.wheelDelta = (this.wheelDelta || 0) + (e.wheelDelta ?? -e.deltaY * (e.deltaMode === 1 ? 40 : 1));
      const bands = Math.trunc(Math.fround(3 * Math.fround(this.wheelDelta / 120)));
      for (let i = 0; i < Math.abs(bands); i++) this.step(Math.sign(bands));
      this.wheelDelta -= Math.trunc(Math.fround(bands * Math.fround(120 / 3)));
    }, {passive: false});
    const style = getComputedStyle(input), spin = document.createElement('span');
    spin.className = 'numeric-spin'; spin.id = input.id + 'Spin'; spin.hidden = input.hidden;
    spin.style.left = `calc(${style.left} + ${style.width} - 14px)`; spin.style.top = style.top;
    for (const [direction, label] of [[1, '▲'], [-1, '▼']]) {
      const button = document.createElement('button'); button.type = 'button'; button.tabIndex = -1;
      button.textContent = label; button.setAttribute('aria-label', direction > 0 ? 'Up' : 'Down');
      let repeat, delay;
      const stop = () => { clearTimeout(delay); clearInterval(repeat); };
      button.onpointerdown = e => {
        e.preventDefault(); button.setPointerCapture(e.pointerId); input.focus(); this.commit(); this.step(direction);
        delay = setTimeout(() => { repeat = setInterval(() => this.step(direction), 50); }, 500);
      };
      button.onpointerup = stop; button.onpointercancel = stop; button.onlostpointercapture = stop;
      spin.append(button);
    }
    input.after(spin); this.render();
  }
  set(value) { this.value = value; this.render(); }
  clamp(value) {
    const unit = pow10(value.scale);
    if (value.coefficient < BigInt(this.input.min) * unit) return parseDecimal(this.input.min);
    if (value.coefficient > BigInt(this.input.max) * unit) return parseDecimal(this.input.max);
    return value;
  }
  commit() {
    const previous = this.value;
    if (this.edited || this.input.value !== this.display) {
      try { this.value = this.clamp(parseDecimal(this.input.value, decimalSeparator, groupSeparator)); }
      catch { /* NumericUpDown.ParseEditText retains its previous Value on invalid input. */ }
    }
    this.render();
    if (previous.coefficient * pow10(this.value.scale) !== this.value.coefficient * pow10(previous.scale)) this.changed?.();
  }
  step(direction) {
    const previous = this.value;
    this.value = this.clamp(fit(previous.coefficient + BigInt(direction) * pow10(previous.scale), previous.scale));
    this.render(); this.changed?.();
  }
  render() {
    const unit = pow10(this.value.scale);
    // .NET Framework's numeric formatting rounds midpoint digits away from zero.
    this.display = ((this.value.coefficient + unit / 2n) / unit).toString();
    this.input.value = this.display; this.input.setAttribute('aria-valuenow', decimalText(this.value));
    this.edited = false;
  }
}
