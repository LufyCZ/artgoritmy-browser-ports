import {Projection} from './Projection.js';
import {GLSLSrcSplatter, processInput} from './GLSLSrcSplatter.js';
import {GLSLProgram} from './GLSLProgram.js';
import {Plane} from './Plane.js';
import {ColorSampler} from './ColorSampler.js';
import {ColorChooser} from './ColorChooser.js';
import {KeyFile, fields, radioFields, RESOLUTIONS, escapeString, formatNumber} from './Config.js';
const f = Math.fround;

export class DefaultRandomEngine {
  constructor() { this.state = 1; }
  next() { return this.state = this.state * 16807 % 2147483647; }
  uniform(lower, upper) {
    const range = 2147483646;
    const sum = (this.next() - 1) + (this.next() - 1) * range;
    const value = Math.min(sum / (range * range), 1 - Number.EPSILON / 2);
    return value * (upper - lower) + lower;
  }
}
export function funTransform(start, end) { start = f(start); end = f(end); return [f(1 / f(end - start)), start]; }
export function setupAnimation(start, end, period, fps) {
  start = f(start); end = f(end);
  return {animStart: start, animEnd: end, animState: start, animAdvance: f(f(f(end - start) / f(period)) / f(fps))};
}
export function advanceAnimation(data, style) {
  data.animState = f(data.animState + data.animAdvance);
  if (data.animStart < data.animEnd ? data.animState > data.animEnd : data.animState < data.animEnd) {
    if (style === 0) data.animState = data.animStart;
    else {
      data.animState = data.animEnd;
      [data.animStart, data.animEnd] = [data.animEnd, data.animStart];
      data.animAdvance = f(data.animAdvance * -1);
    }
  }
  return data.animState;
}
export function exportAnimationFrames(fps, period, style) { return Math.trunc(fps * period * (style === 1 ? 2 : 1)); }
export function exportAnimationFrameTime(advance) { return Math.max(Math.trunc(Math.abs(advance)), 2); }
export function getExtension(name) { const i = name.lastIndexOf('.'); return i === -1 ? '' : name.slice(i + 1); }

export class WorkArea {
  constructor(ui, vertexSource, fragmentSource, chooseColor, displayError) {
    this.ui = ui; this.w = ui.widgets; this.displayError = displayError;
    this.re = new DefaultRandomEngine(); this.glTime = 0; this.anim = setupAnimation(0, 1, 1, 60);
    this.glMvp = new Projection();
    const canvas = this.w.draw_area;
    this.gl = canvas.getContext('webgl2', {alpha: false, antialias: true, preserveDrawingBuffer: true});
    if (!this.gl) throw new Error('Unable to initialize OpenGL: \nWebGL 2 is not available.');
    const gl = this.gl;
    this.glFragSrc = new GLSLSrcSplatter(fragmentSource);
    this.glProgram = new GLSLProgram(gl, vertexSource);
    this.glProgram.addReplaceShader(this.glFragSrc.src());
    this.glPlane = new Plane(gl); this.glSampler = new ColorSampler(gl);
    this.colorChooser = new ColorChooser(this.w.color_box, () => this.colorsChanged(), chooseColor);
    this.ui.onAdjustment = (name, value, source) => this.adjustmentChanged(name, value, source);
    this.ui.onRangeWheel = input => {
      if (input === this.w.timeline) this.pauseForTimeline();
    };
    this.w.input.addEventListener('input', () => this.inputChange());
    for (const [field, ids] of Object.entries(radioFields)) for (const id of ids) {
      this.w[id].addEventListener('change', () => {
        if (field === 'ColorStyle') this.filterTypeChange();
        else if (field === 'CoordStyle') this.coordTypeChange();
        else if (field === 'FunctionStyle') this.checkInput();
      });
    }
    this.w.random_generate.addEventListener('click', () => this.generateSeed());
    this.w.temporal_animate.addEventListener('change', () => this.temporalSwitch());
    for (const resolution of RESOLUTIONS) this.w.export_resolution.add(new Option(resolution, resolution));
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    // A mouse can press another button without generating another
    // pointerdown. GTK processes each of those button presses.
    let pressOnPlane = false;
    const press = event => {
      pressOnPlane = true;
      this.buttonPress(event);
    };
    const endPress = () => { pressOnPlane = false; };
    canvas.addEventListener('mousedown', press);
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') return;
      event.preventDefault();
      press(event);
    });
    canvas.addEventListener('pointerleave', endPress);
    canvas.addEventListener('pointercancel', endPress);
    canvas.addEventListener('pointerup', endPress);
    canvas.addEventListener('pointermove', event => {
      if (!pressOnPlane || !event.buttons) return;
      const {left,top,right,bottom} = canvas.getBoundingClientRect();
      if (event.clientX>=left && event.clientX<right && event.clientY>=top && event.clientY<bottom) {
        this.mouseMove(event);
      } else {
        endPress();
      }
    });
    canvas.addEventListener('wheel', event => event.preventDefault(), {passive: false});
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.displayError('Unable to use the OpenGL context!'); });
    new ResizeObserver(() => this.glResize()).observe(canvas);
  }
  value(id) { return this.ui.value(id); }
  setValue(id, value) { this.ui.setValue(id, value); }
  selected(field) { return radioFields[field].findIndex(id => this.w[id].checked); }
  log(message) { this.w.log.value += `\n[ERR]: ${message}`; this.w.log.scrollTop = this.w.log.scrollHeight; }
  getConfig() {
    let text = this.colorChooser.str() + '\n[Input]\n';
    const order = ['Input', 'ColorStart', 'ColorEnd', 'ColorStyle', 'CoordStyle', 'CoordPolarAddX', 'CoordPolarAddY', 'CoordCircularAddX', 'CoordCircularAddY', 'CoordLeft', 'CoordTop', 'CoordRight', 'CoordBottom', 'CoordCursorX', 'CoordCursorY', 'RandomSeed', 'TemporalStyle', 'TemporalAnimate', 'TemporalStart', 'TemporalEnd', 'TemporalCurrent', 'TemporalPeriod', 'TemporalFps', 'FunctionStyle', 'ExportResolution', 'ExportSupersampling'];
    for (const key of order) {
      const value = radioFields[key] ? this.selected(key) : key === 'TemporalAnimate' ? this.w.temporal_animate.checked : this.value(fields[key]);
      text += `${key}=${escapeString(typeof value === 'number' ? formatNumber(value) : value)}\n`;
    }
    return text;
  }
  loadConfig(text) {
    const file = new KeyFile(text);
    this.colorChooser.fromStr(file);
    const order = ['Input', 'ColorStart', 'ColorEnd', 'CoordPolarAddX', 'CoordPolarAddY', 'CoordCircularAddX', 'CoordCircularAddY', 'CoordLeft', 'CoordTop', 'CoordRight', 'CoordBottom', 'CoordCursorX', 'CoordCursorY', 'RandomSeed', 'TemporalStart', 'TemporalEnd', 'TemporalCurrent', 'TemporalPeriod', 'TemporalFps', 'ExportResolution', 'ExportSupersampling'];
    for (const key of order) {
      let value = key === 'Input' || key === 'ExportResolution' ? file.string('Input', key) : file.number('Input', key);
      if (key === 'ExportResolution' && !RESOLUTIONS.includes(value)) value = RESOLUTIONS[0];
      this.setValue(fields[key], value);
      if (key === 'Input') this.inputChange();
      if (key === 'TemporalEnd') this.timeSpanChanged();
    }
    for (const field of ['ColorStyle', 'CoordStyle', 'TemporalStyle']) this.setRadio(field, file.number('Input', field, true));
    const animate = file.boolean('Input', 'TemporalAnimate');
    if (this.w.temporal_animate.checked !== animate) { this.w.temporal_animate.checked = animate; this.temporalSwitch(); }
    this.setRadio('FunctionStyle', file.number('Input', 'FunctionStyle', true));
    this.redraw();
  }
  setRadio(field, index) {
    const ids = radioFields[field]; if (!ids[index]) index = 0;
    const old = this.selected(field); this.w[ids[index]].checked = true;
    if (old !== index) {
      if (field === 'ColorStyle') this.filterTypeChange();
      else if (field === 'CoordStyle') this.coordTypeChange();
      else if (field === 'FunctionStyle') this.checkInput();
    }
  }
  adjustmentChanged(name, value, source) {
    if (name === 'temporal_timeline') {
      if (source === this.w.timeline) this.pauseForTimeline();
      this.glTime = f(value);
    } else if (name === 'adjustment8' || name === 'adjustment9') this.timeSpanChanged();
    else if ((name === 'adjustment18' || name === 'adjustment19') && this.w.temporal_animate.checked) this.startAnimation();
    this.redraw();
  }
  inputChange() { clearTimeout(this.checkTimer); this.checkTimer = setTimeout(() => this.checkInput(), 200); }
  checkInput() {
    processInput(this.glFragSrc, this.w.input.value, this.selected('FunctionStyle'));
    try { this.glProgram.addReplaceShader(this.glFragSrc.src()); }
    catch (err) { this.w.input.classList.add('incorrect'); this.log('Unable to compile shader: '); this.log(err.message); return false; }
    this.w.input.classList.remove('incorrect'); this.redraw(); return true;
  }
  colorsChanged() {
    if (!this.colorChooser) return;
    this.glSampler.fromCairoSurface(this.colorChooser.textureSurface()); this.redraw();
  }
  filterTypeChange() {
    const nearest = this.selected('ColorStyle') === 1;
    this.glSampler.setFilterBoth(nearest ? this.gl.NEAREST : this.gl.LINEAR);
    this.colorChooser.setSimpleMode(nearest);
  }
  coordTypeChange() {
    const type = this.selected('CoordStyle');
    this.w.coord_polar_add.hidden = type !== 1; this.w.coord_circular_add.hidden = type !== 2;
    this.glFragSrc.setMarkValue('COORD_DIRECTIVE', `#define ${['CARTESIAN', 'POLAR', 'CIRCULAR'][type]}`);
    this.checkInput();
  }
  generateSeed() { this.setValue('random_seed', this.re.uniform(0, 100)); }
  timeSpanChanged() {
    this.anim.animStart = f(this.value('temporal_start')); this.anim.animEnd = f(this.value('temporal_end'));
    const adj = this.ui.adjustments.temporal_timeline;
    adj.lower = this.anim.animStart; adj.upper = this.anim.animEnd;
    for (const control of adj.controls) {
      control.min = adj.lower;
      control.max = adj.upper;
      if (control.dataset.spin) {
        control.setAttribute('aria-valuemin', adj.lower);
        control.setAttribute('aria-valuemax', adj.upper);
      }
    }
    // GtkAdjustment's bound setters leave its current value untouched. The
    // slider's thumb can hit a new edge, but the committed time and preview
    // change only when Current is explicitly adjusted or animation restarts.
    if (this.w.temporal_animate.checked) this.startAnimation();
  }
  temporalSwitch() { if (this.w.temporal_animate.checked) this.startAnimation(); else this.disableAnimation(); }
  startAnimation() {
    this.disableAnimation();
    this.anim = setupAnimation(this.anim.animStart, this.anim.animEnd, this.value('temporal_period'), this.value('temporal_fps'));
    if (!Number.isFinite(this.anim.animAdvance) || !+this.value('temporal_fps')) {
      this.displayError('Unable to use the OpenGL context!'); return;
    }
    this.glTime = this.anim.animState; this.setValue('temporal_current', this.glTime);
    this.animTimer = setInterval(() => {
      if (this.exporting) return;
      this.glTime = advanceAnimation(this.anim, this.selected('TemporalStyle'));
      this.setValue('temporal_current', this.glTime); this.redraw();
    }, Math.trunc(1000 / this.value('temporal_fps')));
    this.redraw();
  }
  disableAnimation() { clearInterval(this.animTimer); }
  pauseForTimeline() {
    this.w.temporal_animate.checked = false;
    this.disableAnimation();
  }
  buttonPress(event) {
    if (event.ctrlKey) {
      // Both handlers were connected to button_press, but the first returns true: the drag stays active after release.
      this.mouseDragStart = this.mousePosition(event);
      this.mouseDragOrig = [f(this.value('coord_cursor_x')), f(this.value('coord_cursor_y'))];
      this.mouseDrag = true;
    } else { this.mouseDrag = false; this.mouseMove(event); }
  }
  mousePosition(event) {
    const rect = this.w.draw_area.getBoundingClientRect();
    return this.glMvp.screenFromMouse([event.clientX - rect.left, event.clientY - rect.top]);
  }
  mouseMove(event) {
    let point = this.mousePosition(event);
    if (this.mouseDrag) point = point.map((v, i) => f(this.mouseDragOrig[i] + f(v - this.mouseDragStart[i])));
    this.setValue('coord_cursor_x', point[0]); this.setValue('coord_cursor_y', point[1]);
  }
  glResize() {
    const canvas = this.w.draw_area;
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth)); canvas.height = Math.max(1, Math.floor(canvas.clientHeight));
    this.glMvp.setScreenSize(canvas.width, canvas.height);
    this.gl.viewport(0, 0, canvas.width, canvas.height); this.redraw();
  }
  redraw() {
    if (!this.w.export_resolution.options.length || this.exporting) return;
    this.glRender();
  }
  glRender() {
    const gl = this.gl;
    gl.clearColor(1, 0, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); this.glProgram.use();
    const uniform = name => this.glProgram.getUniformLocation(name);
    this.glSampler.use(uniform('colorS'));
    this.glMvp.setWindow([this.value('coord_left'), this.value('coord_top')], [this.value('coord_right'), this.value('coord_bottom')]);
    gl.uniformMatrix4fv(uniform('mvp'), false, this.glMvp.data());
    gl.uniform1f(uniform('inputTime'), this.glTime); gl.uniform1f(uniform('seed'), f(this.value('random_seed')));
    gl.uniform2fv(uniform('funT'), funTransform(this.value('color_start'), this.value('color_end')));
    gl.uniform2f(uniform('cursorPos'), f(this.value('coord_cursor_x')), f(this.value('coord_cursor_y')));
    const prefix = this.selected('CoordStyle') === 1 ? 'coord_polar_add' : 'coord_circular_add';
    gl.uniform2f(uniform('additional'), f(this.value(`${prefix}_x`)), f(this.value(`${prefix}_y`)));
    this.glPlane.render(); gl.flush();
  }
  prepareExportStructures() {
    const gl = this.gl, [width, height] = this.value('export_resolution').split('x').map(Number);
    const supersample = Math.trunc(this.value('export_supersampling'));
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Unable to prepare framebuffer/texture!');
    if (width * supersample > gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || height * supersample > gl.getParameter(gl.MAX_RENDERBUFFER_SIZE))
      throw new Error('Unable to render image, try lowering the supersampling value!');
    const rb = gl.createRenderbuffer(), sfbo = gl.createFramebuffer(), texture = gl.createTexture(), rfbo = gl.createFramebuffer();
    const structures = {rb, sfbo, texture, rfbo, width, height, supersample};
    try {
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA16F, width * supersample, height * supersample);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sfbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Unable to prepare framebuffer/texture!');
      gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rfbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Unable to prepare framebuffer/texture!');
      if (gl.getError() !== gl.NO_ERROR) throw new Error('Unable to render image, try lowering the supersampling value!');
      this.glMvp.setScreenSize(width * supersample, height * supersample);
      gl.viewport(0, 0, width * supersample, height * supersample);
      return structures;
    } catch (err) { this.destroyExportStructures(structures); throw err; }
  }
  resolveFramebuffer(s) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, s.sfbo); this.glRender();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.sfbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.rfbo);
    gl.blitFramebuffer(0, 0, s.width * s.supersample, s.height * s.supersample, 0, 0, s.width, s.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.rfbo);
    const floats = new Float32Array(s.width * s.height * 4);
    gl.readPixels(0, 0, s.width, s.height, gl.RGBA, gl.FLOAT, floats);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Unable to render image, try lowering the supersampling value!');
    // glGetTexImage has the bottom row first; ImageMagick uses that row as the top. Do not flip.
    return Uint8Array.from(floats, v => Math.max(0, Math.min(255, Math.floor(v * 255 + 0.5))));
  }
  destroyExportStructures(s) {
    const gl = this.gl;
    if (s) { gl.deleteFramebuffer(s.sfbo); gl.deleteFramebuffer(s.rfbo); gl.deleteTexture(s.texture); gl.deleteRenderbuffer(s.rb); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.glMvp.setScreenSize(this.w.draw_area.width, this.w.draw_area.height);
    gl.viewport(0, 0, this.w.draw_area.width, this.w.draw_area.height);
  }
}
