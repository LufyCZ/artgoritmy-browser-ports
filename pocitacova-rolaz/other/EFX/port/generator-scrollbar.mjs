import {el} from './ui.mjs';

const arrowWidth=17, thumbWidth=17, initialDelay=200, repeatDelay=50;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function generatorScrollbar(host,onChange){
  const left=el('button',{type:'button','aria-label':'Decrease current value',tabindex:'-1'},'‹');
  const right=el('button',{type:'button','aria-label':'Increase current value',tabindex:'-1'},'›');
  const track=el('span',{class:'generator-track','aria-hidden':'true'});
  const thumb=el('span',{class:'generator-thumb'});
  track.append(thumb);host.replaceChildren(left,track,right);
  host.classList.add('generator-scroll');
  host.setAttribute('role','scrollbar');
  host.setAttribute('aria-orientation','horizontal');
  host.setAttribute('aria-label','Generator parameter position');
  let min=0,max=0,value=0,gesture=null,timer=null;

  const travel=()=>Math.max(1,host.clientWidth-2*arrowWidth-thumbWidth);
  const thumbAt=()=>Math.round((value-min)*travel()/Math.max(1,max-min));
  const paint=(offset=thumbAt())=>{thumb.style.left=clamp(offset,0,travel())+'px';};
  function setPosition(next){
    next=clamp(next,min,max);
    const changed=next!==value;
    value=next;
    host.setAttribute('aria-valuenow',String(value));
    paint();
    return changed;
  }
  function apply(next){if(setPosition(next))onChange();}
  function local(event){
    const rect=host.getBoundingClientRect();
    return {x:Math.round(event.clientX-rect.left),y:Math.round(event.clientY-rect.top)};
  }
  function zone({x,y}){
    if(x<0||y<0||x>=host.clientWidth||y>=host.clientHeight)return '';
    if(x<arrowWidth)return 'left-arrow';
    if(x>=host.clientWidth-arrowWidth)return 'right-arrow';
    const start=arrowWidth+thumbAt();
    return x<start?'left-track':x>=start+thumbWidth?'right-track':'thumb';
  }
  function stopTimer(){clearTimeout(timer);timer=null;}
  function repeat(delay){
    stopTimer();
    if(!gesture||zone(gesture.point)!==gesture.zone)return;
    apply(value+(gesture.zone.startsWith('left')?-1:1));
    timer=setTimeout(()=>repeat(repeatDelay),delay);
  }
  function cancel(){
    stopTimer();
    const active=gesture;gesture=null;
    if(active&&host.hasPointerCapture(active.id))host.releasePointerCapture(active.id);
    host.removeAttribute('data-pressed');paint();
  }
  host.addEventListener('pointerdown',event=>{
    if(event.button!==0||gesture)return;
    const point=local(event),hit=zone(point);
    if(!hit)return;
    // The native control has TabStop disabled and does not steal edit focus.
    event.preventDefault();
    gesture={id:event.pointerId,start:point.x,offset:thumbAt(),point,zone:hit};
    host.setPointerCapture(event.pointerId);
    host.dataset.pressed=hit;
    if(hit!=='thumb')repeat(initialDelay);
  });
  host.addEventListener('pointermove',event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const point=local(event);
    gesture.point=point;
    if(gesture.zone==='thumb'){
      const height=host.clientHeight,width=host.clientWidth;
      // Outside the expanded drag area the thumb temporarily snaps back
      // to the drag's starting position. Re-entering resumes the drag.
      const outside=point.x< -2*height||point.x>=width+2*height||point.y< -8*height||point.y>=9*height;
      const x=outside?gesture.start:clamp(point.x,0,width);
      const offset=clamp(gesture.offset+x-gesture.start,0,travel());
      apply(min+Math.round(offset*(max-min)/travel()));
      paint(offset);
    }else if(zone(point)===gesture.zone){
      host.dataset.pressed=gesture.zone;
      if(timer===null)repeat(repeatDelay);
    }else{
      stopTimer();host.removeAttribute('data-pressed');
    }
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(name,event=>{
    if(gesture?.id===event.pointerId)cancel();
  });
  // Keep the labelled arrow buttons operable through accessibility actions.
  for(const [button,delta] of [[left,-1],[right,1]])button.onclick=event=>{
    if(event.detail===0)apply(value+delta);
  };

  return {cancel,setPosition,get position(){return value;},setBounds(lower,upper,position){
    cancel();min=lower;max=upper;
    host.setAttribute('aria-valuemin',String(min));host.setAttribute('aria-valuemax',String(max));
    setPosition(position);
  }};
}
