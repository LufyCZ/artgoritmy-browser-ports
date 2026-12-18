export function swingWheelDistance(mode,delta,block,unit=1) {
    if(mode===WheelEvent.DOM_DELTA_LINE)return delta*unit;
    // Swing uses one block per block event. A pixel-mode browser event
    // has no notch count, so it represents one default three-unit notch.
    return Math.sign(delta)*(mode===WheelEvent.DOM_DELTA_PAGE?block:3*unit);
}

export function installSwingWheelScrolling(viewport, scrollBy = (horizontal,distance)=>{
    if(horizontal)viewport.scrollLeft+=distance;
    else viewport.scrollTop+=distance;
}) {
    viewport.addEventListener('wheel',event=>{
        if(event.defaultPrevented||event.ctrlKey)return;
        const mode=event.deltaMode;
        const vertical=viewport.scrollHeight>viewport.clientHeight;
        const horizontal=event.shiftKey||!event.deltaY||!vertical;
        const delta=horizontal?(event.deltaX||event.deltaY):event.deltaY;
        if(!delta||horizontal&&viewport.scrollWidth<=viewport.clientWidth)return;
        event.preventDefault();
        const extent=horizontal?viewport.clientWidth:viewport.clientHeight;
        const distance=swingWheelDistance(mode,delta,extent);
        scrollBy(horizontal,distance);
    },{passive:false});
}
