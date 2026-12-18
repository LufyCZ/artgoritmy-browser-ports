import { tData, ansiCodePage, rgb, hex, WxSilentImageError, WxImageWarning } from './common.mjs';
import { Canvas } from './Canvas.mjs';
import { wxTextDC, rgba, LoadFile, SaveFile, fontCSS, RGBtoHLS, HLStoRGB } from './wx.mjs';
import { bindWxScroll } from './WxScroll.mjs';
import { bindWxSlider } from './WxSlider.mjs';
import { saveDisplayName, saveFileName } from './SaveName.mjs';

const $ = id => document.getElementById(id);

export class MainFrame {
  constructor(files, random) {
    this.data = tData(ansiCodePage(navigator.language));
    this.files = files;
    this.custom_colours = Array(16).fill('#ffffff');
    this.custom_slot = 0;
    this.saveChoice = {draft:'',type:'bmp'};
    this.canvas = new Canvas(this, this.data, new wxTextDC(),random);
    this.adjustScrollbars = bindWxScroll($('viewport'), $('image-surface'), $('canvas'));
    this.CreateGUIControls();
    this.canvas.OnPaint();
  }

  CreateGUIControls() {
    for (const file of this.files) $('image_list').add(new Option(file, file));
    for (const menu of document.querySelectorAll('.menu')) {
      const button = menu.firstElementChild;
      button.addEventListener('click', () => {
        const show = button.getAttribute('aria-expanded') !== 'true';
        this.closeMenus();
        menu.lastElementChild.hidden = !show;
        button.setAttribute('aria-expanded', String(show));
      });
    }
    document.addEventListener('click', event => { if (!event.target.closest('.menu')) this.closeMenus(); });
    for (const [id, method] of Object.entries({
      open: 'OpenClick', save: 'SaveClick', exit: 'ExitClick', about: 'AboutClick', close: 'OnClose',
      font_button: 'font_buttonClick', gen_button: 'gen_buttonClick', keep_button: 'keep_buttonClick', col_picker: 'col_pickerClick',
    })) {
      $(id).addEventListener('click', () => {
        this.closeMenus();
        const generation = id === 'gen_button' ? { ...this.data } : undefined;
        this.perform(() => this[method](generation));
      });
    }
    $('color_force').addEventListener('change', () => this.color_forceClick());
    $('enlarge_slider').addEventListener('input', () => this.enlarge_sliderSlider());
    $('chars_slider').addEventListener('input', () => this.chars_sliderSlider());
    bindWxSlider($('enlarge_slider'));
    bindWxSlider($('chars_slider'));
    $('charset').addEventListener('input', () => this.charsetUpdated());
    this.charsetUpdated();
    $('charset').focus();
    $('charset').setSelectionRange(7, 7);

    document.addEventListener('keydown', event => {
      if ($('window').hidden) return;
      if (event.key === 'Escape') { this.closeMenus(); return; }
      if (document.querySelector('dialog[open]')) return;
      const key = event.key.toLowerCase();
      let method;
      if (event.ctrlKey && !event.altKey && !event.shiftKey) method = { o: 'OpenClick', s: 'SaveClick', x: 'ExitClick' }[key];
      if (event.key === 'F1') method = 'AboutClick';
      if (!method) return;
      event.preventDefault();
      this.closeMenus();
      this.perform(() => this[method]());
    });
    $('image_list').addEventListener('change', () => { $('open_name').value = $('image_list').value; });
    $('image_list').addEventListener('dblclick', () => $('open_form').requestSubmit());
    $('browse').addEventListener('click', () => $('open_file').click());
    $('open_file').addEventListener('change', () => {
      const file = $('open_file').files[0];
      if (file) this.perform(() => this.OpenClick(file));
      $('open_file').value = '';
    });
    $('open_form').addEventListener('submit', event => {
      event.preventDefault();
      this.perform(async () => {
        const name = $('open_name').value;
        if (!this.files.includes(name)) {
          this.message('TexGen', `File '${name}' does not exist.`);
          return;
        }
        const response = await fetch(`app/img/${encodeURIComponent(name)}`);
        if (!response.ok) throw new Error(`Failed to open '${name}'.`);
        await this.OpenClick(await response.blob());
      });
    });
    $('save_type').addEventListener('change', () => {
      $('save_name').value = saveDisplayName($('save_name').value);
    });
    $('save_form').addEventListener('submit', event => {
      event.preventDefault();
      this.perform(async () => {
        const type = $('save_type').value;
        const file_name = saveFileName($('save_name').value, type);
        if (!file_name) return;
        this.saveChoice = {draft:saveDisplayName(file_name),type};
        $('save_dialog').close();
        let blob, failure;
        try { blob = await SaveFile(this.canvas.dst_bmp, type); }
        catch (error) {
          if (type !== 'gif') throw error;
          // wxImage opens/truncates the file before its read-only GIF handler reports failure.
          blob = new Blob([], { type: 'image/gif' }); failure = error;
        }
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = file_name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (failure) throw failure;
      });
    });
    $('font_form').addEventListener('submit', event => {
      event.preventDefault();
      this.data.font = this.chosenFont();
      // The original deliberately ignores wxFontData::GetColour().
      $('font_dialog').close();
    });
    $('font_family').addEventListener('input', () => {
      if ($('font_family').value && !$('font_script').value) $('font_script').value = 'windows-1252';
    });
    $('font_form').addEventListener('input', () => this.fontSample());
    $('font_form').addEventListener('change', () => this.fontSample());
    $('colour_form').addEventListener('submit', event => {
      event.preventDefault();
      this.col_pickerColourChanged();
      $('colour_dialog').close('ok');
    });
    this.createColourControls();
    $('colour_dialog').addEventListener('close', () => {
      if ($('colour_dialog').returnValue === 'ok' || !this.colour_snapshot) return;
      this.custom_colours = this.colour_snapshot;
      this.custom_colours.forEach((color, i) => { $('custom_colours').children[i].style.background = color; });
    });
    for (const button of document.querySelectorAll('[data-cancel]')) button.addEventListener('click', () => button.closest('dialog').close());
    $('message_ok').addEventListener('click', () => $('message_dialog').close());
    $('message_details_toggle').addEventListener('click', () => {
      const details = $('message_details'), toggle = $('message_details_toggle');
      details.hidden = !details.hidden;
      $('message_log_actions').hidden = details.hidden;
      toggle.setAttribute('aria-expanded',String(!details.hidden));
      toggle.textContent = details.hidden ? 'Details >>' : '<< Details';
    });
    $('message_save_log').addEventListener('click', () => {
      $('log_name').value = 'log.txt';
      $('log_dialog').showModal();
      $('log_name').select();
    });
    $('log_form').addEventListener('submit', event => {
      event.preventDefault();
      let filename = $('log_name').value.trim();
      if (!filename) return;
      if (!filename.includes('.')) filename += '.txt';
      const url = URL.createObjectURL(new Blob([this.messageLog],{type:'text/plain'}));
      const link = document.createElement('a');
      link.href = url; link.download = filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url),1000);
      $('log_dialog').close();
    });
    // Native window exposure repaints dst_dc (including after the empty-charset early return).
    new ResizeObserver(() => this.perform(() => {
      this.canvas.OnPaint();
      this.adjustScrollbars();
    })).observe($('viewport'));
  }

  OnClose() {
    this.closeMenus();
    $('window').hidden = true;
    document.title = '';
  }

  AboutClick() { this.message('About TexGen', 'TexGen\n(C) 2010 Martin Kostiha'); }
  ExitClick() { this.OnClose(); }

  async OpenClick(blob) {
    if (!blob) { $('open_dialog').showModal(); return; }
    $('save').disabled = false;
    this.data.is_loaded_image = true;
    $('gen_button').disabled = false;
    $('keep_button').disabled = false;
    try {
      const image = await LoadFile(blob);
      this.canvas.LoadImage(image);
      if (image.warning) this.message('TexGen Error', image.warning);
    } catch (error) {
      this.canvas.img_bmp = this.canvas.src_bmp = this.canvas.dst_bmp = null;
      this.canvas.OnPaint();
      if (!(error instanceof WxSilentImageError)) throw error;
    } finally { if ($('open_dialog').open) $('open_dialog').close(); }
  }

  SaveClick() {
    if ($('save').disabled) return;
    $('save_name').value = this.saveChoice.draft;
    $('save_type').value = this.saveChoice.type;
    $('save_dialog').showModal();
  }

  font_buttonClick() {
    // wxFontData's initial font is never set, even after a chosen font is accepted.
    $('font_family').value = '';
    $('font_style').value = 'normal';
    $('font_size').value = 10;
    $('font_underline').checked = false;
    $('font_strike').checked = false;
    $('font_script').value = '';
    $('font_color').value = '#000000';
    this.fontSample();
    $('font_dialog').showModal();
  }

  async gen_buttonClick(generation = { ...this.data }) {
    $('window').setAttribute('aria-busy','true');
    try {
      const ready = this.canvas.src_dc && this.canvas.text.PrepareGeneration(generation,this.canvas.random);
      if (ready) await ready;
      this.data.is_gen_image = true;
      this.canvas.OnPaint(generation);
    } finally { $('window').removeAttribute('aria-busy'); }
  }

  color_forceClick() {
    this.data.color_force = $('color_force').checked;
    $('col_picker').disabled = !this.data.color_force;
  }

  enlarge_sliderSlider() {
    this.data.random_enl = Number($('enlarge_slider').value);
    document.querySelector('output[for="enlarge_slider"]').value = this.data.random_enl;
  }

  chars_sliderSlider() {
    this.data.num_chars = Number($('chars_slider').value);
    document.querySelector('output[for="chars_slider"]').value = this.data.num_chars;
  }

  charsetUpdated() { this.data.charset = $('charset').value; }
  keep_buttonClick() { this.canvas.Keep(); }

  col_pickerColourChanged() {
    this.data.font_color = rgb($('colour_value').value);
    $('col_picker').firstElementChild.style.backgroundColor = hex(this.data.font_color);
  }

  col_pickerClick() {
    this.colour_snapshot = this.custom_colours.slice();
    $('colour_dialog').returnValue = '';
    $('colour_value').value = hex(this.data.font_color);
    this.syncColour('colour_value');
    $('colour_dialog').showModal();
  }

  createColourControls() {
    const basic = [
      '#ff8080', '#ffff80', '#80ff80', '#00ff80', '#80ffff', '#0080ff', '#ff80c0', '#ff80ff',
      '#ff0000', '#ffff00', '#80ff00', '#00ff40', '#00ffff', '#0080c0', '#8080c0', '#ff00ff',
      '#804040', '#ff8040', '#00ff00', '#008080', '#004080', '#8080ff', '#800040', '#ff0080',
      '#800000', '#ff8000', '#008000', '#008040', '#0000ff', '#0000a0', '#800080', '#8000ff',
      '#400000', '#804000', '#004000', '#004040', '#000080', '#000040', '#400040', '#400080',
      '#000000', '#808000', '#808040', '#808080', '#408080', '#c0c0c0', '#400040', '#ffffff',
    ];
    for (const [id, colors] of [['basic_colours', basic], ['custom_colours', this.custom_colours]]) {
      colors.forEach((color, i) => {
        const button = document.createElement('button');
        button.type = 'button'; button.style.background = color;
        button.setAttribute('aria-label', id === 'custom_colours' ? `Custom colour ${i + 1}` : color);
        button.addEventListener('click', () => {
          if (id === 'custom_colours') this.custom_slot = i;
          $('colour_value').value = id === 'custom_colours' ? this.custom_colours[i] : color;
          this.syncColour('colour_value');
          for (const b of document.querySelectorAll('.colour_grid button')) b.setAttribute('aria-pressed', String(b === button));
        });
        $(id).append(button);
      });
    }
    $('add_custom_colour').addEventListener('click', () => {
      this.custom_colours[this.custom_slot] = $('colour_value').value;
      $('custom_colours').children[this.custom_slot].style.background = $('colour_value').value;
      this.custom_slot = (this.custom_slot + 1) % 16;
    });
    for (const id of ['colour_value', 'colour_red', 'colour_green', 'colour_blue', 'colour_hue', 'colour_lum', 'colour_sat', 'colour_lum_slider']) {
      $(id).addEventListener('input', () => { if ($(id).checkValidity()) this.syncColour(id); });
    }
    const spectrum = $('colour_spectrum'), pixels = new Uint8ClampedArray(spectrum.width * spectrum.height * 4);
    for (let y = 0; y < spectrum.height; y++) for (let x = 0; x < spectrum.width; x++) {
      const p = (y * spectrum.width + x) * 4;
      pixels.set([...HLStoRGB([Math.trunc(x * 240 / spectrum.width), 120, 240 - Math.trunc(y * 240 / (spectrum.height - 1))]), 255], p);
    }
    spectrum.getContext('2d').putImageData(new ImageData(pixels, spectrum.width, spectrum.height), 0, 0);
    const pick = event => {
      const rect = spectrum.getBoundingClientRect();
      $('colour_hue').value = Math.max(0, Math.min(239, Math.trunc((event.clientX - rect.left) * 240 / rect.width)));
      $('colour_sat').value = Math.max(0, Math.min(240, 240 - Math.trunc((event.clientY - rect.top) * 240 / rect.height)));
      this.syncColour('colour_hue');
    };
    spectrum.addEventListener('pointerdown', event => { spectrum.setPointerCapture(event.pointerId); pick(event); });
    spectrum.addEventListener('pointermove', event => { if (event.buttons & 1) pick(event); });
    spectrum.addEventListener('keydown', event => {
      const changes = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
      if (!changes) return;
      event.preventDefault();
      $('colour_hue').value = Math.max(0, Math.min(239, Number($('colour_hue').value) + changes[0]));
      $('colour_sat').value = Math.max(0, Math.min(240, Number($('colour_sat').value) + changes[1]));
      this.syncColour('colour_hue');
    });
  }

  syncColour(source) {
    if (source === 'colour_lum_slider') $('colour_lum').value = $('colour_lum_slider').value;
    const hls = ['colour_hue', 'colour_lum', 'colour_sat'];
    const rgb_ids = ['colour_red', 'colour_green', 'colour_blue'];
    let color;
    if (hls.includes(source) || source === 'colour_lum_slider') {
      color = HLStoRGB(hls.map(id => Number($(id).value)));
    } else {
      color = source === 'colour_value' ? rgb($('colour_value').value) : rgb_ids.map(id => Number($(id).value));
      RGBtoHLS(color).forEach((v, i) => { $(hls[i]).value = v; });
    }
    $('colour_value').value = hex(color);
    rgb_ids.forEach((id, i) => { $(id).value = color[i]; });
    $('colour_lum_slider').value = $('colour_lum').value;
  }

  chosenFont() {
    return {
      faceName: $('font_family').value, style: $('font_style').value,
      pointSize: Number($('font_size').value), underline: $('font_underline').checked,
      strike: $('font_strike').checked, encoding: $('font_script').value || 'windows-1252',
    };
  }

  fontSample() {
    const f = this.chosenFont(), sample = $('font_sample');
    sample.textContent = f.faceName ? 'AaBbYyZz' : '';
    sample.style.font = fontCSS(f);
    sample.style.color = $('font_color').value;
    sample.style.textDecoration = [f.underline ? 'underline' : '', f.strike ? 'line-through' : ''].join(' ');
  }

  present(bmp) {
    const element = $('canvas');
    if (!bmp) { element.width = element.height = 0; this.adjustScrollbars(); return; }
    if (element.width !== bmp.width || element.height !== bmp.height) {
      element.width = bmp.width; element.height = bmp.height;
      this.adjustScrollbars();
    }
    element.getContext('2d').putImageData(new ImageData(rgba(bmp), bmp.width, bmp.height), 0, 0);
  }

  closeMenus() {
    for (const menu of document.querySelectorAll('.menu')) {
      menu.firstElementChild.setAttribute('aria-expanded', 'false');
      menu.lastElementChild.hidden = true;
    }
  }

  message(title, text, details='') {
    $('message_title').textContent = title;
    $('message_text').textContent = text;
    $('message_details').textContent = details;
    $('message_details').hidden = true;
    $('message_log_actions').hidden = true;
    const now = new Date();
    const time = [now.getHours(),now.getMinutes(),now.getSeconds()].map(v => String(v).padStart(2,'0')).join(':');
    this.messageLog = details ? details.split('\n').map(line => time+': '+line+'\r\n').join('') : '';
    const toggle = $('message_details_toggle');
    toggle.hidden = !details;
    toggle.textContent = 'Details >>';
    toggle.setAttribute('aria-expanded','false');
    if (!$('message_dialog').open) $('message_dialog').showModal();
  }

  perform(action) {
    // Save, Keep and Open must observe the preceding Generate even when
    // it has to fetch measured font strikes on the first click.
    const run = async () => {
      try { await action(); }
      catch (error) {
        this.message(error instanceof WxImageWarning ? 'TexGen Warning' : 'TexGen Error',
          error.message || String(error),error.details);
      }
    };
    const pending = this.pendingAction ? this.pendingAction.then(run) : run();
    this.pendingAction = pending;
    return pending.finally(() => {
      if (this.pendingAction === pending) this.pendingAction = null;
    });
  }
}
