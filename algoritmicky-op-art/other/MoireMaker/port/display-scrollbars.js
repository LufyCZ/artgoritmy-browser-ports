import {bindScrollbar} from '../../../../_runtime/win32-scrollbar.mjs';

export function bindDisplayScrollbars(panel,horizontal,vertical,corner) {
  const thickness = parseFloat(getComputedStyle(panel).getPropertyValue('--image-scrollbar-size'));
  const options = {lineStep:5,roundDragOrigin:true};
  const updateX = bindScrollbar(horizontal,value=>move('scrollLeft',value),options);
  const updateY = bindScrollbar(vertical,value=>move('scrollTop',value),options);

  function move(axis,value) {
    panel[axis] = value;
    sync();
  }

  function layout(width,height) {
    const availableWidth = panel.offsetWidth - 2*panel.clientLeft;
    const availableHeight = panel.offsetHeight - 2*panel.clientTop;
    const showX = width > availableWidth || (height > availableHeight && width > availableWidth-thickness);
    const showY = height > availableHeight || (width > availableWidth && height > availableHeight-thickness);
    panel.classList.toggle('has-horizontal-scrollbar',showX);
    panel.classList.toggle('has-vertical-scrollbar',showY);
    horizontal.hidden = !showX;
    vertical.hidden = !showY;
    corner.hidden = !(showX && showY);
  }

  function sync() {
    const {clientWidth:width,clientHeight:height} = panel;
    const left = panel.offsetLeft + panel.clientLeft;
    const top = panel.offsetTop + panel.clientTop;
    if (!horizontal.hidden) {
      horizontal.style.left = left+'px';
      horizontal.style.top = top+height+'px';
      horizontal.style.width = width+'px';
      updateX(panel.scrollLeft,panel.scrollWidth-width,width);
    }
    if (!vertical.hidden) {
      vertical.style.left = left+width+'px';
      vertical.style.top = top+'px';
      vertical.style.height = height+'px';
      updateY(panel.scrollTop,panel.scrollHeight-height,height);
    }
    if (!corner.hidden) {
      corner.style.left = left+width+'px';
      corner.style.top = top+height+'px';
    }
  }

  function wheel(event) {
    if (event.metaKey) return;
    const mode = event.deltaMode;
    const modified = event.ctrlKey || event.altKey || event.shiftKey;
    if (event.currentTarget === panel && !modified &&
        (event.deltaX || !event.deltaY || !vertical.hidden || horizontal.hidden)) return;
    // WinForms chooses its vertical bar when present, including with modifiers held.
    event.preventDefault();
    const unit = mode === WheelEvent.DOM_DELTA_LINE ? 40 : 1;
    const byPage = mode === WheelEvent.DOM_DELTA_PAGE;
    const x = event.deltaX + (vertical.hidden ? event.deltaY : 0);
    const y = vertical.hidden ? 0 : event.deltaY;
    panel.scrollBy(x*(byPage ? panel.clientWidth : unit),y*(byPage ? panel.clientHeight : unit));
  }
  for (const target of [panel,horizontal,vertical]) target.addEventListener('wheel',wheel,{passive:false});
  panel.addEventListener('mousedown',event => {
    // The WinForms drawing panel leaves the current editor active.
    if (event.button === 0) event.preventDefault();
  });
  return {layout,sync};
}
