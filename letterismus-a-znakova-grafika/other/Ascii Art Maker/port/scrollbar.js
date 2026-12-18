const pageSize = 10;
const wheelNotch = 120;

export function bindScrollbar(bar, onScroll) {
    const horizontal = bar.getAttribute('aria-orientation') === 'horizontal';
    const track = bar.querySelector('.sb-track');
    const thumb = bar.querySelector('.sb-thumb');
    const position = e => horizontal ? e.clientX : e.clientY;
    const start = rect => horizontal ? rect.left : rect.top;
    const length = rect => horizontal ? rect.width : rect.height;
    const contains = (rect, point) => point.x >= rect.left && point.x < rect.right &&
        point.y >= rect.top && point.y < rect.bottom;
    const pointAt = e => ({x: e.clientX, y: e.clientY});
    let maximum = 0, value = 0, enabled = false;
    let drag = null, pressed = null, repeatStart, repeat, wheelDelta = 0;
    const limit = () => Math.max(0, maximum - pageSize + 1);

    function render() {
        const trackSize = length(track.getBoundingClientRect());
        const thumbSize = Math.min(trackSize, Math.max(8, Math.round(trackSize * pageSize / (maximum + 1))));
        const thumbValue = Math.min(value, limit());
        const offset = limit() ? Math.round((trackSize - thumbSize) * thumbValue / limit()) : 0;
        thumb.style[horizontal ? 'width' : 'height'] = thumbSize + 'px';
        thumb.style[horizontal ? 'left' : 'top'] = offset + 'px';
        bar.setAttribute('aria-valuenow', thumbValue);
    }

    function setValue(next) {
        if (next === value) return;
        value = next;
        render();
        onScroll(value);
    }

    function scrollBy(amount) {
        setValue(amount < 0 ? Math.max(0, value + amount) : Math.min(limit(), value + amount));
    }

    function stopPointer() {
        drag = null;
        pressed = null;
        clearTimeout(repeatStart);
        clearInterval(repeat);
    }

    bar.addEventListener('pointerdown', e => {
        if (!enabled || !limit() || e.button !== 0) return;
        e.preventDefault();
        bar.setPointerCapture(e.pointerId);
        const cursor = position(e);
        if (e.target === thumb) {
            drag = cursor - start(thumb.getBoundingClientRect());
            return;
        }
        const arrow = e.target.closest('[data-step]');
        const initialThumb = thumb.getBoundingClientRect();
        const direction = arrow ? Number(arrow.dataset.step) : cursor < start(initialThumb) ? -1 : 1;
        pressed = pointAt(e);
        const step = () => {
            if (!pressed || !contains((arrow || track).getBoundingClientRect(), pressed)) return;
            if (arrow) { scrollBy(direction); return; }
            const bounds = thumb.getBoundingClientRect();
            const at = horizontal ? pressed.x : pressed.y;
            const stillOnSide = direction < 0 ? at < start(bounds) : at >= start(bounds) + length(bounds);
            if (stillOnSide) scrollBy(direction * pageSize);
        };
        step();
        repeatStart = setTimeout(() => { repeat = setInterval(step, 50); }, 400);
    });

    bar.addEventListener('pointermove', e => {
        if (pressed) pressed = pointAt(e);
        if (drag === null) return;
        const bounds = track.getBoundingClientRect();
        const travel = length(bounds) - length(thumb.getBoundingClientRect());
        if (travel > 0) {
            const next = Math.round((position(e) - start(bounds) - drag) * limit() / travel);
            setValue(Math.max(0, Math.min(next, limit())));
        }
    });
    bar.addEventListener('lostpointercapture', stopPointer);

    bar.addEventListener('keydown', e => {
        if (!enabled || !limit()) return;
        const steps = {
            PageUp: -pageSize, PageDown: pageSize,
            [horizontal ? 'ArrowLeft' : 'ArrowUp']: -1,
            [horizontal ? 'ArrowRight' : 'ArrowDown']: 1,
        };
        if (e.key === 'Home') setValue(0);
        else if (e.key === 'End') setValue(limit());
        else if (Object.hasOwn(steps, e.key)) scrollBy(steps[e.key]);
        else return;
        e.preventDefault();
    });
    bar.addEventListener('wheel', e => {
        if (!enabled || !e.deltaY) return;
        // A routed vertical wheel moves either scrollbar by one small
        // increment per notch. Keep the fractional remainder per control.
        const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? wheelNotch : 1;
        wheelDelta += e.deltaY * unit;
        const steps = Math.trunc(wheelDelta / wheelNotch);
        wheelDelta -= steps * wheelNotch;
        e.preventDefault();
        if (steps) scrollBy(steps);
    }, { passive: false });

    return overflow => {
        enabled = overflow > 0;
        bar.tabIndex = enabled ? 0 : -1;
        bar.setAttribute('aria-disabled', !enabled);
        if (enabled) {
            // WinForms clamps Value to Maximum when the image shrinks.
            // The native thumb is further constrained by the page size.
            maximum = overflow;
            setValue(Math.min(value, maximum));
        } else {
            stopPointer();
        }
        bar.setAttribute('aria-valuemax', limit());
        render();
    };
}
