import {makeForm} from './Forms.js';
import {bindRangeTrackPaging} from '../../../../_runtime/swing-track.mjs';

const pageStep = 2;
// The native 281-pixel control gives the thumb 262 pixels of travel at 96 DPI.
const thumbTravelInset = 19;

function bindThumbDrag(track) {
  let drag;
  track.addEventListener('pointerdown', event => {
    // Track paging handles presses outside the thumb before this listener.
    if (event.defaultPrevented || event.pointerType !== 'mouse' || event.button !== 0) return;
    const min = Number(track.min), span = Number(track.max) - min;
    const travel = track.getBoundingClientRect().width - thumbTravelInset;
    const thumbOffset = Math.round((Number(track.value) - min) * travel / span);
    drag = {pointer: event.pointerId, start: event.clientX, thumbOffset, min, span, travel};
    event.preventDefault();
    track.focus({preventScroll: true});
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId || !(event.buttons & 1)) return;
    const {min, span, travel, thumbOffset, start} = drag;
    const previous = track.value;
    track.value = min + Math.round((thumbOffset + event.clientX - start) * span / travel);
    if (track.value !== previous) track.dispatchEvent(new Event('input', {bubbles: true}));
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    track.addEventListener(name, event => { if (drag?.pointer === event.pointerId) drag = undefined; });
  }
}

export class TPreferencesDlg {
  constructor() {
    this.form = makeForm('Preferences', {
      QualityTrackChange: () => this.QualityTrackChange(),
      ModalResult: result => this.Finish(result === 1),
      Close: () => this.Finish(false),
    }, true);
    const {shell, refs} = this.form;
    this.tabOrder = [refs.OKBtn, refs.CancelBtn, refs.QualityTrack];
    this.lastFocus = refs.OKBtn;
    const close = shell.querySelector('.close');
    close.tabIndex = -1;
    close.addEventListener('mousedown', event => event.preventDefault());
    shell.addEventListener('keydown', event => this.KeyDown(event));
    bindRangeTrackPaging(refs.QualityTrack, {trackStep: pageStep});
    bindThumbDrag(refs.QualityTrack);
  }

  KeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const {key, target, shiftKey} = event;
    const {CancelBtn, QualityTrack} = this.form.refs;
    if (key === 'Tab') {
      event.preventDefault();
      const index = this.tabOrder.indexOf(target);
      const length = this.tabOrder.length;
      const next = index < 0 ? (shiftKey ? length - 1 : 0) : (index + (shiftKey ? -1 : 1) + length) % length;
      this.tabOrder[next].focus();
    } else if (key === 'Enter') {
      event.preventDefault();
      this.Finish(target !== CancelBtn);
    } else if (target === QualityTrack) {
      const change = {ArrowUp: -1, ArrowDown: 1, PageUp: -pageStep, PageDown: pageStep}[key];
      if (change === undefined) return;
      event.preventDefault();
      QualityTrack.value = Number(QualityTrack.value) + change;
      this.QualityTrackChange();
    }
  }

  QualityTrackChange() {
    const {QualityLabel, QualityTrack} = this.form.refs;
    QualityLabel.textContent = QualityTrack.value + '%';
  }

  Finish(accepted) {
    const {shell, refs} = this.form;
    if (!shell.open) return;
    if (this.tabOrder.includes(document.activeElement)) this.lastFocus = document.activeElement;
    shell.close();
    this.resolve(accepted ? Number(refs.QualityTrack.value) : null);
  }

  Execute(quality) {
    this.form.refs.QualityTrack.value = quality;
    this.QualityTrackChange();
    return new Promise(resolve => {
      this.resolve = resolve;
      this.form.shell.showModal();
      this.lastFocus.focus();
    });
  }
}
