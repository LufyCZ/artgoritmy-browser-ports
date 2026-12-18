export function bindSpinnerButton(button, field, step) {
  const direction = Number(button.dataset.step);
  const timerTick = 1000 / 64; // Measured resolution of the Windows reference timer.
  let pointer, timer, inside = false;
  function pause() {
    clearTimeout(timer);
    inside = false;
  }
  function finish() {
    pause();
    pointer = undefined;
  }
  function repeat(delay) {
    timer = setTimeout(() => {
      if (!inside || field.disabled) return finish();
      step(direction);
      repeat(Math.floor(delay * 7 / 10));
    }, Math.max(timerTick, Math.ceil(delay / timerTick) * timerTick));
  }
  function resume() {
    inside = true;
    repeat(500);
  }
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || pointer !== undefined) return;
    event.preventDefault();
    field.focus();
    pointer = event.pointerId;
    button.setPointerCapture(pointer);
    step(direction);
    resume();
  });
  button.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const r = button.getBoundingClientRect();
    const over = event.clientX >= r.left && event.clientX < r.right &&
      event.clientY >= r.top && event.clientY < r.bottom;
    if (over && !inside) resume();
    else if (!over && inside) pause();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      if (event.pointerId === pointer) finish();
    });
  }
  field.addEventListener('blur', finish);
  button.addEventListener('click', event => {
    if (event.detail !== 0) return; // Real pointer input already stepped on press.
    field.focus();
    step(direction);
  });
}

// WinForms NumericUpDown keeps the edit text separately from its bounded
// decimal value. The renderer's C# int cast happens after validation.
export function bindUpDown(container, min, max, initial, {onValue = () => {}} = {}) {
  const field = container.querySelector('input');
  const clamp = number => Math.max(min, Math.min(max, number));
  let value = initial, wheel = 0, dirty = false;
  function show() {
    field.setAttribute('aria-valuenow', String(value));
    const text = String(Math.round(value));
    if (field.value !== text) {
      field.value = text;
      field.setSelectionRange(0, 0);
    }
  }
  function update(next) {
    const previous = value;
    value = clamp(next);
    show();
    if (previous !== value) onValue(value);
  }
  function commit() {
    if (!dirty) return;
    dirty = false;
    const draft = field.value.trim();
    if (!draft || draft === '-') return;
    if (/^[+-]?(?:\d+(?:,\d+)*(?:\.\d*)?|\.\d+)$/.test(draft)) {
      const parsed = Number(draft.replaceAll(',', ''));
      if (Number.isFinite(parsed)) return update(parsed);
    }
    show();
  }
  function step(steps) {
    commit();
    update(value + steps);
  }
  field.addEventListener('beforeinput', event => {
    if (event.inputType === 'insertText' && event.data && /[^\d.,-]/.test(event.data))
      event.preventDefault();
  });
  field.addEventListener('input', () => { dirty = true; });
  field.addEventListener('blur', commit);
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter') commit();
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown')
      step(event.key === 'ArrowUp' ? 1 : -1);
    else return;
    event.preventDefault();
  });
  for (const button of container.querySelectorAll('button'))
    bindSpinnerButton(button, field, step);
  container.addEventListener('wheel', event => {
    if (field.disabled || event.ctrlKey) return;
    event.preventDefault();
    const detent = event.deltaMode === 1 ? 3 : event.deltaMode === 2 ? 1 : 100;
    // At three steps per Windows detent, the control consumes 40 wheel
    // units for each step and retains the fractional remainder.
    wheel -= event.deltaY * (120 / detent);
    const steps = Math.trunc(wheel / 40);
    if (steps) {
      wheel -= steps * 40;
      step(steps);
    }
  }, { passive: false });
  return {
    integer() { commit(); return Math.trunc(value); },
    set(next) { dirty = false; value = clamp(next); show(); },
  };
}
