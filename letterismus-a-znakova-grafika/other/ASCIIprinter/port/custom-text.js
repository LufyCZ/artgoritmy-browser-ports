// A single-line HTML input cannot store CR or LF. Keep each break as
// one space-like separator so selection and native browser Undo still work.
const controls = /[\r\n\u2060\u2028\u2029]/;

function displayText(text) {
    return text.replace(/[\u2060\u2028\u2029]/g, "\u2060$&")
        .replace(/\r\n|\n|\r/g, line => line === "\r" ? "\u2029" : "\u2028");
}

function sourceText(text) {
    return text.replace(/\u2060([\u2060\u2028\u2029])|[\u2028\u2029]/g,
        (line, literal) => literal ?? (line === "\u2029" ? "\r" : "\n"));
}

export function bindCustomText(editor) {
    let inserting = false;
    function insert(text) {
        inserting = true;
        try {
            document.execCommand("insertText", false, displayText(text));
        } finally {
            inserting = false;
        }
    }

    editor.addEventListener("paste", event => {
        const text = event.clipboardData?.getData("text/plain");
        if (!text || !controls.test(text)) return;
        event.preventDefault();
        insert(text);
    });
    editor.addEventListener("beforeinput", event => {
        if (inserting || !event.cancelable || event.inputType !== "insertText" || !event.data ||
            !controls.test(event.data)) return;
        event.preventDefault();
        insert(event.data);
    });
    for (const type of ["copy", "cut"]) editor.addEventListener(type, event => {
        const selection = editor.value.slice(editor.selectionStart, editor.selectionEnd);
        if (!event.clipboardData || !controls.test(selection)) return;
        event.preventDefault();
        event.clipboardData.setData("text/plain", sourceText(selection).replace(/\n/g, "\r\n"));
        if (type === "cut") document.execCommand("delete");
    });
    return () => sourceText(editor.value);
}
