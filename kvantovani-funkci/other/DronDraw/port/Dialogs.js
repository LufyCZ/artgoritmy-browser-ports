export function modal(title, body, buttons = [{text: 'OK', value: true}], size = null,
    {dismissible = true, escapeDismisses = dismissible, tabOrder = null} = {}) {
    return new Promise(resolve => {
        const dialog = document.createElement('dialog'); dialog.className = 'nativeDialog';
        dialog.setAttribute('aria-label', title);
        const header = document.createElement('header'); header.textContent = title;
        const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Zavřít');
        close.disabled = !dismissible;
        header.append(close); dialog.append(header);
        const content = document.createElement('div'); content.className = 'dialogContent';
        if (typeof body === 'string') { content.textContent = body; content.classList.add('messageText'); }
        else content.append(body);
        if (size) { content.style.width = size[0] + 'px'; content.style.height = size[1] + 'px'; content.classList.add('fixedContent'); }
        dialog.append(content);
        const finish = value => { if (!dialog.open) return; dialog.close(); dialog.remove(); resolve(value); };
        if (buttons.length) {
            const bar = document.createElement('footer');
            for (const b of buttons) {
                const button = document.createElement('button'); button.type = 'button'; button.textContent = b.text;
                if (b.focus) button.autofocus = true;
                button.addEventListener('click', async () => {
                    if (!b.submit) { finish(b.value); return; }
                    const value = await b.submit();
                    if (value !== undefined) finish(value);
                });
                bar.append(button);
            }
            if (!dismissible) bar.addEventListener('keydown', event => {
                if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
                const first = bar.firstElementChild, last = bar.lastElementChild;
                if (event.target !== (event.shiftKey ? first : last)) return;
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            });
            dialog.append(bar);
        }
        close.addEventListener('click', () => finish(false));
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            if (escapeDismisses) finish(false);
        });
        if (tabOrder) {
            close.tabIndex = -1;
            dialog.addEventListener('keydown', event => {
                if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
                const index = tabOrder.indexOf(document.activeElement);
                const direction = event.shiftKey ? -1 : 1;
                const next = index < 0 ? (event.shiftKey ? tabOrder.length - 1 : 0) :
                    (index + direction + tabOrder.length) % tabOrder.length;
                event.preventDefault();
                tabOrder[next].focus();
            });
        }
        dialog.finish = finish;
        document.body.append(dialog); dialog.showModal();
        (tabOrder?.[0] || dialog.querySelector('[autofocus]') || dialog.querySelector('footer button') || close).focus();
    });
}
export function MessageBox(text, title, question = false) {
    if (!question) return modal(title, text);
    return modal(title, text, [{text: 'Ano', value: true}, {text: 'Ne', value: false}], null,
        {dismissible: false});
}
export function ShowException(error) {
    return MessageBox(error.message || String(error), 'Unhandled exception');
}
export function guard(callback) {
    return async (...args) => {
        try { return await callback(...args); }
        catch (e) { await ShowException(e); }
    };
}
