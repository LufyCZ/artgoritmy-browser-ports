// WinForms TrackBar with SmallChange 1 and LargeChange 5.
export function bindTrackbar(range) {
    const min = Number(range.min), max = Number(range.max);
    const step = { ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1, PageUp:-5, PageDown:5 };
    const value = () => range.valueAsNumber;
    function setValue(next) {
        const clamped = Math.max(min, Math.min(max, next));
        if (value() === clamped) return;
        range.valueAsNumber = clamped;
        range.dispatchEvent(new Event('input', { bubbles:true }));
    }

    range.addEventListener('keydown', event => {
        const delta = step[event.key];
        if (delta === undefined && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        setValue(event.key === 'Home' ? min : event.key === 'End' ? max : value() + delta);
    });

    let wheelSteps = 0;
    range.addEventListener('wheel', event => {
        if (event.ctrlKey || !event.deltaY) return;
        event.preventDefault();
        const detent = event.deltaMode === 1 ? 3 : event.deltaMode === 2 ? 1 : 100;
        wheelSteps -= event.deltaY * 3 / detent;
        const complete = Math.trunc(wheelSteps);
        wheelSteps -= complete;
        if (complete) setValue(value() + complete);
    }, { passive:false });

    const start = 13, thumbRadius = 5, span = max - min;
    function position(event) {
        const bounds = range.getBoundingClientRect();
        return {
            x: Math.floor(event.clientX - bounds.left),
            y: event.clientY - bounds.top,
            travel: Math.round(bounds.width) - 27
        };
    }
    const thumbCenter = travel => start + Math.round((value() - min) * travel / span);
    const overChannel = ({x, y, travel}) => x > 8 && x < travel + 19 && y >= 1 && y < 20;
    let gesture;
    function page() {
        const {point, direction} = gesture;
        if (overChannel(point) && (point.x - thumbCenter(point.travel)) * direction > thumbRadius) {
            setValue(value() + direction * 5);
        }
    }
    function finish() {
        clearInterval(gesture?.repeat);
        gesture = undefined;
    }

    range.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        range.focus({ preventScroll:true });
        const point = position(event);
        const distance = point.x - thumbCenter(point.travel);
        const onThumb = point.y >= 1 && point.y < 20 && Math.abs(distance) <= thumbRadius;
        if (!onThumb && !overChannel(point)) return;
        range.setPointerCapture(event.pointerId);
        gesture = { id:event.pointerId, point, offset:onThumb ? distance : null, direction:Math.sign(distance) };
        if (!onThumb) {
            page();
            gesture.repeat = setInterval(page, 500);
        }
    });
    range.addEventListener('pointermove', event => {
        if (event.pointerId !== gesture?.id) return;
        const point = gesture.point = position(event);
        if (gesture.offset !== null) {
            setValue(min + Math.round((point.x - gesture.offset - start) * span / point.travel));
        }
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        range.addEventListener(type, event => {
            if (event.pointerId === gesture?.id) finish();
        });
    }
    range.addEventListener('blur', finish);
}
