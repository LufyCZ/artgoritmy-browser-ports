import { el, BufferedImage } from './swing.js';
import { Img } from './Img.js';

export class ImageChooser {
	constructor(bi, title, moz) {
		this.imgs = new Array(8);
		this.images = new Array(8);
		this.checks = new Array(8);
		this.el = el('div', 'titled chooser');
		this.titleEl = el('span', 'ttl', this.el);
		const grid = el('div', 'grid8', this.el);
		for (let i = 0; i < 8; i++) { this.imgs[i] = new Img(); }
		for (let i = 0; i < 8; i++) { const c = el('div', 'cell', grid); c.appendChild(this.imgs[i].el); }
		for (let i = 0; i < 8; i++) {
			// GridBagLayout gives JCheckBox the whole cell, not just its icon.
			const cell = el('label', 'cell checkcell', grid);
			const cb = this.checks[i] = el('input', '', cell); cb.type = 'checkbox'; cb.setAttribute('aria-label', title + ' ' + (i + 1));
			cb.addEventListener('click', () => this.actionPerformed());
		}
		this.setImg(bi, title);
		this.mozaika = moz;
	}

	getSelectedImages() {
		const retval = [];
		for (let i = 0; i < 8; i++) {
			if (this.checks[i].checked)
				retval.push(this.images[i]);
		}
		return retval;
	}

	getSelectedImagesString() {
		let retval = "";
		for (let i = 0; i < 8; i++) {
			if (this.checks[i].checked)
				retval += "1";
			else
				retval += "0";
		}
		return retval;
	}

	setSelectedImages(s) {
		for (let i = 0; i < 8; i++) {
			if (s == null) throw new Error('java.lang.NullPointerException');
			if (i >= s.length) throw new Error('StringIndexOutOfBoundsException');
			if (s.charAt(i) == '1') this.checks[i].checked = true;
			else this.checks[i].checked = false;
		}
	}

	setImg(bi, title) {
		this.images[0] = bi;
		this.images[1] = this.rotate(this.images[0]);
		this.images[2] = this.rotate(this.images[1]);
		this.images[3] = this.rotate(this.images[2]);
		this.images[4] = this.flip(this.images[0]);
		this.images[5] = this.rotate(this.images[4]);
		this.images[6] = this.rotate(this.images[5]);
		this.images[7] = this.rotate(this.images[6]);

		for (let i = 0; i < 8; i++) {
			this.imgs[i].setImg(this.images[i]);
		}
		this.titleEl.textContent = title;
	}

	rotate(bimg) {
		const bi = new BufferedImage(bimg.getHeight(), bimg.getWidth(), bimg.getType());
		for (let i = 0; i < bimg.getWidth(); i++) {
			for (let j = 0; j < bimg.getHeight(); j++) {
				bi.setRGB(bimg.getHeight() - j - 1, i, bimg.getRGB(i, j));
			}
		}
		return bi;
	}

	flip(bimg) {
		const bi = new BufferedImage(bimg.getWidth(), bimg.getHeight(), bimg.getType());
		for (let i = 0; i < bimg.getWidth(); i++) {
			for (let j = 0; j < bimg.getHeight(); j++) {
				bi.setRGB(i, j, bimg.getRGB(bimg.getWidth() - i - 1, j));
			}
		}
		return bi;
	}

	actionPerformed() {
		this.mozaika.createImage();
	}
}
