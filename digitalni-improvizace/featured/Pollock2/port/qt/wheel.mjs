// Express DOM motion in Qt's angle units, retaining the DOM direction.
// Chromium exposes the angle directly for a conventional mouse wheel.
export function wheelAngle(deltaMode, delta, legacy) {
  if (!delta) return 0;
  if (Math.sign(legacy) === -Math.sign(delta)) return -legacy;
  const units = deltaMode === 1 ? 40 : deltaMode === 2 ? 120 : 1.2;
  return delta * units;
}

// Qt 4 QAbstractSpinBox steps once per vertical event, regardless of
// angle magnitude. Control changes the number of steps to ten.
export function bindSpinWheel(input, stepBy, element = input, {horizontal = false} = {}) {
  element.addEventListener('wheel', event => {
    const delta = event.deltaY || (horizontal ? event.deltaX : 0);
    if (input.disabled || !delta) return;
    event.preventDefault();
    input.focus({preventScroll: true});
    stepBy(-Math.sign(delta) * (event.ctrlKey ? 10 : 1));
  }, {passive: false});
}
