// Port of mainwindow.cpp / mainwindow.h
import { qGray, argDouble, cssFont, QFontMetrics, measuredDensityRank } from "./qt.js";
import { makePdf } from "./pdf.js";
import { decodeImage } from "./image.js";

const yieldToUi = () => new Promise((res) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => res();
    ch.port2.postMessage(0);
});

export class MainWindow {
    constructor(ui) {
        this.ui = ui;

        this.image = null;       // {width,height,data} ; width 0 == null QImage
        this.imageFileName = "";
        // The original sorts the initial 10 glyphs with its Windows
        // application font before switching printFont to Courier. Captured
        // from the native startup-density export, in grayscale-bin order.
        this.charMap = "@%#=+*:-. ";
        this.stringValue = "";
        this.printed = null;
        this.inverse = ui.inverseCheckBox.checked;

        this.printFont = { family: "Courier", bold: true, pointSize: 8 }; // QFont("Courier", 8, 600)
        const metric = new QFontMetrics(this.printFont);
        ui.fontComboBox.value = "Courier";

        this.horizontalStep = metric.maxWidth(); //10;
        this.verticalStep = metric.lineSpacing(); //14;
        this.linesToDo = 0;
        this.columnsToDo = 0;
        ui.setupUi(this);
    }

    on_actionExit_triggered() {
        window.close();
    }

    /// file: File object chosen by the user (null when the dialog was cancelled)
    async on_actionOpen_triggered(file) {
        const ui = this.ui;
        ui.printButton.disabled = true;
        const fileName = file ? file.name : "";
        if (fileName !== "") {
            this.image = await this.loadImage(file);
            if (this.image.width === 0) {
                ui.messageBox("Image Viewer", `Cannot load ${fileName}.`);
                return;
            }
            this.imageFileName = fileName;
            if (this.verticalStep === 0 || this.horizontalStep === 0) { // original: division by zero (crash)
                ui.messageBox("Image Viewer", "Division by zero (steps are 0).");
                return;
            }
            this.linesToDo = Math.floor(this.image.height / this.verticalStep);
            this.columnsToDo = Math.floor(this.image.width / this.horizontalStep);
            ui.statusBar.showMessage(`"${fileName}" loaded (${this.linesToDo} lines, ${this.columnsToDo} columns)`);
            ui.logBrowser.insertPlainText(ui.statusBar.currentMessage() + "\n");
            this.scrollLog();
            ui.printButton.disabled = false;
        }
    }

    /// QImage(fileName): returns {width,height,data(RGBA)}; width 0 if it cannot be loaded
    async loadImage(file) {
        try {
            return await decodeImage(file);
        } catch {
            return { width: 0, height: 0, data: null };
        }
    }

    async printToASCII() {
        const ui = this.ui;
        if (this.image === null) {
            return;
        }
        const imageWidth = this.image.width;
        const imageHeight = this.image.height;
        const horizontalStep = this.horizontalStep, verticalStep = this.verticalStep;
        const inverse = this.inverse;
        if (horizontalStep === 0 || verticalStep === 0) { // original: division by zero / endless loop
            ui.messageBox("ASCIIprinter", "Division by zero (steps are 0).");
            return;
        }
        this.linesToDo = Math.floor(imageHeight / verticalStep);
        this.columnsToDo = Math.floor(imageWidth / horizontalStep);
        let linesProcessed = 1;

        let grayValue = 0;
        const pixelsPerBlock = horizontalStep * verticalStep;
        let charValue;
        let redValue = 0, greenValue = 0, blueValue = 0;
        const data = this.image.data;

        // uint wrap-around of (imageHeight-verticalStep): original would run ~2^32 iterations
        if (imageHeight < verticalStep || imageWidth < horizontalStep) {
            ui.messageBox("ASCIIprinter", "Image is smaller than one character cell (unsigned underflow in the original).");
            return;
        }

        const t0 = performance.now();

        const family = this.printFont.family;
        const sv = [];
        sv.push("<body ");
        if (inverse) {
            sv.push("style=\"background-color: rgb(0, 0, 0); color: rgb(255,255,255);\"");
        } else {
            sv.push("style=\"background-color: rgb(255, 255, 255); color: rgb(0,0,0);\"");
        }
        sv.push(">\n  <table border=\"0\" width=\"" + imageWidth + "\" cellspacing=\"0\" cellpadding=\"0\" style=\"font-family: '" + family + "'; margin-top:0px; margin-bottom:0px; margin-left:0px; margin-right:0px; text-indent:0px; font-size:8pt; font-weight:600;\">\n");
        const gray = ui.grayscaleCheckBox.checked;
        const cells = [];
        for (let y = 0; y < imageHeight - verticalStep; y += verticalStep) {
            sv.push("    <tr>\n");
            const row = [];
            for (let x = 0; x < imageWidth - horizontalStep; x += horizontalStep) {
                /// cumulate values of pixels through each block
                for (let verticalOffset = 0; verticalOffset < verticalStep; ++verticalOffset) {
                    for (let horizontalOffset = 0; horizontalOffset < horizontalStep; ++horizontalOffset) {
                        /// get color value of pixel
                        const p = ((y + verticalOffset) * imageWidth + (x + horizontalOffset)) * 4;
                        /// add to cumulative values
                        redValue += data[p];
                        greenValue += data[p + 1];
                        blueValue += data[p + 2];
                    }
                }
                /// normalize cumulative values
                redValue = Math.floor(redValue / pixelsPerBlock);
                greenValue = Math.floor(greenValue / pixelsPerBlock);
                blueValue = Math.floor(blueValue / pixelsPerBlock);
                grayValue = qGray(redValue, greenValue, blueValue);

                charValue = this.getMappedChar(grayValue);
                sv.push("      <td width=\"" + horizontalStep + "\"");
                if (gray) {
                    sv.push(">");
                } else {
                    sv.push(" style=\"color: rgb(" + redValue + ", " + greenValue + ", " + blueValue + ");\">");
                }
                if (charValue === " ") {
                    sv.push("&nbsp;");
                } else {
                    sv.push(charValue);
                }
                sv.push("</td>\n");
                // QTextDocument leaves raw '<' and collapsible white space blank.
                // Ordinary spaces have already been written as &nbsp; in the HTML.
                const renderedChar = "<\t\r\n".includes(charValue) ? "" : charValue === " " ? "\u00a0" : charValue;
                row.push({ ch: renderedChar, r: redValue, g: greenValue, b: blueValue });
                redValue = greenValue = blueValue = 0;
            }
            cells.push(row);
            sv.push("    </tr>\n");
            ui.statusBar.showMessage(`${linesProcessed++} of ${this.linesToDo} lines processed`);

            /// process application events so GUI doesn't hang
            await yieldToUi();
        }
        sv.push("  </table>\n</body>\n");
        this.stringValue = sv.join("");
        this.printed = { cells, horizontalStep, verticalStep, inverse, gray, family };
        ui.statusBar.showMessage("> generating");
        ui.logBrowser.insertPlainText(ui.statusBar.currentMessage());
        this.scrollLog();

        ui.textBrowser.setHtml(this.stringValue.replaceAll("><</td>", ">&nbsp;</td>"));
        ui.textBrowser.setFont(this.printFont);
        ui.logBrowser.insertPlainText("\t\ttook " + argDouble(Math.floor(performance.now() - t0) / 1000) + "s\n");
        this.scrollLog();

        /// enable "Save as ..." buttons
        ui.actionSave_as_HTML.enabled = true;
        ui.actionSave_as_PDF.enabled = true;
    }

    getMappedChar(value) {
        let index;
        const len = this.charMap.length;
        if (len === 0) {
            return " ";
        }
        if (this.inverse) {
            index = len - 1 - value / (256.0 / len);
        } else {
            index = value / (256.0 / len);
        }
        index = Math.trunc(index) >>> 0; // double -> uint
        return this.charMap.charAt(index);
    }

    scrollLog() {
        const sb = this.ui.logBrowser;
        sb.scrollToBottom();
    }

    checkCharacterDensity() {
        const measured = this.charMap.split("").map(ch => ({
            ch, rank: measuredDensityRank(this.printFont, ch),
        }));
        if (measured.every(({rank}) => rank !== undefined)) {
            this.charMap = measured.sort((a,b) => a.rank - b.rank).map(({ch}) => ch).join("");
            return;
        }
        const charImage = document.createElement("canvas");
        charImage.width = 50; charImage.height = 50;
        const painter = charImage.getContext("2d", { willReadFrequently: true });
        let newCharMap = "";

        painter.fillStyle = "#fff";
        painter.font = cssFont(this.printFont.family, this.printFont.bold, this.printFont.pointSize);
        painter.textBaseline = "alphabetic";

        let density = 0;
        const densities = new Array(this.charMap.length).fill(0);

        for (let i = 0; i < this.charMap.length; ++i) {
            /// draw black background in the rectangle
            painter.fillStyle = "#000";
            painter.fillRect(0, 0, 50, 50);
            /// draw given character
            painter.fillStyle = "#fff";
            painter.fillText(this.charMap.charAt(i), 10, 25);
            /// count density of drawn character
            const d = painter.getImageData(0, 0, 50, 50).data;
            for (let p = 0; p < d.length; p += 4) {
                density = (density + qGray(d[p], d[p + 1], d[p + 2])) >>> 0;
            }
            densities[i] = density;
            density = 0;
        }

        let max, maxIndex;
        /// rearange characters by their density
        while (densities.length > 0) {
            /// get maximum density
            max = maxIndex = 0;
            for (let i = 0; i < densities.length; ++i) {
                if (densities[i] > max) {
                    max = densities[i];
                    maxIndex = i;
                }
            }
            newCharMap += this.charMap.charAt(maxIndex);
            this.charMap = this.charMap.slice(0, maxIndex) + this.charMap.slice(maxIndex + 1);
            densities.splice(maxIndex, 1);
        }

        this.charMap = newCharMap;
    }

    adjustSteps() {
        const metric = new QFontMetrics(this.printFont);

        this.horizontalStep = 0;
        /// get maximal width of the widest character used
        for (let i = 0; i < this.charMap.length; ++i) {
            if (metric.width(this.charMap.charAt(i)) > this.horizontalStep) {
                this.horizontalStep = metric.width(this.charMap.charAt(i));
            }
        }
        this.verticalStep = metric.lineSpacing();
    }

    async on_printButton_clicked() {
        const t0 = performance.now();

        await this.printToASCII();

        const ui = this.ui;
        ui.statusBar.showMessage("printing\t\ttook " + argDouble(Math.floor(performance.now() - t0) / 1000) + "s");
        ui.logBrowser.insertPlainText(ui.statusBar.currentMessage() + "\n");
        this.scrollLog();
    }

    on_fontComboBox_activated(arg1) {
        this.printFont = { family: arg1, bold: true, pointSize: 8 };
        this.checkCharacterDensity();
        this.adjustSteps();
    }

    on_inverseCheckBox_stateChanged(arg1) {
        this.inverse = this.ui.inverseCheckBox.checked;
    }

    on_bourke10RadioButton_clicked() {
        this.charMap = "@%#*+=-:. ";
        this.checkCharacterDensity();
        this.adjustSteps();
        this.ui.customLabel.disabled = true;
    }

    on_bourkeRadioButton_clicked() {
        this.charMap = "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ";
        this.checkCharacterDensity();
        this.adjustSteps();
        this.ui.customLabel.disabled = true;
    }

    on_bargerRadioButton_clicked() {
        this.charMap = "@#$%&8BMW*mwqpdbkhaoQ0OZXYUJCLtfjzxnuvcr][}{1)(|\\/?Il!i><+_-~;\":^,`'. ";
        this.checkCharacterDensity();
        this.adjustSteps();
        this.ui.customLabel.disabled = true;
    }

    on_customRadioButton_clicked() {
        this.ui.customLabel.disabled = false;
        this.charMap = this.ui.customText();
        this.checkCharacterDensity();
        this.adjustSteps();
    }

    on_customLabel_editingFinished() {
        this.on_customRadioButton_clicked();
    }

    async on_actionSave_as_HTML_triggered() {
        const ui = this.ui;
        const fileName = await ui.getSaveFileName("Save as HTML", "html code (*.html)", "html");
        if (fileName !== "") {
            const t0 = performance.now();

            ui.statusBar.showMessage("saving ... html");
            ui.logBrowser.insertPlainText(ui.statusBar.currentMessage());
            this.scrollLog();

            // file.write(stringValue.toStdString().c_str()): UTF-8, cut at first NUL
            let s = this.stringValue;
            const nul = s.indexOf("\0");
            if (nul >= 0) s = s.slice(0, nul);
            ui.download(fileName, new Blob([new TextEncoder().encode(s)], { type: "text/html" }));
            ui.logBrowser.insertPlainText("\t\ttook " + argDouble(Math.floor(performance.now() - t0) / 1000) + "s\n");
            this.scrollLog();
        }
    }

    async on_actionSave_as_PDF_triggered() {
        const ui = this.ui;
        const fileName = await ui.getSaveFileName("Save as PDF", "Portable Document File (*.pdf)", "pdf");
        if (fileName !== "") {
            const t0 = performance.now();

            ui.statusBar.showMessage("saving ... pdf");
            ui.logBrowser.insertPlainText(ui.statusBar.currentMessage());
            this.scrollLog();

            // QTextDocument takes the last generated HTML, not the current
            // control settings. Only the paper size comes from the current image.
            const { cells, horizontalStep, inverse, gray, family } = this.printed;
            const bg = inverse ? [0, 0, 0] : [255, 255, 255];
            const fg = inverse ? [255, 255, 255] : [0, 0, 0];
            let bytes;
            try {
                bytes = await makePdf(this.image.width, this.image.height, cells,
                    horizontalStep, bg, fg, gray, family);
            } catch (error) {
                ui.statusBar.showMessage("PDF export failed.");
                ui.messageBox("Save as PDF", error.message);
                return;
            }
            ui.download(fileName, new Blob([bytes], { type: "application/pdf" }));

            ui.logBrowser.insertPlainText("\t\ttook " + argDouble(Math.floor(performance.now() - t0) / 1000) + "s\n");
            this.scrollLog();
        }
    }
}
