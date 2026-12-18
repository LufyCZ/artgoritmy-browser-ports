// Form1 (Form1.h / Form1.cpp): main window, menu, mouse handling
import { TMouseLogic } from './Mouse.js';
import { TProject } from './Project.js';
import { FormNew } from './FormNew.js';
import { bitmapFormat } from './dotnet.js';
import { decodeTIFF } from '../../../../_runtime/tiff/GdiDecode.mjs';
import { normalizeGdiTiffRaster } from '../../../../_runtime/tiff/GdiRaster.mjs';
import { readImageMetadata, windowsGifExif } from '../../../../_runtime/gdip-jpeg/Metadata.mjs';
import { decodePngAlpha } from './PngAlpha.js';
import { decodeWindowsPngRaster } from '../../../../_runtime/gdip-png/DecodeAlpha.mjs';
import { decodeImportedJpeg, inspectJpeg, losslessJpeg, packJpegIcc, windowsJpegIccPayload, windowsRgbJpegIndex } from '../../../../_runtime/gdip-jpeg/Import.mjs';
import { readWindowsGif } from '../../../../_runtime/gif/WindowsRaster.mjs';
import { readWindowsBmp } from '../../../../_runtime/gdip-bmp.mjs';
import { readWindowsIcon } from '../../../../_runtime/gdip-ico.mjs';
import { resolveWindowsSaveFilename } from '../../../../_runtime/windows-save-filename.mjs';
import { showError } from './window.js';
import { bindMenus } from './MenuNavigation.js';

export class Form1 {
  constructor(root) {
    this.root = root;
    const bar = this.mainMenu = document.createElement('div'); bar.className = 'menubar';
    const file = document.createElement('span'); file.className = 'mi'; file.textContent = 'File';
    file.tabIndex = 0;
    file.setAttribute('role', 'button');
    file.setAttribute('aria-label', 'File');
    file.setAttribute('aria-haspopup', 'menu');
    file.setAttribute('aria-expanded', 'false');
    const dd = document.createElement('div'); dd.className = 'dd';
    const makeItems = (menu, entries) => {
      menu.setAttribute('role', 'menu');
      for (const [label, command] of entries) {
        if (!command) { menu.appendChild(document.createElement('hr')); continue; }
        const item = document.createElement('div');
        item.textContent = label;
        item.setAttribute('role', 'menuitem');
        item.onclick = () => { this.menus.close(); command(); };
        menu.appendChild(item);
      }
    };
    makeItems(dd, [
      ['New', () => this.menuItem9_Click()],
      ['Open Image', () => this.menuItem10_Click()],
      ['-'],
      ['Save As', () => this.menuItem2_Click()],
    ]);
    file.appendChild(dd);
    bar.appendChild(file);
    const host = this.host = document.createElement('div'); host.className = 'client';
    const pb = this.pictureBox1 = document.createElement('canvas');
    pb.tabIndex = -1;
    host.appendChild(pb);
    root.append(bar, host);

    const cm = document.createElement('div'); cm.className = 'dd ctx';
    makeItems(cm, [
      ['Finish Text', () => this.menuItem3_Click()],
      ['Cancel Text', () => this.menuItem7_Click()],
      ['-'],
      ['Render All Finished Texts to Image', () => this.menuItem5_Click()],
      ['Remove Last Finished Text', () => this.menuItem6_Click()],
    ]);
    document.body.appendChild(cm);
    this.menus = bindMenus(root, file, dd, cm);

    pb.addEventListener('contextmenu', e => e.preventDefault());
    // Keep an ongoing PictureBox gesture on the canvas when the next
    // button is pressed outside it, just as WinForms mouse capture does.
    pb.addEventListener('pointerdown', e => {
      if(e.pointerType==='mouse') pb.setPointerCapture(e.pointerId);
    });
    // Mouse events retain separate down/up notifications when both buttons are held.
    pb.addEventListener('mousedown', e => {
      e.preventDefault();
      pb.focus({preventScroll: true});
      this._captured = true;
      this.pictureBox1_MouseDown(e);
    });
    window.addEventListener('mousemove', e => {
      if (this._captured || e.target === pb) this.pictureBox1_MouseMove(e);
    });
    window.addEventListener('mouseup', e => {
      if (this._captured) this.pictureBox1_MouseUp(e);
      if (e.buttons === 0) this._captured = false;
    });
    new ResizeObserver(() => this.Form1_Resize()).observe(host);
    this.Form1_Resize();

    this.mouse = new TMouseLogic();
    this.project = null;
    this.pictureFiles = new Map();
    this.openFileKey = null;
    this._inv = false;
    this.menuItem9_Click();
  }
  Invalidate() {
    if (this._inv) return; this._inv = true;
    requestAnimationFrame(() => { this._inv = false; this.pictureBox1_Paint(); });
  }
  Form1_Resize() {
    this.pictureBox1.width = this.host.clientWidth; this.pictureBox1.height = this.host.clientHeight;
    this.Invalidate();
  }
  pictureBox1_Paint() {
    const g = this.pictureBox1.getContext('2d');
    if (this.project) this.project.Draw(g);
    else { g.fillStyle = '#808080'; g.fillRect(0, 0, this.pictureBox1.width, this.pictureBox1.height); }  // form BackColor Gray
  }
  _xy(e) { const r = this.pictureBox1.getBoundingClientRect(); return [Math.trunc(e.clientX - r.left), Math.trunc(e.clientY - r.top)]; }

  pictureBox1_MouseMove(e) {
    if (!this.project) return;
    const [X, Y] = this._xy(e);
    this.mouse.SetPosition(X, Y);
    if (this.mouse.GetLMB()) {
      const dist = this.project.GetOffsetFromLastPoint(X, Y);
      if (dist > this.project.GetDistance()) {
        this.project.AddToArray(X, Y);
        this.Invalidate();
      }
    } else if (this.mouse.GetRMB()) {
      this.project.Move(this.mouse.GetOffset().X, this.mouse.GetOffset().Y);
      this.Invalidate();
    }
  }
  pictureBox1_MouseDown(e) {
    if (!this.project) return;
    const [X, Y] = this._xy(e);
    if (e.button === 0) { this.mouse.SetLMB(true); this.project.AddToArray(X, Y); }
    if (e.button === 2) { this.mouse.SetRMB(true); this.mouse.SetRMBDown(X, Y); }
    this.Invalidate();
  }
  pictureBox1_MouseUp(e) {
    if (!this.project) return;
    const [X, Y] = this._xy(e);
    if (e.button === 0) this.mouse.SetLMB(false);
    if (e.button === 2) {
      this.mouse.SetRMB(false);
      if (!this.mouse.GetLMB()) {
        const pt = this.mouse.GetRMBDown();
        const dx = (pt.X - X) | 0, dy = (pt.Y - Y) | 0;
        const dist = Math.fround(Math.sqrt((Math.imul(dx, dx) + Math.imul(dy, dy)) | 0));
        if (3 > dist) {
          const rect = this.pictureBox1.getBoundingClientRect();
          this.menus.showContext(rect.left + X, rect.top + Y);
        }
      }
    }
  }

  // Save As
  async menuItem2_Click() {
    if (!this.project) return;
    const name = await promptDialog(this.pictureFiles);
    if (name !== null) {
      try {
        const key = name.toLowerCase();
        if (key === this.openFileKey) throw new Error('A generic error occurred in GDI+.');
        await this.project.Save(name);
        this.pictureFiles.set(key, name);
      } catch (error) {
        showError(error.message, { caption: 'Form1', dismiss: 'Continue' });
      }
    }
    this.Invalidate();
  }
  menuItem3_Click() { if (!this.project) return; this.project.FinishArray(); this.Invalidate(); }
  menuItem5_Click() {
    if (!this.project) return;
    try { this.project.WriteArrays(); }
    catch (ex) { showError(ex.message); }
    this.Invalidate();
  }
  menuItem6_Click() { if (!this.project) return; this.project.RemoveLastArray(); this.Invalidate(); }
  menuItem7_Click() { if (!this.project) return; this.project.CancelArray(); this.Invalidate(); }

  // New
  async menuItem9_Click() {
    const dlg = new FormNew();
    await dlg.ShowDialog();
    if (dlg.IsOK()) {
      const tmp_project = new TProject(dlg.GetWidth(), dlg.GetHeight());
      if (tmp_project) {
        if (this.project) this.project.Close();
        this.project = tmp_project;
        this.openFileKey = null;
      }
    }
    this.Invalidate();
  }

  // Open Image
  async menuItem10_Click() {
    if (!this.project) return;
    const f = await openDialog();
    if (!f) return;
    let prj = null;
    try {
      const buffer = await f.arrayBuffer(), bytes = new Uint8Array(buffer), format = bitmapFormat(bytes);
      const c = document.createElement('canvas');
      let straight = null;
      c.metadata = readImageMetadata(buffer,{pngColorMetadata:true});
      const pngProfile = c.metadata.sourcePng?.color?.icc;
      if (pngProfile) c.jpegIcc = packJpegIcc(pngProfile,windowsJpegIccPayload) ?? [];
      const gif = format.gif && readWindowsGif(bytes);
      const windowsBmp = format.bmp && readWindowsBmp(bytes);
      const windowsIcon = format.ico && await readWindowsIcon(bytes,{unscaledPaint:true});
      const windowsPng = (format.widePng || format.palettePng) && await decodeWindowsPngRaster(buffer);
      if (gif) {
        c.width = gif.width; c.height = gif.height;
        c.metadata.exif = windowsGifExif(gif.gif);
        straight = new Uint8ClampedArray(gif.data.buffer,gif.data.byteOffset,gif.data.byteLength);
        c.getContext('2d').putImageData(new ImageData(straight,c.width,c.height),0,0);
        c.indexedPixelFormat = gif.indexed;
      } else if (windowsBmp || windowsIcon) {
        const {data,width,height,indexed}=windowsBmp||windowsIcon;
        c.width=width;c.height=height;
        straight=new Uint8ClampedArray(data.buffer,data.byteOffset,data.byteLength);
        c.getContext('2d').putImageData(new ImageData(straight,width,height),0,0);
        c.indexedPixelFormat=!!indexed;
      } else if (windowsPng) {
        c.width=windowsPng.width; c.height=windowsPng.height;
        straight=windowsPng.data;
        // GDI+ expands PNG palette transparency to drawable ARGB.
        c.indexedPixelFormat = format.palettePng && !windowsPng.opacity?.length;
        c.getContext('2d').putImageData(new ImageData(straight,c.width,c.height),0,0);
      } else if (format.tiff) {
        const bmp = normalizeGdiTiffRaster(await decodeTIFF(buffer,{sourceProfile:true,windowsCmyk:true}));
        straight = bmp.data;
        c.width = bmp.width; c.height = bmp.height;
        c.getContext('2d').putImageData(new ImageData(bmp.data, bmp.width, bmp.height), 0, 0);
        c.indexedPixelFormat = bmp.indexed;
        c.cmykPixelFormat = !!bmp.source.cmykSamples;
        if (c.cmykPixelFormat) {
          c.metadata = readImageMetadata(buffer,{excludeTiffColorTagsFromExif:true});
          const profile=bmp.source.fields?.find(field=>field.tag===34675)?.values;
          if (profile) c.jpegIcc=packJpegIcc(profile,windowsJpegIccPayload)??[];
        }
      } else if (format.jpeg) {
        const jpeg=await decodeImportedJpeg(bytes,{windowsCmyk:true,recoverEof:true});
        if(!jpeg.rgba)throw new Error('Parameter is not valid.');
        c.width=jpeg.width; c.height=jpeg.height;
        c.getContext('2d').putImageData(new ImageData(jpeg.rgba,jpeg.width,jpeg.height),0,0);
        c.indexedPixelFormat=jpeg.mode==='L';
        c.cmykPixelFormat=jpeg.mode==='CMYK';
        const index=inspectJpeg(bytes,{normalizeForSave:jpeg.mode==='RGB'});
        c.jpegIcc=index.icc;
        const saveIndex=jpeg.mode==='RGB'?windowsRgbJpegIndex(index):index;
        c.jpegOriginal=losslessJpeg(bytes,saveIndex,c.metadata,jpeg.mode);
      } else {
        const bmp = await createImageBitmap(f, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        try {
          c.width = bmp.width; c.height = bmp.height;
          c.getContext('2d').drawImage(bmp, 0, 0);
          c.indexedPixelFormat = format.indexed;
        } finally { bmp.close(); }
        try { straight = await decodePngAlpha(buffer); } catch { /* retain browser-decoded fallback */ }
      }
      if(straight && straight.length===c.width*c.height*4 && straight.some((a,i)=>i%4===3 && a!==255)) {
        c.straightPixels=straight;
        c.initialCanvasPixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      }
      prj = new TProject(c);
    } catch (ex) { prj = null; }
    if (prj) {
      this.project.Close();
      this.project = prj;
      this.openFileKey = f.name.toLowerCase();
      this.pictureFiles.set(this.openFileKey, f.name);
    }
    this.Invalidate();
  }
}

function openDialog() {
  return new Promise(resolve => {
    const ov = document.createElement('dialog'); ov.className = 'modal'; ov.setAttribute('aria-label', 'Open');
    const d = document.createElement('div'); d.className = 'wnd dlg';
    d.innerHTML = '<div class="wtitle">Open</div><div class="wbody" style="padding:10px"><label>File name: <input type="file" accept=".jpg"></label><label>Files of type: <select><option>JPEG soubory (*.jpg)</option><option>Vsechny soubory (*.*)</option></select></label><div style="margin-top:8px"><button class="ok">Open</button> <button class="cn">Cancel</button></div></div>';
    const input = d.querySelector('input'), filter = d.querySelector('select');
    filter.onchange = () => input.accept = filter.selectedIndex === 0 ? '.jpg' : '';
    const end = file => { ov.remove(); resolve(file); };
    const accept = () => { if (input.files[0]) end(input.files[0]); };
    d.querySelector('.ok').onclick = accept;
    input.addEventListener('keydown', e => {
      // Enter accepts the selected file instead of reopening Browse.
      if(e.key==='Enter'&&input.files[0]){e.preventDefault();accept();}
    });
    d.querySelector('.cn').onclick = () => end(null);
    ov.addEventListener('cancel', e => { e.preventDefault(); end(null); });
    ov.appendChild(d); document.body.appendChild(ov); ov.showModal();
  });
}

function confirmOverwrite(filename) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.setAttribute('aria-label', 'Confirm Save As');
    dialog.innerHTML = '<form method="dialog" class="wnd dlg"><div class="wtitle">Confirm Save As</div><div class="errorbody"><div class="confirm-text"></div><div class="confirm-actions"><button value="yes">Yes</button><button value="no" autofocus>No</button></div></div></form>';
    dialog.querySelector('.confirm-text').textContent = filename + ' already exists.\nDo you want to replace it?';
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}

function promptDialog(pictureFiles) {
  return new Promise(resolve => {
    const ov = document.createElement('dialog'); ov.className = 'modal'; ov.setAttribute('aria-label', 'Save As');
    const d = document.createElement('div'); d.className = 'wnd dlg';
    d.innerHTML = '<div class="wtitle">Save As</div><div class="wbody" style="padding:10px"><label>File name: <input type="text" style="width:240px"></label><label>Save as type: <select><option>JPEG soubory (*.jpg)</option><option>Vsechny soubory (*.*)</option></select></label><div style="margin-top:8px"><button class="ok">Save</button> <button class="cn">Cancel</button></div></div>';
    const i = d.querySelector('input');
    const filter = d.querySelector('select');
    const end = v => { ov.remove(); resolve(v); };
    d.querySelector('.ok').onclick = async () => {
      let name = i.value.trim();
      if (name.length > 1 && name.startsWith('"') && name.endsWith('"')) name = name.slice(1, -1);
      name = name.split(/[\\/]/).at(-1).trimEnd();
      // The JPEG filter adds its suffix before Windows strips trailing periods.
      const filename = filter.selectedIndex === 0
        ? resolveWindowsSaveFilename(name, '.jpg')
        : name.replace(/[. ]+$/, '');
      if (!filename) return;
      const existing = pictureFiles.get(filename.toLowerCase());
      if (existing && !await confirmOverwrite(existing)) {
        i.value = filename;
        i.focus();
        i.select();
        return;
      }
      end(existing ?? filename);
    };
    d.querySelector('.cn').onclick = () => end(null);
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); d.querySelector('.ok').click(); } };
    ov.addEventListener('cancel', e => { e.preventDefault(); end(null); });
    ov.appendChild(d); document.body.appendChild(ov); ov.showModal(); i.focus();
  });
}
