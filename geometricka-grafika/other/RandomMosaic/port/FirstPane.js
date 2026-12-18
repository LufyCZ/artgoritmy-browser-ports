import { el, BufferedImage, FileChooser, ImageIO, VFS, File, showException, withWindowBlocked } from './swing.js';
import { dataCollection } from './ChangeableMozaic.js';
import { Img } from './Img.js';
import { ScrollPane } from './ScrollPane.js';

export class FirstPane {
	constructor(main) {
		this.vscrollComps = []; // vscroll.getComponents()
		this.unchanged = true;

		this.el = el('div', 'firstpane');
		const top = el('div', 'ftop', this.el);
		this.open = el('button', 'jbtn', top);
		this.initialFocus = this.open;
		this.lastTabStop = () => this.getLatestFO()?.but;
		this.el.addEventListener('keydown', event => {
			// The Swing files panel has no default button. Space activates the focused command.
			if (event.key === 'Enter' && !event.isComposing && event.target.matches('button')) event.preventDefault();
		});
		this.open.textContent = "Načíst projekt";
		this.open.addEventListener('click', () => main.loadFromString.actionPerformed());
		this.save = el('button', 'jbtn', top);
		this.save.textContent = "Uložit projekt";
		this.save.addEventListener('click', () => main.saveToString.actionPerformed());
		this.vscroll = el('div', 'vscroll');
		const scroll = el('div', 'jscroll');
		scroll.appendChild(this.vscroll);
		const pane = new ScrollPane(scroll, this.vscroll, {
			id: 'sources', name: 'Zdrojové obrázky', verticalAlways: true, horizontal: false, unit: 10, block: 30
		});
		this.el.appendChild(pane.el);
		const fo = new fileOpener(this);
		this._add(fo);
	}

	_add(fo) { this.vscrollComps.push(fo); this.vscroll.appendChild(fo.el); }

	getImages() {
		const data = new dataCollection();
		const com = this.vscrollComps;
		for (let i = 0; i < com.length - 1; i++) {
			const fo = com[i];
			data.filesImages.push(fo.bimg);
			data.filesNames.push(fo.name);
		}
		this.unchanged = true;
		return data;
	}

	isChangedImages() {
		return !this.unchanged;
	}

	saveToString() {
		let retval = "";
		const com = this.vscrollComps;
		for (let i = 0; i < com.length - 1; i++) {
			const fo = com[i];
			retval += fo.name + "\n";
		}
		return retval;
	}

	getLatestFO() {
		return this.vscrollComps[this.vscrollComps.length - 1];
	}

	cleanFiles() {
		this.vscrollComps = []; this.vscroll.textContent = '';
		this._add(new fileOpener(this));
	}
}
FirstPane.path = ".";

export class fileOpener {
	constructor(fp) {
		this.fp = fp;
		this.name = "null";
		this.bimg = new BufferedImage(3, 3, 'BGR');
		this.img = new Img(this.bimg);
		this.el = el('div', 'titled opener');
		this.titleEl = el('span', 'ttl', this.el);
		const imgcell = el('div', 'imgcell', this.el);
		imgcell.appendChild(this.img.el);
		const bc = el('div', 'btncell', this.el);
		this.but = el('button', 'jbtn', bc);
		this.but.textContent = "Otevřít soubor";
		this.but.addEventListener('click', () => withWindowBlocked(() => this.actionPerformed()).catch(showException));
		this.setTitle("Další obrázek");
	}

	setTitle(title) {
		this.titleEl.textContent = title;
	}

	async actionPerformed() {
		try {
			const fc = new FileChooser(FirstPane.path);
			fc.addChoosableFileFilter({
				accept(f) {
					if (f.isDirectory()) {
						return true;
					}
					let extension = null;
					const s = f.getName();
					const i = s.lastIndexOf('.');
					if (i > 0 && i < s.length - 1) {
						extension = s.substring(i + 1).toLowerCase();
					}
					if (extension != null) {
						if (extension == "bmp" ||
							extension == "png" ||
							extension == "jpg" ||
							extension == "jpeg" ||
							extension == "tif" ||
							extension == "tiff" ||
							extension == "gif"
						) {
							return true;
						} else {
							return false;
						}
					}

					return false;
				},
				description: "Images"
			});
			const file = await fc.showOpenDialog();
			if (file != null) {
				await ImageIO.prepare(file); // asynchronous browser decode; ImageIO.read below is synchronous
				this.loadFromFile(file);
			}
		} catch (ex) { showException(ex); }
	}

	loadFromFile(file) {
		try {
			this.bimg = ImageIO.read(file);
		} catch (ex) {
			// Decode-time unchecked errors escape before the title/path update.
			if (['IndexOutOfBoundsException','ArrayIndexOutOfBoundsException','NegativeArraySizeException','IllegalArgumentException','NullPointerException'].includes(ex.name)) {
				const name = 'java.lang.' + ex.name;
				if (ex.message.startsWith(name)) throw ex;
				throw new Error(name + (ex.message ? ': ' + ex.message : ''));
			}
		}
		this.img.setImg(this.bimg); // NPE if bimg == null, as in the original
		this.setTitle(file.getName());
		this.name = file.getName();
		FirstPane.path = file.getParent();
		if (this.but.textContent != "Změnit soubor") {
			this.fp._add(new fileOpener(this.fp));
		}
		this.but.textContent = "Změnit soubor";
		this.fp.unchanged = false;
	}
}
