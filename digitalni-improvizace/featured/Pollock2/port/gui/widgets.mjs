export const el=(tag,attrs={},...children)=>{const e=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(k.startsWith('on'))e.addEventListener(k.slice(2).toLowerCase(),v);else if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k==='html')e.innerHTML=v;else if(k in e)e[k]=v;else e.setAttribute(k,v);}for(const c of children.flat())if(c!=null)e.append(c.nodeType?c:document.createTextNode(c));return e;};
export const button=(text,fn,title=text)=>el('button',{type:'button',text,title,onclick:fn});
export function spin(value,min,max,step=1,change=()=>{},label='',decimals=null) {const n=el('input',{type:'number',value,min,max,step,'aria-label':label});n.addEventListener('change',()=>{let v=Number(n.value);if(!Number.isFinite(v))v=value;v=Math.min(max,Math.max(min,v));if(decimals!==null)v=Number(v.toFixed(decimals));else if(step===1)v=Math.trunc(v);n.value=v;change(v);});return n;}
export function bindSpinButtons(arrows,step){
  const [up,down]=arrows.children;
  let delayed,repeat,held;
  const stopRepeat=()=>{
    clearTimeout(delayed);
    clearInterval(repeat);
    repeat=held=undefined;
  };
  const pressArrow=(arrow,amount)=>{
    stopRepeat();
    held=arrow;
    step(amount);
    const advance=()=>{
      if(arrow.disabled||!arrows.isConnected)stopRepeat();
      else step(amount);
    };
    delayed=setTimeout(()=>{
      repeat=setInterval(advance,150);
      advance();
    },500);
  };
  for(const [arrow,amount] of [[up,1],[down,-1]]){
    arrow.tabIndex=-1;
    arrow.onclick=event=>{if(!event.detail)step(amount);};
    arrow.onpointerdown=event=>{
      if(event.button||arrow.disabled)return;
      event.preventDefault();
      arrows.setPointerCapture(event.pointerId);
      pressArrow(arrow,amount);
    };
  }
  arrows.onpointermove=event=>{
    if(repeat===undefined)return; // Qt checks hover after entering the repeat phase.
    const arrow=document.elementFromPoint(event.clientX,event.clientY);
    if(arrow===held)return;
    if((arrow===up||arrow===down)&&!arrow.disabled)pressArrow(arrow,arrow===up?1:-1);
    else stopRepeat();
  };
  arrows.onpointerup=arrows.onpointercancel=arrows.onlostpointercapture=stopRepeat;
}
export function iconButton(icon,title,fn){return el('button',{type:'button',title,'aria-label':title,onclick:fn},el('img',{src:`app/src/images/${icon}.png`,alt:''}));}
export function floatingPanel(title,body,close,cls=''){const header=el('header',{class:'panel-title'},el('span',{text:title}),button('×',close,title));const panel=el('section',{class:`panel ${cls}`},header,body);draggable(panel,header);return panel;}
export function draggable(panel,handle){
  handle.addEventListener('pointerdown',startEvent=>{
    if(startEvent.target.closest('button')||startEvent.button)return;
    const r=panel.getBoundingClientRect(),start={x:startEvent.clientX,y:startEvent.clientY,dx:startEvent.clientX-r.left,dy:startEvent.clientY-r.top};
    let moving=false;
    handle.setPointerCapture(startEvent.pointerId);
    const move=e=>{
      if(!moving){
        if(Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)<10)return;
        moving=true;panel.onDragStart?.(startEvent);
        // Undocking reparents the title bar and clears its pointer capture.
        // Reacquire it on the connected node before the pointer moves again.
        handle.setPointerCapture(e.pointerId);
        Object.assign(panel.style,{position:'fixed',left:r.left+'px',top:r.top+'px',bottom:'auto',margin:'0'});
      }
      panel.style.left=Math.max(0,e.clientX-start.dx)+'px';panel.style.top=Math.max(0,e.clientY-start.dy)+'px';
      panel.onDragMove?.(e);
    };
    const up=e=>{
      handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',up);handle.removeEventListener('pointercancel',up);
      if(!moving)return;
      if(e.type==='pointercancel')panel.onDragCancel?.();
      else panel.onDragEnd?.(e);
    };
    handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',up);handle.addEventListener('pointercancel',up);
  });
}
export function dialog(title,body,choices=['OK','Cancel'],modal=true,canFinish=()=>true){
  const d=el('dialog',{class:'qt-dialog'}),content=el('div',{class:'dialog-content'},body),footer=el('footer',{class:'dialog-buttons'});let resolve;
  const promise=new Promise(r=>{resolve=r;});const finish=choice=>{if(!canFinish(choice))return;d.close();d.remove();resolve(choice);};
  const head=el('header',{class:'panel-title'},el('span',{text:title}),button('×',()=>finish(null),'Close'));
  for(const c of choices)footer.append(button(c,()=>finish(c)));d.append(head,content,footer);document.body.append(d);d.addEventListener('cancel',e=>{e.preventDefault();finish(null);});if(modal)d.showModal();else d.show();draggable(d,head);return {element:d,promise,finish,body:content,footer};
}
export function message(title,html,ok='OK'){return dialog(title,el('div',{html}),[ok]).promise;}
export function download(bytes,name,type='application/octet-stream'){const url=URL.createObjectURL(bytes instanceof Blob?bytes:new Blob([bytes],{type}));const a=el('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
