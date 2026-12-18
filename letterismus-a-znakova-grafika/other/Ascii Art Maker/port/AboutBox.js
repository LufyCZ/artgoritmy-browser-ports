// The original AboutBox is opened with Form.Show(), with a fresh form on every click.
export class AboutBox {
    #sequence = 0;
    #front = 50;
    #main = document.getElementById('Form1');

    Show() {
        const template = document.getElementById('aboutTemplate');
        const box = template.content.firstElementChild.cloneNode(true);
        const title = box.querySelector('.about-title');
        const ok = box.querySelector('.about-ok');
        const minimize = box.querySelector('.about-minimize');
        const maximize = box.querySelector('.about-maximize');
        const close = box.querySelector('.about-close');
        const shift = (this.#sequence++ % 8) * 24;
        const setPosition = (left, top) => Object.assign(box.style, {left: left + 'px', top: top + 'px'});
        setPosition(Math.min(72 + shift, Math.max(0, innerWidth - 327)),
            Math.min(128 + shift, Math.max(0, innerHeight - 238)));
        const raise = () => { box.style.zIndex = ++this.#front; };
        const dismiss = () => {
            box.remove();
            this.#main.focus({preventScroll: true});
            if (!document.querySelector('.about-window')) this.#sequence = 0;
        };
        const toggleMinimize = () => {
            const collapsed = box.toggleAttribute('data-minimized');
            minimize.setAttribute('aria-label', collapsed ? 'Restore minimized window' : 'Minimize');
            minimize.textContent = collapsed ? '▢' : '−';
            if (!collapsed) ok.focus({preventScroll: true});
        };
        const toggleMaximize = () => {
            if (box.hasAttribute('data-minimized')) toggleMinimize();
            const expanded = box.toggleAttribute('data-maximized');
            maximize.setAttribute('aria-label', expanded ? 'Restore window size' : 'Maximize');
            maximize.textContent = expanded ? '❐' : '□';
        };
        ok.onclick = close.onclick = dismiss;
        minimize.onclick = toggleMinimize;
        maximize.onclick = toggleMaximize;
        box.addEventListener('pointerdown', raise);
        box.addEventListener('focusin', raise);
        let drag;
        title.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.target.closest('button')) return;
            event.preventDefault();
            if (!box.hasAttribute('data-minimized')) ok.focus({preventScroll: true});
            if (box.hasAttribute('data-maximized') && !box.hasAttribute('data-minimized')) return;
            const {left, top} = box.getBoundingClientRect();
            drag = {x: event.clientX - left, y: event.clientY - top};
            title.setPointerCapture(event.pointerId);
        });
        title.addEventListener('pointermove', event => {
            if (!drag) return;
            setPosition(Math.max(0, Math.min(event.clientX - drag.x, innerWidth - 60)),
                Math.max(0, Math.min(event.clientY - drag.y, innerHeight - 30)));
        });
        title.addEventListener('lostpointercapture', () => { drag = null; });
        title.addEventListener('dblclick', event => {
            if (!event.target.closest('button')) toggleMaximize();
        });
        document.body.append(box);
        ok.focus({preventScroll: true});
    }
}
