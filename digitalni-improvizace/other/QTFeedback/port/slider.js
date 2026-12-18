export function bindSliderPointer(input,pageStep) {
  const thumbRadius=8;
  input.addEventListener('pointerdown',event=>{
    const middle=event.button===1;
    if((!middle&&event.button!==0)||event.buttons!==(middle?4:1))return;

    const {left,width}=input.getBoundingClientRect();
    const min=Number(input.min),max=Number(input.max);
    const travel=width-2*thumbRadius,range=max-min;
    if(travel<=0||range<=0)return;
    const position=value=>left+thumbRadius+(value-min)*travel/range;
    const valueAt=x=>Math.min(max,Math.max(min,min+Math.round((x-left-thumbRadius)*range/travel)));
    const initial=Number(input.value);
    const thumbHit=Math.abs(event.clientX-position(initial))<=thumbRadius;

    event.preventDefault();
    input.focus();
    const pointer=event.pointerId;
    input.setPointerCapture(pointer);
    let timer;
    let drag;
    function setValue(value) {
      const previous=input.value;
      input.value=value;
      if(input.value!==previous)input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function stop(end) {
      if(end.pointerId!==pointer)return;
      clearTimeout(timer);
      if(drag)input.removeEventListener('pointermove',drag);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])input.removeEventListener(type,stop);
      if(end.type==='pointerup'&&drag&&Number(input.value)!==initial)
        input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])input.addEventListener(type,stop);

    const target=valueAt(event.clientX);
    if(middle||thumbHit){
      if(middle)setValue(target);
      const offset=event.clientX-position(Number(input.value));
      drag=move=>{
        if(move.pointerId===pointer)setValue(valueAt(move.clientX-offset));
      };
      input.addEventListener('pointermove',drag);
      return;
    }

    const increment=Math.sign(target-initial)*pageStep;
    if(!increment)return;
    setValue(initial+increment);
    const repeat=()=>{
      const next=Number(input.value)+increment;
      // QSlider compares the proposed page step to the original press value.
      if(Math.abs(next-target)<2*pageStep){
        setValue(target);
        return;
      }
      setValue(next);
      timer=setTimeout(repeat,50);
    };
    timer=setTimeout(repeat,500);
  });
}
