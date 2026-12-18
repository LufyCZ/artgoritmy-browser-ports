const columns = 16;
const cellCount = columns * columns;
const column = index => index % columns;
const row = index => Math.floor(index / columns);
const bounded = value => Math.max(0, Math.min(columns - 1, value));

export function bindCharsetGrid(grid, label, apply) {
  let caret=0, anchor=0, end=0;
  let drag=null;
  const buttons=Array.from({length:cellCount},(_,index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.title=String(index);
    button.tabIndex=-1;
    button.setAttribute('aria-label',`Character ${index}`);
    button.dataset.char=String(index);
    return button;
  });
  grid.replaceChildren(...buttons);
  grid.setAttribute('role','group');
  grid.setAttribute('aria-label',label);
  grid.tabIndex=0;

  function range() {
    const left=Math.min(column(anchor),column(end)), right=Math.max(column(anchor),column(end));
    const top=Math.min(row(anchor),row(end)), bottom=Math.max(row(anchor),row(end));
    return index=>column(index)>=left && column(index)<=right && row(index)>=top && row(index)<=bottom;
  }
  function showRange() {
    const inside=range();
    buttons.forEach((button,index)=>{
      button.classList.toggle('mark',inside(index));
      button.classList.toggle('caret',index===caret);
    });
  }
  function pointerCell(event) {
    const box=grid.getBoundingClientRect();
    const x=Math.floor((event.clientX-box.left-grid.clientLeft+grid.scrollLeft)/16);
    const y=Math.floor((event.clientY-box.top-grid.clientTop+grid.scrollTop)/16);
    return bounded(x)+bounded(y)*columns;
  }
  grid.addEventListener('pointerdown',event=>{
    if(event.button!==0 || !event.isPrimary || drag || !event.target.closest('button[data-char]'))return;
    event.preventDefault();
    grid.focus();
    grid.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,caret,anchor,end};
    end=pointerCell(event);
    if(!event.shiftKey)caret=end;
    anchor=caret;
    showRange();
  });
  grid.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    end=pointerCell(event);
    showRange();
  });
  grid.addEventListener('pointerup',event=>{
    if(event.pointerId!==drag?.id || event.button!==0)return;
    end=pointerCell(event);
    drag=null;
    showRange();
    apply(range());
  });
  grid.addEventListener('lostpointercapture',event=>{
    if(event.pointerId!==drag?.id)return;
    ({caret,anchor,end}=drag);
    drag=null;
    showRange();
  });
  grid.addEventListener('contextmenu',event=>event.preventDefault());
  grid.addEventListener('keydown',event=>{
    if(event.ctrlKey || event.altKey || event.metaKey)return;
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!direction)return;
    event.preventDefault();
    const [dx,dy]=direction;
    caret=bounded(column(caret)+dx)+bounded(row(caret)+dy)*columns;
    end=caret;
    if(!event.shiftKey)anchor=caret;
    showRange();
  });
  showRange();
  return buttons;
}
