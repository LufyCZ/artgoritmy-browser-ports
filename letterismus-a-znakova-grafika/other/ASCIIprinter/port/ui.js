import { bindFontComboBox } from './font-combo.js';
import { bindCustomText } from './custom-text.js';

const previewPolicy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">`;

// Stand-in for Ui::MainWindow (generated from mainwindow.ui): wires the DOM widgets to the object.
export class Ui {
    constructor() {
        const $ = (id) => document.getElementById(id);
        const self = this;
        this.printButton = $("printButton");
        this.fontComboBox = $("fontComboBox");
        this.inverseCheckBox = $("inverseCheckBox");
        this.grayscaleCheckBox = $("grayscaleCheckBox");
        this.bourke10RadioButton = $("bourke10RadioButton");
        this.bourkeRadioButton = $("bourkeRadioButton");
        this.bargerRadioButton = $("bargerRadioButton");
        this.customRadioButton = $("customRadioButton");
        this.customLabel = $("customLabel");
        this.customText = bindCustomText(this.customLabel);
        const log = $("logBrowser");
        this.logBrowser = {
            insertPlainText(t) { log.appendChild(document.createTextNode(t)); },
            scrollToBottom() { log.scrollTop = log.scrollHeight; },
        };
        const tb = $("textBrowser");
        this.textBrowser = {
            setHtml(h) { tb.srcdoc = previewPolicy + h; },
            setFont(f) {},
        };
        const sb = $("statusBar");
        let cur = "";
        this.statusBar = { showMessage(t) { cur = t; sb.textContent = t; }, currentMessage() { return cur; } };
        const mkAction = (id) => {
            const el = $(id);
            return { set enabled(v) { el.classList.toggle("disabled", !v); }, get enabled() { return !el.classList.contains("disabled"); } };
        };
        this.actionSave_as_HTML = mkAction("actionSave_as_HTML");
        this.actionSave_as_PDF = mkAction("actionSave_as_PDF");
        this.actionOpen = $("actionOpen");
        this.actionSave_as_HTMLEl = $("actionSave_as_HTML");
        this.actionSave_as_PDFEl = $("actionSave_as_PDF");
        this.actionExit = $("actionExit");
        this.exportedNames = new Map();

    }

    setupUi(w) {
        const $ = (id) => document.getElementById(id);
        const ui = this;
        const fileInput = $("fileInput");
        const openDlg = () => {
            ui.printButton.disabled = true; // done first in on_actionOpen_triggered
            fileInput.value = "";
            fileInput.click();
        };
        fileInput.addEventListener("change", () => { w.on_actionOpen_triggered(fileInput.files[0] || null); });
        fileInput.addEventListener("cancel", () => { w.on_actionOpen_triggered(null); });
        this.actionOpen.addEventListener("click", openDlg);
        this.actionSave_as_HTMLEl.addEventListener("click", () => { if (ui.actionSave_as_HTML.enabled) w.on_actionSave_as_HTML_triggered(); });
        this.actionSave_as_PDFEl.addEventListener("click", () => { if (ui.actionSave_as_PDF.enabled) w.on_actionSave_as_PDF_triggered(); });
        this.actionExit.addEventListener("click", () => w.on_actionExit_triggered());
        this.printButton.addEventListener("click", () => w.on_printButton_clicked());
        bindFontComboBox(this.fontComboBox, $("showFonts"), $("fontChoices"), family => w.on_fontComboBox_activated(family));
        this.inverseCheckBox.addEventListener("change", () => w.on_inverseCheckBox_stateChanged(this.inverseCheckBox.checked ? 2 : 0));
        this.bourke10RadioButton.addEventListener("click", () => w.on_bourke10RadioButton_clicked());
        this.bourkeRadioButton.addEventListener("click", () => w.on_bourkeRadioButton_clicked());
        this.bargerRadioButton.addEventListener("click", () => w.on_bargerRadioButton_clicked());
        this.customRadioButton.addEventListener("click", () => w.on_customRadioButton_clicked());
        this.customLabel.addEventListener("change", () => w.on_customLabel_editingFinished());
        this.customLabel.addEventListener("keydown", (e) => { if (e.key === "Enter") w.on_customLabel_editingFinished(); });

        const handleShortcut = (e) => {
            if (!e.ctrlKey || e.altKey || e.shiftKey) return;
            const k = e.key.toLowerCase();
            if (ui.modalOpen && ["o", "s", "p", "q", "r"].includes(k)) {
                e.preventDefault();
                return;
            }
            if (k === "o") { e.preventDefault(); openDlg(); }
            else if (k === "s") { e.preventDefault(); if (ui.actionSave_as_HTML.enabled) w.on_actionSave_as_HTML_triggered(); }
            else if (k === "p") { e.preventDefault(); if (ui.actionSave_as_PDF.enabled) w.on_actionSave_as_PDF_triggered(); }
            else if (k === "q") { e.preventDefault(); w.on_actionExit_triggered(); }
            else if (k === "r") { e.preventDefault(); if (!ui.printButton.disabled) w.on_printButton_clicked(); }
        };
        document.addEventListener("keydown", handleShortcut);

        // A focused preview receives its own key events. Its sandbox still
        // disables scripts while the main window listens in the document.
        const preview = $("textBrowser");
        const bindPreviewShortcuts = () => {
            const previewDocument = preview.contentDocument;
            if (previewDocument?.URL === "about:srcdoc" || previewDocument?.URL === "about:blank") {
                previewDocument.addEventListener("keydown", handleShortcut);
            }
        };
        preview.addEventListener("load", bindPreviewShortcuts);
        bindPreviewShortcuts();
    }

    get modalOpen() {
        return ["msgOverlay", "saveOverlay"].some(id => !document.getElementById(id).hidden);
    }

    showModal(overlay, initialFocus) {
        const app = document.getElementById("window");
        const previousFocus = document.activeElement;
        const previousDialog = previousFocus?.closest("[aria-modal=true]");
        app.inert = true;
        if (previousDialog) previousDialog.inert = true;
        overlay.hidden = false;
        initialFocus.focus();
        return () => {
            // The same filename input is reused for HTML and PDF. Release
            // focus before hiding it so a shortcut can immediately reopen it.
            if (overlay.contains(document.activeElement)) document.activeElement.blur();
            overlay.hidden = true;
            app.inert = this.modalOpen;
            if (previousDialog) previousDialog.inert = false;
            previousFocus?.focus();
        };
    }

    messageBox(title, text) {
        return new Promise((res) => {
            const ov = document.getElementById("msgOverlay");
            document.getElementById("msgTitle").textContent = title;
            document.getElementById("msgText").textContent = text;
            const ok = document.getElementById("msgOk");
            const close = this.showModal(ov, ok);
            ok.onclick = () => { close(); res(); };
            ov.onkeydown = (e) => {
                if (e.key === "Escape") { e.preventDefault(); ok.click(); }
            };
        });
    }

    confirmOverwrite(name) {
        const dialog = document.getElementById("overwriteDialog");
        document.getElementById("overwriteText").textContent = `${name} already exists.\nDo you want to replace it?`;
        dialog.returnValue = "";
        return new Promise(resolve => {
            dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), {once: true});
            dialog.showModal();
        });
    }

    /// QFileDialog::getSaveFileName stand-in; returns "" when cancelled
    getSaveFileName(title, filter, ext) {
        return new Promise((res) => {
            const ov = document.getElementById("saveOverlay");
            const inp = document.getElementById("saveName");
            document.getElementById("saveTitle").textContent = title;
            document.getElementById("saveFilter").textContent = filter;
            inp.value = "";
            const close = this.showModal(ov, inp);
            const done = (v) => { close(); res(v); };
            document.getElementById("saveOk").onclick = async () => {
                const draft = inp.value;
                const quoted = draft.length > 1 && draft.startsWith('"') && draft.endsWith('"');
                let n = (quoted ? draft.slice(1, -1) : draft).replace(/[. ]+$/, "");
                if (n === "") { inp.focus(); return; }
                const leaf = n.split(/[\\/]/).at(-1);
                if (/[<>:"|]/.test(leaf)) {
                    await this.messageBox(title, `${leaf}\nThe file name is not valid.`);
                    inp.focus();
                    return;
                }
                if (/[?*]/.test(leaf)) { inp.focus(); return; }
                // Qt's native dialog tests the typed name before adding the default suffix.
                const existing = this.exportedNames.get(n.toLowerCase());
                if (existing !== undefined) {
                    if (await this.confirmOverwrite(existing)) done(existing);
                    else inp.focus();
                    return;
                }
                if (!/\.[^.\\/]+$/.test(n)) n += "." + ext;
                done(n);
            };
            document.getElementById("saveCancel").onclick = () => done("");
            ov.onkeydown = (e) => {
                if (e.key === "Enter" && e.target === inp) {
                    e.preventDefault();
                    document.getElementById("saveOk").click();
                }
                if (e.key === "Escape") { e.preventDefault(); done(""); }
            };
        });
    }

    download(name, blob) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        this.exportedNames.set(name.toLowerCase(), name);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
}
