import {bindScrollbar} from '../../../../_runtime/win32-scrollbar.mjs';

const linePixels=8;
const smoothInterval=12;

function createScrollbar(area,direction,arrows) {
  const bar=document.createElement('div');
  bar.className='result-scrollbar '+direction;
  bar.setAttribute('role','scrollbar');
  bar.setAttribute('aria-controls',area.id);
  bar.setAttribute('aria-label',direction==='horizontal'?'Horizontal Image scroll':'Vertical Image scroll');
  bar.setAttribute('aria-orientation',direction);
  bar.setAttribute('aria-valuemin','0');
  bar.innerHTML='<span aria-hidden="true"></span><div class="scroll-track"><div class="scroll-thumb"></div></div><span aria-hidden="true"></span>';
  bar.firstElementChild.textContent=arrows[0];
  bar.lastElementChild.textContent=arrows[1];
  bar.hidden=true;
  return bar;
}

export function bindResultViewport(area,canvas) {
  const frame=document.createElement('div');
  frame.className='result-viewport';
  const horizontal=createScrollbar(area,'horizontal',['◀','▶']);
  const vertical=createScrollbar(area,'vertical',['▲','▼']);
  area.before(frame);
  frame.append(area,horizontal,vertical);
  const thickness=parseFloat(getComputedStyle(frame).getPropertyValue('--result-scrollbar-size'));
  const options={roundDragOrigin:true,inclusiveThumbPage:true};
  let anchorX=0,anchorY=0,frameWidth=0,frameHeight=0;
  let horizontalTarget,horizontalTimer;
  // The original vertical line step is fixed. Horizontal steps at client
  // widths 390, 466 and 528 are 35, 41 and 47 pixels respectively.
  const updateX=bindScrollbar(horizontal,value=>{
    cancelHorizontalMotion();
    setHorizontalPosition(value);
  },{...options,lineStep:()=>Math.max(1,Math.round(area.clientWidth*.0885)),moveLine:moveHorizontalLine});
  const updateY=bindScrollbar(vertical,value=>{
    area.scrollTop=value;
    sync();
  },{...options,lineStep:linePixels});

  function setHorizontalPosition(value) {
    area.scrollLeft=value;
    sync();
  }
  function cancelHorizontalMotion() {
    clearTimeout(horizontalTimer);
    horizontalTimer=undefined;
    horizontalTarget=undefined;
  }
  function finishHorizontalMotion() {
    if(horizontalTarget===undefined)return;
    const target=horizontalTarget;
    cancelHorizontalMotion();
    setHorizontalPosition(target);
  }
  function moveHorizontalLine(delta) {
    finishHorizontalMotion();
    const maximum=area.scrollWidth-area.clientWidth;
    horizontalTarget=Math.max(0,Math.min(area.scrollLeft+delta,maximum));
    // VCL advances its smooth horizontal line scroll in eight-pixel steps.
    function advance() {
      const target=Math.min(horizontalTarget,area.scrollWidth-area.clientWidth);
      const remaining=target-area.scrollLeft;
      const distance=Math.min(linePixels,Math.abs(remaining));
      setHorizontalPosition(area.scrollLeft+Math.sign(remaining)*distance);
      if(Math.abs(remaining)>linePixels)horizontalTimer=setTimeout(advance,smoothInterval);
      else cancelHorizontalMotion();
    }
    advance();
  }
  function sync() {
    const {clientWidth,clientHeight,scrollWidth,scrollHeight,scrollLeft,scrollTop}=area;
    if(!horizontal.hidden)updateX(scrollLeft,scrollWidth-clientWidth,clientWidth);
    if(!vertical.hidden)updateY(scrollTop,scrollHeight-clientHeight,clientHeight);
  }
  function anchorAtScrollPosition() {
    finishHorizontalMotion();
    anchorX=area.scrollLeft;
    anchorY=area.scrollTop;
    // VCL puts the paint box back at the visible origin and keeps the scroll position.
    canvas.style.marginLeft=anchorX?anchorX+'px':'';
    canvas.style.marginTop=anchorY?anchorY+'px':'';
  }
  function layout() {
    const {clientWidth,clientHeight}=frame;
    if(!clientWidth||!clientHeight)return;
    if(frameWidth&&(frameWidth!==clientWidth||frameHeight!==clientHeight))anchorAtScrollPosition();
    frameWidth=clientWidth;
    frameHeight=clientHeight;
    const width=canvas.width+anchorX,height=canvas.height+anchorY;
    const wide=width>clientWidth;
    const tall=height>clientHeight;
    horizontal.hidden=!(wide||(tall&&width>clientWidth-thickness));
    vertical.hidden=!(tall||(wide&&height>clientHeight-thickness));
    sync();
  }
  frame.addEventListener('wheel',event=>{
    if(!event.ctrlKey&&!event.metaKey)event.preventDefault();
  },{passive:false});
  area.addEventListener('scroll',sync);
  const observer=new ResizeObserver(layout);
  observer.observe(frame);
  observer.observe(canvas);
  return {
    finishHorizontalMotion,
    recenter(){
      if(!frame.clientWidth||!frame.clientHeight)return;
      anchorAtScrollPosition();
      layout();
    },
  };
}
