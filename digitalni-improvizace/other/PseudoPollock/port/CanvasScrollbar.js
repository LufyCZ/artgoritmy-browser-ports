const thickness = 17;
const leadingArrow = 15;
const trailingArrow = 16;
const float = Math.fround;

export class CanvasScrollbar {
  static thickness = thickness;

  constructor(viewport, axis, horizontal, repaint) {
    this.axis = axis;
    this.horizontal = horizontal;
    this.repaint = repaint;
    this.element = document.createElement('div');
    this.element.className = 'canvas-scrollbar';
    this.element.dataset.axis = horizontal ? 'horizontal' : 'vertical';
    this.element.hidden = true;
    const arrow = (direction, label, character) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.dataset.step = direction;
      button.setAttribute('aria-label',`Scroll ${label}`);
      button.textContent = character;
      return button;
    };
    this.track = document.createElement('div');
    this.track.className = 'canvas-scroll-track';
    this.thumb = document.createElement('div');
    this.thumb.className = 'canvas-scroll-thumb';
    this.thumb.setAttribute('role','scrollbar');
    this.thumb.setAttribute('aria-label',horizontal ? 'Horizontal canvas scrollbar' : 'Vertical canvas scrollbar');
    this.thumb.setAttribute('aria-controls',viewport.id);
    this.thumb.setAttribute('aria-orientation',this.element.dataset.axis);
    this.thumb.setAttribute('aria-valuemin','0');
    this.track.append(this.thumb);
    this.element.append(arrow(-1,horizontal ? 'left' : 'up',horizontal ? '◀' : '▲'),this.track,
      arrow(1,horizontal ? 'right' : 'down',horizontal ? '▶' : '▼'));
    viewport.after(this.element);
    this.bindPointer();
  }

  layout(width,height,visible) {
    this.element.hidden = !visible;
    if (!visible) return;
    this.viewportExtent = this.horizontal ? width : height;
    Object.assign(this.element.style,this.horizontal ?
      { top: `${height}px`, width: `${width}px` } : { left: `${width}px`, height: `${height}px` });
    this.update();
  }

  update() {
    if (this.element.hidden) return;
    const range = this.axis.maximum();
    const position = this.axis.position();
    const extent = this.viewportExtent;
    const trackLength = Math.max(0,extent - leadingArrow - trailingArrow);
    const ratio = extent ? float(extent / float(range + extent)) : 0;
    this.thumbLength = Math.min(trackLength,Math.max(thickness,Math.floor(float(trackLength * ratio))));
    this.travel = trackLength - this.thumbLength;
    this.thumbOffset = range ? Math.round(float(float(this.travel * float(position)) / float(range))) : 0;
    Object.assign(this.thumb.style,this.horizontal ?
      { width: `${this.thumbLength}px`, left: `${this.thumbOffset}px` } :
      { height: `${this.thumbLength}px`, top: `${this.thumbOffset}px` });
    this.thumb.setAttribute('aria-valuemax',String(range));
    this.thumb.setAttribute('aria-valuenow',String(position));
  }

  scrollTo(position) {
    this.axis.scrollTo(position);
    this.update();
    this.repaint();
  }

  trackPosition(event) {
    const bounds = this.track.getBoundingClientRect();
    return this.horizontal ? event.clientX - bounds.left : event.clientY - bounds.top;
  }

  bindPointer() {
    let pointer, move, timer;
    const stop = () => {
      pointer = undefined;
      move = undefined;
      clearTimeout(timer);
    };
    this.element.addEventListener('pointerdown',event => {
      if (pointer !== undefined || !event.isPrimary || event.button !== 0 || !this.axis.maximum()) return;
      event.preventDefault();
      pointer = event.pointerId;
      this.element.setPointerCapture(pointer);
      let point = this.trackPosition(event);
      if (event.target === this.thumb) {
        const offset = point - this.thumbOffset;
        move = next => {
          if (!this.travel) return;
          const pixel = Math.max(0,Math.min(this.travel,next - offset));
          const value = pixel === this.travel ? this.axis.maximum() :
            Math.round(float(float(pixel / this.travel) * float(this.axis.maximum())));
          this.scrollTo(value);
        };
        return;
      }
      const step = Number(event.target.dataset.step);
      const direction = step || (point < this.thumbOffset ? -1 : 1);
      move = next => { point = next; };
      const advance = delay => {
        const edge = this.thumbOffset + (direction > 0 ? this.thumbLength : 0);
        if (step || (point - edge) * direction > 0) {
          this.scrollTo(this.axis.position() + direction * (step ? 1 : this.viewportExtent));
        }
        timer = setTimeout(() => advance(60),delay);
      };
      advance(300);
    });
    this.element.addEventListener('pointermove',event => {
      if (event.pointerId === pointer) move?.(this.trackPosition(event));
    });
    this.element.addEventListener('lostpointercapture',stop);
  }
}
