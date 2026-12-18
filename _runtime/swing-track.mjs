// Toolkit-style track paging for sliders. Swing Metal defaults
// to single-step paging.
export function bindRangeTrackPaging(input,{thumbWidth=16,trackStep=1,holdDelay=300,repeatDelay=100,vertical=false,inverted=false}={}){
  const reversed=vertical!==inverted;
  const trackValue=reversed?-trackStep:trackStep;
  const coordinate=event=>vertical?event.clientY:event.clientX;
  const move=delta=>{
    const old=input.value;
    input.value=Number(old)+delta;
    if(input.value!==old)input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  // Leave thumb dragging and touch interaction to the native input.
  const sideOfThumb=position=>{
    const rect=input.getBoundingClientRect(),half=thumbWidth/2;
    const min=Number(input.min),span=Number(input.max)-min;
    const fraction=(Number(input.value)-min)/span;
    const start=vertical?rect.top:rect.left,length=vertical?rect.height:rect.width;
    const center=start+half+(length-2*half)*(reversed?1-fraction:fraction);
    return position<center-half?-1:position>center+half?1:0;
  };
  let press=null;
  const stop=()=>{if(press)clearTimeout(press.timer);press=null;};
  const repeat=()=>{
    if(!press||!input.isConnected||input.disabled||sideOfThumb(press.position)!==press.direction){
      stop();return;
    }
    move(press.direction*trackValue);
    press.timer=setTimeout(repeat,repeatDelay);
  };
  input.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.pointerType!=='mouse'||input.disabled)return;
    const position=coordinate(e);
    const direction=sideOfThumb(position);
    if(!direction)return;
    e.preventDefault();
    input.focus({preventScroll:true});
    input.setPointerCapture(e.pointerId);
    move(direction*trackValue);
    press={id:e.pointerId,position,direction,timer:setTimeout(repeat,holdDelay)};
  });
  input.addEventListener('pointermove',e=>{if(press?.id===e.pointerId)press.position=coordinate(e);});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])
    input.addEventListener(name,e=>{if(press?.id===e.pointerId)stop();});
  return input;
}
export { bindRangeTrackPaging as swingTrack };
