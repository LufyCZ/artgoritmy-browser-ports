import { ColorStop } from './ColorStop.js';
import { ConvertHsvToRgb, ConvertRgbToHsv, GenerateHsvSpectrum } from './ColorUtilities.js';
import { parseDouble, roundEven, formatFixed } from './Numeric.js';
import { gradientSwatch } from './GradientSwatch.js';

export const cssColor = c => `rgba(${c[0]},${c[1]},${c[2]},${(c[3] ?? 255) / 255})`;
const thumbOffset = value => Number.isFinite(value) ? value * 300 : 0;
const $ = id => document.getElementById(id);
const clamp = v => Math.min(1, Math.max(0, v));
const channels = ['R', 'G', 'B'];

export class GradientEditor {
  constructor(accepted, sliderBehavior) {
    this.accepted = accepted; this.dialog = $('gradientDialog'); this.SelectedStop = null;
    this.paintGradient = gradientSwatch($('editGradient'));
    this.color = [0, 0, 0, 255]; this.hue = 1; this.position = { X: 0, Y: 1 };
    this.channelDrafts = new Set();
    $('hue').style.setProperty('--spectrum', `linear-gradient(to bottom,${GenerateHsvSpectrum().map((c, i) => `${cssColor(c)} ${i === 29 ? 100 : i / 30 * 100}%`).join(',')})`);
    for (const [i, name] of channels.entries()) {
      const row = document.createElement('label'); row.className = 'rgb-row';
      row.append(document.createTextNode(name));
      const slider = document.createElement('input'); slider.type = 'range'; slider.min = '0'; slider.max = '255'; slider.step = 'any'; slider.value = '0'; slider.id = `color${name}`; slider.setAttribute('aria-label', name);
      const text = document.createElement('input'); text.id = `text${name}`; text.value = '0'; text.setAttribute('aria-label', `${name} hodnota`);
      const setChannel = value => {
        const byte = roundEven(value);
        // RangeBase clamps what the slider displays, but the original
        // two-way byte binding can reject the out-of-range attempted value.
        if (byte < 0 || byte > 255) { this.ShowChannel(name, Math.max(0, Math.min(255, byte))); return; }
        const c = this.color.slice(); c[i] = byte || 0;
        if (c[i] !== this.color[i]) this.SetColor(c);
        else this.ShowChannel(name, c[i]);
      };
      slider.addEventListener('input', () => setChannel(Number(slider.value)));
      const commit = () => {
        if (!this.channelDrafts.delete(name)) return;
        try {
          const value = parseDouble(text.value);
          if (!Number.isFinite(value)) throw new Error('Input string was not in a correct format.');
          setChannel(value);
        } catch (error) { text.title = error.message; text.classList.add('invalid'); text.setAttribute('aria-invalid', 'true'); }
      };
      text.addEventListener('input', () => this.channelDrafts.add(name));
      text.addEventListener('blur', commit); text.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); });
      sliderBehavior(slider, 1, 0.1);
      row.append(slider, text); $('rgbControls').append(row);
    }
    $('position').addEventListener('input', e => {
      if (!this.SelectedStop) return;
      const field = e.target;
      try {
        const value = clamp(parseDouble(field.value, true));
        this.SelectedStop.Value = value;
        const formatted = formatFixed(value);
        if (formatted !== field.value) {
          // WPF immediately writes its formatted value back without moving
          // the caret to the end of the replacement text.
          const {selectionStart, selectionEnd, selectionDirection} = field;
          field.value = formatted;
          field.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
        }
        field.classList.remove('invalid');
        field.removeAttribute('aria-invalid');
        this.PaintStops();
      } catch {
        field.classList.add('invalid');
        field.setAttribute('aria-invalid', 'true');
      }
    });
    $('stopTrack').addEventListener('pointerdown', e => {
      e.preventDefault();
      this.SelectedStop = new ColorStop((e.clientX - $('stopTrack').getBoundingClientRect().left) / 300, [0, 0, 255, 255]);
      this.Gradient.push(this.SelectedStop); this.PaintStops(); this.Select(this.SelectedStop);
    });
    for (const id of ['stopTrack', 'thumbs']) $(id).addEventListener('contextmenu', e => e.preventDefault());
    $('hue').addEventListener('input', () => { this.hue = Number($('hue').value); this.CalculateColor(this.position); });
    sliderBehavior($('hue'), 1, .1, .001, true, true);
    const updateShade = e => {
      const box = $('shade').getBoundingClientRect();
      const position = { X: clamp((e.clientX - box.left - 1) / 200), Y: clamp((e.clientY - box.top - 1) / 100) };
      this.CalculateColor(position, e.type === 'pointerdown');
    };
    $('shade').addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      $('shade').setPointerCapture(e.pointerId); updateShade(e);
    });
    $('shade').addEventListener('pointermove', e => { if ($('shade').hasPointerCapture(e.pointerId) && e.buttons & 1) updateShade(e); });
    $('shade').addEventListener('pointerup', e => { if ($('shade').hasPointerCapture(e.pointerId)) $('shade').releasePointerCapture(e.pointerId); });
    $('gradientOK').onclick = () => { this.accepted(this.Gradient.map(s => new ColorStop(s.Value, s.Color.slice()))); this.dialog.close(); };
  }
  Open(gradient) {
    this.Gradient = gradient.map(s => new ColorStop(s.Value, s.Color.slice())); this.SelectedStop = null;
    this.dragging = null;
    this.color = [0, 0, 0, 255]; this.hue = 1; this.position = { X: 0, Y: 1 };
    this.ShowPosition('???');
    for (const name of channels) this.ShowChannel(name, 0);
    this.PaintStops(); this.PaintColor(); this.dialog.showModal();
  }
  Select(stop) {
    this.SelectedStop = stop; this.ShowPosition(formatFixed(stop.Value)); this.SetColor(stop.Color.slice(), false); this.PaintStops();
  }
  ShowPosition(text) {
    const field = $('position');
    field.value = text;
    field.classList.remove('invalid');
    field.removeAttribute('aria-invalid');
  }
  ShowChannel(name, value) {
    const field = $(`text${name}`);
    $(`color${name}`).value = field.value = String(value);
    this.channelDrafts.delete(name);
    field.classList.remove('invalid');
    field.removeAttribute('title');
    field.removeAttribute('aria-invalid');
  }
  SetColor(color, write = true) {
    const previous = this.color;
    this.color = color;
    // A changed channel refreshes its binding. Other channels keep their drafts.
    channels.forEach((name, i) => { if (previous[i] !== color[i]) this.ShowChannel(name, color[i]); });
    if (write && this.SelectedStop) this.SelectedStop.Color = color.slice();
    const hsv = ConvertRgbToHsv(color[0], color[1], color[2]);
    if (color[0] !== color[1] || color[0] !== color[2]) this.hue = Math.max(1, Math.min(360, hsv.H));
    this.position = { X: hsv.S, Y: 1 - hsv.V }; this.PaintColor(); this.PaintStops();
  }
  CalculateColor(position, keepPoint = false) {
    const color = ConvertHsvToRgb(360 - this.hue, position.X, 1 - position.Y); color[3] = this.color[3];
    // The original color-change callback runs before CalculateColor returns.
    const changed = color.some((v, i) => v !== this.color[i]);
    if (changed) this.SetColor(color);
    // A shade click keeps the exact pointer position for the next hue edit.
    // A shade drag normally refreshes its position from the resulting RGB.
    if (keepPoint || !changed) { this.position = position; this.PaintColor(); }
  }
  PaintColor() {
    $('hue').value = String(this.hue);
    $('shade').style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),${cssColor(ConvertHsvToRgb(360 - this.hue, 1, 1))}`;
    $('shadeSelector').style.left = `${this.position.X * 200 - 5}px`; $('shadeSelector').style.top = `${this.position.Y * 100 - 5}px`;
    $('colorSample').style.background = cssColor(this.color);
    $('shade').setAttribute('aria-valuetext', `${this.color.slice(0,3).join(', ')}`);
  }
  PaintStops() {
    this.paintGradient(this.Gradient);
    if (this.dragging) {
      this.dragging.button.style.left = `${thumbOffset(this.dragging.stop.Value)}px`;
      this.dragging.button.querySelector('circle').setAttribute('fill', cssColor(this.dragging.stop.Color));
      return;
    }
    $('thumbs').replaceChildren();
    for (const stop of this.Gradient) {
      const button = document.createElement('button'); button.className = 'stop'; button.style.left = `${thumbOffset(stop.Value)}px`;
      button.setAttribute('aria-label', `Barva ${this.Gradient.indexOf(stop) + 1}`);
      button.innerHTML = `<svg width="20" height="26" viewBox="-10 0 20 26"><path d="M0,0 L6,7.5 A10,9 270 1 1 -6,7.5" fill="${stop === this.SelectedStop ? 'red' : '#ccd'}" stroke="#888"/><circle cx="0" cy="15" r="7" stroke="black" stroke-width=".5"/></svg>`;
      button.querySelector('circle').setAttribute('fill', cssColor(stop.Color));
      button.addEventListener('pointerdown', e => {
        if (this.dragging) return;
        e.preventDefault(); this.Select(stop);
        if (e.button !== 0) return;
        // Select redraws the thumbs: capture the newly drawn button.
        const current = $('thumbs').children[this.Gradient.indexOf(stop)];
        this.dragging = {
          stop, button: current, pointerId: e.pointerId, originX: e.clientX, originY: e.clientY,
          originOffset: thumbOffset(stop.Value), lastX: e.clientX, lastY: e.clientY, removing: false,
        };
        current.setPointerCapture(e.pointerId);
      });
      button.addEventListener('pointermove', e => this.Thumb_DragDelta(e));
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        button.addEventListener(event, e => this.Thumb_DragCompleted(e));
      $('thumbs').append(button);
    }
  }
  Thumb_DragDelta(e) {
    const d = this.dragging;
    if (!d || d.pointerId !== e.pointerId || !(e.buttons & 1) || (d.lastX === e.clientX && d.lastY === e.clientY)) return;
    d.lastX = e.clientX; d.lastY = e.clientY;
    // WPF reports the offset from the mouse-down point in the moving Thumb's
    // local coordinates. Its Y origin is fixed, but its X origin tracks the stop.
    const dx = e.clientX - d.originX - (thumbOffset(d.stop.Value) - d.originOffset);
    const dy = e.clientY - d.originY;
    if (this.Gradient.length > 2) {
      if (Math.abs(dy) > 15) { d.removing = true; d.button.style.opacity = '0'; }
      else if (d.removing) { d.removing = false; d.button.style.opacity = '1'; }
    }
    if (d.removing) return;
    d.stop.Value = clamp(d.stop.Value + dx / 300);
    this.ShowPosition(formatFixed(d.stop.Value)); this.PaintStops();
  }
  Thumb_DragCompleted(e) {
    const d = this.dragging; if (!d || d.pointerId !== e.pointerId) return;
    this.dragging = null;
    if (d.button.hasPointerCapture(e.pointerId)) d.button.releasePointerCapture(e.pointerId);
    if (d.removing) this.Gradient.splice(this.Gradient.indexOf(d.stop), 1);
    this.PaintStops();
  }
}
