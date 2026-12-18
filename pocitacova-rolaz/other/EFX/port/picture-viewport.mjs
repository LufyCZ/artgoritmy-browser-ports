import {bindScrollbar} from '../../../../_runtime/win32-scrollbar.mjs';
import {el} from './ui.mjs';

function pictureScrollbar(direction, area, arrows) {
  const bar=el('div',{class:'picture-scrollbar '+direction,role:'scrollbar',
    'aria-controls':area.id,'aria-label':direction==='horizontal'?'Horizontal picture scroll':'Vertical picture scroll',
    'aria-orientation':direction,'aria-valuemin':'0'});
  const track=el('div',{class:'scroll-track'});
  track.append(el('div',{class:'scroll-thumb'}));
  bar.append(el('span',{'aria-hidden':'true'},arrows[0]),track,el('span',{'aria-hidden':'true'},arrows[1]));
  bar.hidden=true;
  return bar;
}

export function bindPictureViewport(frame, area, canvas) {
  const horizontal=pictureScrollbar('horizontal',area,['◀','▶']);
  const vertical=pictureScrollbar('vertical',area,['▲','▼']);
  frame.append(horizontal,vertical);
  const thickness=parseFloat(getComputedStyle(frame).getPropertyValue('--picture-scrollbar-size'));
  const options={lineStep:8,roundDragOrigin:true,inclusiveThumbPage:true};
  const syncHorizontal=bindScrollbar(horizontal,value=>{
    area.scrollLeft=value;
    sync();
  },options);
  const syncVertical=bindScrollbar(vertical,value=>{
    area.scrollTop=value;
    sync();
  },options);

  function sync() {
    const {clientWidth,clientHeight,scrollWidth,scrollHeight,scrollLeft,scrollTop}=area;
    syncHorizontal(scrollLeft,scrollWidth-clientWidth,Math.max(1,clientWidth));
    syncVertical(scrollTop,scrollHeight-clientHeight,Math.max(1,clientHeight));
  }

  function layout() {
    const {clientWidth,clientHeight}=frame;
    const wide=canvas.width>clientWidth;
    const tall=canvas.height>clientHeight;
    horizontal.hidden=!(wide||(tall&&canvas.width>clientWidth-thickness));
    vertical.hidden=!(tall||(wide&&canvas.height>clientHeight-thickness));
    sync();
  }

  area.addEventListener('scroll',sync);
  const observer=new ResizeObserver(layout);
  observer.observe(frame);
  observer.observe(canvas);
  layout();
  return ()=>observer.disconnect();
}
