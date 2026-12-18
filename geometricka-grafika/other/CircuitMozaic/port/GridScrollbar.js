// VCL TDrawGrid scrolls by cells and commits a thumb drag on release.
export function bindGridScrollbar(bar, change, focusGrid) {
  const horizontal=bar.dataset.axis==='horizontal';
  const track=bar.querySelector('.gridScrollTrack');
  const thumb=bar.querySelector('.gridScrollThumb');
  const axis=horizontal?'left':'top', dimension=horizontal?'width':'height';
  const coordinate=event=>horizontal?event.clientX:event.clientY;
  const limit=value=>Math.max(0,Math.min(maximum,value));
  let maximum=0, page=1, position=0;
  let pointer, drag, timer, repeat, cursor;

  function draw(value=position) {
    const travel=track.getBoundingClientRect()[dimension]-thumb.getBoundingClientRect()[dimension];
    thumb.style[axis]=(maximum?Math.round(Math.max(0,travel)*value/maximum):0)+'px';
  }
  function stop() {
    clearTimeout(timer);
    clearInterval(repeat);
    pointer=undefined;
    drag=undefined;
    draw();
  }
  function step(amount) {
    const next=limit(position+amount);
    if(next!==position)change(next);
  }
  bar.onpointerdown=event=>{
    if(event.button!==0 || !event.isPrimary || pointer!==undefined || !maximum)return;
    event.preventDefault();
    focusGrid();
    pointer=event.pointerId;
    bar.setPointerCapture(pointer);
    cursor=coordinate(event);
    if(event.target===thumb) {
      drag={grab:cursor-thumb.getBoundingClientRect()[axis],value:position};
      return;
    }
    const direction=Number(event.target.dataset.step);
    const scroll=direction?()=>step(direction):()=>{
      const bounds=thumb.getBoundingClientRect();
      if(cursor<bounds[axis])step(-page);
      else if(cursor>=bounds[axis]+bounds[dimension])step(page);
    };
    scroll();
    timer=setTimeout(()=>{repeat=setInterval(scroll,80);},400);
  };
  bar.onpointermove=event=>{
    if(event.pointerId!==pointer)return;
    cursor=coordinate(event);
    if(!drag)return;
    const bounds=track.getBoundingClientRect();
    const travel=bounds[dimension]-thumb.getBoundingClientRect()[dimension];
    if(travel<=0)return;
    drag.value=limit(Math.round((cursor-bounds[axis]-drag.grab)*maximum/travel));
    draw(drag.value);
  };
  bar.onpointerup=event=>{
    if(event.pointerId!==pointer)return;
    if(drag && drag.value!==position)change(drag.value);
    stop();
  };
  bar.onpointercancel=bar.onlostpointercapture=event=>{
    if(event.pointerId===pointer)stop();
  };
  bar.oncontextmenu=event=>event.preventDefault();

  return {
    update(value, total, visible) {
      maximum=Math.max(0,total-visible);
      page=Math.max(1,visible-1);
      position=limit(value);
      bar.hidden=maximum===0;
      bar.setAttribute('aria-valuemax',maximum);
      bar.setAttribute('aria-valuenow',position);
      if(!drag)draw();
    },
    stop,
  };
}
