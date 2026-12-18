// QWheelEvent uses angle units (120 per detent), not the distance scrolled.
const detent=120;

export function wheelMotion(event){
  const mode=event.deltaMode;
  const x=event.deltaX??0,y=event.deltaY??0;
  const horizontal=Math.abs(x)>Math.abs(y);
  const distance=horizontal?x:y;
  if(!Number.isFinite(distance)||distance===0)return {angle:0,horizontal};
  const axisAngle=horizontal?event.wheelDeltaX:event.wheelDeltaY;
  const legacy=axisAngle??event.wheelDelta;
  if(Number.isFinite(legacy)&&Math.sign(legacy)===-Math.sign(distance))return {angle:legacy,horizontal};
  // Approximate a detent as 100 CSS pixels, three lines, or a page when
  // the browser does not provide angle information.
  return {angle:-distance*(mode===1?40:mode===2?120:1.2),horizontal};
}

// Qt's horizontal sliders invert the horizontal wheel angle again, so a
// rightward notch increases the value. The renderer uses the angle as-is.
export function bindSliderWheel(input,pageStep){
  let remainder=0;
  input.addEventListener('wheel',event=>{
    if(input.matches(':disabled'))return;
    const {angle,horizontal}=wheelMotion(event);
    if(!angle)return;
    event.preventDefault();
    const offset=(horizontal?-angle:angle)/detent;
    let steps;
    if(event.ctrlKey||event.shiftKey){
      remainder=0;
      steps=Math.trunc(offset*pageStep);
    }else{
      if(offset*remainder<0)remainder=0;
      // The reference Windows host scrolls three lines for one detent.
      remainder+=3*offset*Number(input.step);
      steps=Math.trunc(remainder);
      remainder-=steps;
    }
    const change=Math.max(-pageStep,Math.min(steps,pageStep));
    if(!change)return;
    const before=input.value;
    input.value=Number(before)+change;
    if(input.value===before){remainder=0;return;}
    input.dispatchEvent(new Event('input',{bubbles:true}));
  },{passive:false});
}
