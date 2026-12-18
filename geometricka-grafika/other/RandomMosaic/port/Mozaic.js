import { el, BufferedImage, Spinner, FileChooser, ImageIO, showException, withWindowBlocked } from './swing.js';
import { Random, mathRandom } from './javaRandom.js';
import { dataCollection } from './ChangeableMozaic.js';
import { ZoomableImage } from './ZoomableImage.js';
import { ImageChooser } from './ImageChooser.js';
import { FirstPane } from './FirstPane.js';
import { ScrollPane } from './ScrollPane.js';
import { SplitDivider } from './SplitDivider.js';

// Java Scanner(String) with useDelimiter(" "): tokens
function scanTokens(s) {
	const t = s.split(' ');
	if (t[0] === '') t.shift();
	if (t.length && t[t.length - 1] === '') t.pop();
	return t;
}
export function nextInt(tok) {
 // Scanner accepts Unicode decimal digits and grouping from the default locale.
 tok = tok.replace(/\p{Decimal_Number}/gu, char => {
  const code = char.codePointAt(0); let start = code;
  while (start > 0 && /\p{Decimal_Number}/u.test(String.fromCodePoint(start - 1))) start--;
  return String((code - start) % 10);
 });
 const group = new Intl.NumberFormat().formatToParts(1234567).find(p => p.type === 'group')?.value;
 const escaped = group?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
 const pattern = escaped ? new RegExp('^[+-]?(?:[0-9]+|[1-9][0-9]{0,2}(?:' + escaped + '[0-9]{3})+)$') : /^[+-]?[0-9]+$/;
 if (!pattern.test(tok)) throw new Error('java.util.InputMismatchException');
 const v = Number(group ? tok.split(group).join('') : tok);
 if (v < -2147483648 || v > 2147483647) throw new Error('java.util.InputMismatchException');
 return v;
}

export class Mozaic {
	constructor(chm) {
		this.unchanged = true;
		this.img = null;
		this.prevMozaic = null;
		this.prevFileCount = 0;
		this.bottomComps = []; // bottom.getComponents()

		this.el = el('div', 'mozaic');
		const top = el('div', 'mtop', null);
		this.display = new ZoomableImage(new BufferedImage(3, 3, 'BGR'));
		this.right = el('div', 'mright');
		top.appendChild(this.display.el);
		top.appendChild(this.right);
		el('div', 'lbl', this.right).textContent = "Mřížka";
		this.gridw = new Spinner(2, 1, 2147483647, 1);
		this.initialFocus = this.gridw.input;
		this.gridh = new Spinner(2, 1, 2147483647, 1);
		this.gridw.addChangeListener(() => this.stateChanged());
		this.gridh.addChangeListener(() => this.stateChanged());
		this.right.appendChild(this.gridw.el);
		this.right.appendChild(this.gridh.el);
		el('div', 'lbl', this.right).textContent = "Náhoda";
		this.seed = new Spinner(Math.trunc(mathRandom() * 100000), -2147483648, 2147483647, 1);
		this.seed.addChangeListener(() => this.stateChanged());
		this.right.appendChild(this.seed.el);
		const save = el('button', 'jbtn', this.right);
		save.textContent = "Uložit obraz";
		this.lastTabStop = () => this.bottomComps.at(-1)?.checks.at(-1) ?? save;
		save.addEventListener('keydown', event => {
			// This Swing panel has no default button. Space still activates Save.
			if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
		});
		save.addEventListener('click', () => withWindowBlocked(async () => {
			try {
				this.createImage();
				const jfc = new FileChooser(FirstPane.path);
				jfc.addChoosableFileFilter({
					accept(f) {
						if (f.isDirectory()) { return true; }
						let extension = null;
						const s = f.getName();
						const i = s.lastIndexOf('.');
						if (i > 0 && i < s.length - 1) {
							extension = s.substring(i + 1).toLowerCase();
						}
						if (extension != null) {
							if (extension == "png") { return true; }
							else { return false; }
						}
						return false;
					},
					description: "PNG files (*.png)"
				});
				const file = await jfc.showSaveDialog();
				if (file == null) {
					return;
				}
				const blob = await ImageIO.toPNGBlob(this.img);
				await jfc.writeOutput(file, blob);
			} catch (ex) { showException(ex); }
		}).catch(showException));
		this.bottom = el('div', 'vscroll');
		const bottomScroll = el('div', 'jscroll');
		bottomScroll.appendChild(this.bottom);

		const splitPane = el('div', 'split', this.el);
		splitPane.appendChild(top);
		this.divider = new SplitDivider(splitPane, top);
		this.tilesPane = new ScrollPane(bottomScroll, this.bottom, {
			id: 'tiles', name: 'Dlaždice mozaiky', horizontal: false, unit: 10, block: 30
		});
		splitPane.appendChild(this.tilesPane.el);

		this.prevMozaic = chm;
		this.unchanged = false;
		this.prevFileCount = -1;
	}

	dispose() { this.display.dispose(); this.tilesPane.dispose(); this.divider.dispose(); }

	createImage() {
		const wg = this.gridw.getValue();
		const hg = this.gridh.getValue();
		const cbot = this.bottomComps;
		const bimgs = [];
		for (let i = 0; i < cbot.length; i++) {
			const ic = cbot[i];
			for (const image of ic.getSelectedImages()) bimgs.push(image);
		}
		if (bimgs.length === 0) {
			this.img = new BufferedImage(3, 3, 'BGR');
		} else {
			const ws = bimgs[0].getWidth();
			const hs = bimgs[0].getHeight();
			this.img = new BufferedImage(Math.imul(ws, wg), Math.imul(hs, hg), 'BGR');
			const seedI = this.seed.getValue();
			const random = new Random(seedI);
			random.nextLong(); random.nextLong(); random.nextLong();
			for (let w = 0; w < wg; w++) {
				for (let h = 0; h < hg; h++) {
					const r = random.nextInt(bimgs.length);
					const bi = bimgs[r];
					const bw = bi.getWidth();
					const bh = bi.getHeight();
					for (let i = 0; i < ws; i++) {
						for (let j = 0; j < hs; j++) {
							this.img.setRGB(w * ws + i, h * hs + j, bi.getRGB(i % bw, j % bh));
						}
					}
				}
			}
		}
		this.unchanged = false;
		this.display.setImg(this.img);
	}

	stateChanged() {
		this.createImage();
	}

	getImages() {
		this.updateImage();
		const retval = this.prevMozaic.getImages();
		retval.mozaicsImages.push(this.img);
		this.unchanged = true;
		return retval;
	}

	isChangedImages() {
		return (!this.unchanged) || this.prevMozaic.isChangedImages();
	}

	_bottomRemoveAll() { this.bottomComps = []; this.bottom.textContent = ''; }
	_bottomAdd(ic) { this.bottomComps.push(ic); this.bottom.appendChild(ic.el); }

	updateImage() { // když jsem nový, tak se neupdatuje
		if (this.prevMozaic.isChangedImages() || this.prevFileCount < 0) {
			const data = this.prevMozaic.getImages();
			let checked;
			if (this.prevFileCount < 0) { // nová Mozaika
				this.prevFileCount = data.filesImages.length;
				checked = new Array(data.filesImages.length + data.mozaicsImages.length + 1);
				checked[0] = "11110000";
				for (let i = 1; i < checked.length; i++) {
					checked[i] = "00000000";
				}
			} else {
				const com = this.bottomComps;
				const checkedLength = com.length + (data.filesImages.length - this.prevFileCount);
				checked = new Array(checkedLength);
				for (let i = 0; i < com.length; i++) {
					checked[i] = "" + com[i].getSelectedImagesString();
				}
				for (let i = com.length; i < checkedLength; i++) {
					checked[i] = "00000000";
				}
				this.prevFileCount = data.filesImages.length;
			}
			this._bottomRemoveAll();
			let j = 0;
			for (let i = data.mozaicsImages.length - 1; i >= 0; i--) {
				const bi = data.mozaicsImages[i];
				if (bi == null) { console.warn(i + "/" + data.mozaicsImages.length); continue; }
				const ic = new ImageChooser(bi, "Mozaika " + (i + 1), this);
				ic.setSelectedImages(checked[j++]);
				this._bottomAdd(ic);
			}
			for (let i = 0; i < data.filesImages.length; i++) {
				const bi = data.filesImages[i];
				if (bi == null) { console.warn(i + "/" + data.filesImages.length); continue; }
				const ic = new ImageChooser(bi, data.filesNames[i], this);
				ic.setSelectedImages(checked[j++]);
				this._bottomAdd(ic);
			}
			this.createImage();
		}
	}

	saveToString() {
		let retval = this.prevMozaic.saveToString() + "\n";
		retval += String(this.gridw.getValue()) + " " + String(this.gridh.getValue()) + " " + String(this.seed.getValue());

		const com = this.bottomComps;
		for (let i = 0; i < com.length; i++) {
			retval += " " + com[i].getSelectedImagesString();
		}

		return retval;
	}

	loadFromString(s) {
		const sc = scanTokens(s);
		let p = 0;
		const hasNext = () => p < sc.length;
		const next = () => { if (!hasNext()) throw new Error('NoSuchElementException'); return sc[p++]; };
		this.gridw.setValue(nextInt(next()));
		this.gridh.setValue(nextInt(next()));
		this.seed.setValue(nextInt(next()));
		this.updateImage();
		let i = 0;
		while (hasNext()) {
			const c = this.bottomComps[i++];
			if (!c) throw new Error('ArrayIndexOutOfBoundsException');
			c.setSelectedImages(next());
		}
		this.createImage();
	}
}
