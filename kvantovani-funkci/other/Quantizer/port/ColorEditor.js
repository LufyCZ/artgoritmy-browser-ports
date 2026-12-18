const clamp = value => Math.max(0, Math.min(1, value));
const hex = rgb => rgb.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const cssRgb = ([r,g,b,a=1]) => `rgba(${r*255}, ${g*255}, ${b*255}, ${a})`;

function hsv([r,g,b]) {
  const high = Math.max(r,g,b), low = Math.min(r,g,b), d = high-low;
  if (!d) return [0,0,high];
  let h = high===r ? (g-b)/d : high===g ? 2+(b-r)/d : 4+(r-g)/d;
  h /= 6;
  return [h<0?h+1:h,d/high,high];
}

function rgb([h,s,v]) {
  if (!s) return [v,v,v];
  h = (h===1?0:h)*6;
  const sector = Math.floor(h), fraction = h-sector;
  const p = v*(1-s), q = v*(1-s*fraction), t = v*(1-s*(1-fraction));
  return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][sector];
}

function parseName(text) {
  const name = text.trim();
  if (/^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{9}|[\da-f]{12})$/i.test(name)) {
    const digits = (name.length-1)/3, scale = 16**digits-1;
    return [0,1,2].map(i=>parseInt(name.slice(1+i*digits,1+(i+1)*digits),16)/scale);
  }
  const tuple = /^rgba?\(\s*([^()]*)\s*\)$/i.exec(name);
  if (tuple) {
    const items = tuple[1].split(',').map(p=>p.trim());
    if (items.length !== (name.toLowerCase().startsWith('rgba')?4:3) ||
        items.some(item=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?%?$/.test(item))) return null;
    return items.slice(0,3).map(p=>clamp(parseFloat(p)/(p.endsWith('%')?100:255)));
  }
  if (/^[a-z]+$/i.test(name) && CSS.supports('color',name)) {
    const context = document.createElement('canvas').getContext('2d');
    context.fillStyle = name;
    const value = context.fillStyle;
    if (value.startsWith('#')) return parseName(value);
  }
  return null;
}

function el(tag, name, className) {
  const node=document.createElement(tag);
  if (name) node.setAttribute('aria-label',name);
  if (className) node.className=className;
  return node;
}

export function createColorEditor(initial) {
  let channels = [...hsv(initial), (initial[3] ?? 1)];
  let draft=false, popup=null, popupAnchor=null;
  const element=el('div',null,'gtk-color-editor');
  const sample=el('div','Selected color','gtk-color-sample');
  const entry=el('input','Color Name','gtk-color-name');
  entry.type='text';entry.autocomplete='off';entry.spellcheck=false;
  const hue=el('div','Hue','gtk-color-scale gtk-color-hue');
  const alpha=el('div','Alpha','gtk-color-scale gtk-color-alpha');
  const plane=el('div','Saturation and value','gtk-color-plane');
  const axis=el('i',null,'gtk-color-crosshair');
  const hThumb=el('i',null,'gtk-color-thumb'),aThumb=el('i',null,'gtk-color-thumb');
  hue.append(hThumb);alpha.append(aThumb);plane.append(axis);
  element.append(sample,entry,hue,plane,alpha);
  for (const widget of [hue,plane,alpha]) widget.tabIndex=0;
  plane.setAttribute('role','group');
  for(const [slider,orientation] of [[hue,'vertical'],[alpha,'horizontal']]){
    slider.setAttribute('role','slider'); slider.setAttribute('aria-orientation',orientation);
    slider.setAttribute('aria-valuemin','0');slider.setAttribute('aria-valuemax','100');
  }

  function selected(){return [...rgb(channels),channels[3]];}
  function redraw(){
    const [h,s,v,a]=channels,color=selected();
    sample.style.setProperty('--swatch',cssRgb(color));
    plane.style.setProperty('--hue',cssRgb(rgb([h,1,1])));
    plane.style.setProperty('--v',v*100+'%');plane.style.setProperty('--s',(1-s)*100+'%');
    hue.style.setProperty('--position',h*100+'%');alpha.style.setProperty('--position',a*100+'%');
    alpha.style.setProperty('--opaque',cssRgb([...color.slice(0,3),1]));
    alpha.style.setProperty('--transparent',cssRgb([...color.slice(0,3),0]));
    hue.setAttribute('aria-valuenow',h*100);alpha.setAttribute('aria-valuenow',a*100);
    entry.value='#'+hex(color);draft=false;
  }
  function applyName(){
    if(!draft)return;
    const color=parseName(entry.value);
    draft=false;
    if(color){channels.splice(0,3,...hsv(color));redraw();}
  }
  entry.addEventListener('input',()=>{draft=true;});
  entry.addEventListener('blur',applyName);
  entry.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyName();}});

  function closePopup(restore=false){
    if (!popup) return false;
    const anchor=popupAnchor;
    popup.remove();popup=null;popupAnchor=null;
    if(restore)anchor.focus({preventScroll:true});
    return true;
  }
  function showPopup(anchor,specs){
    if (popupAnchor===anchor){closePopup(true);return;}
    closePopup();
    popupAnchor=anchor;
    popup=el('div',null,'gtk-color-channel-popup');
    popup.dataset.anchor=anchor===hue?'hue':anchor===alpha?'alpha':'plane';
    const inputs=[];
    for(const [short,name,index] of specs){
      const label=el('label');label.textContent=short;
      const spinner=el('input',name);spinner.type='number';spinner.min=0;spinner.max=100;spinner.step=1;
      spinner.value=Math.round(channels[index]*100);
      const apply=()=>{
        if(spinner.value==='')return;
        channels[index]=clamp(Number(spinner.value)/100);
        redraw();
        spinner.value=Math.round(channels[index]*100);
      };
      spinner.addEventListener('change',apply);
      spinner.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply();}});
      label.append(spinner);popup.append(label);inputs.push(spinner);
    }
    element.append(popup);
    inputs[0].focus({preventScroll:true});inputs[0].select();
  }
  const planeFields=[['S','Saturation',1],['V','Value',2]];
  const registers=[[plane,planeFields],[hue,[['H','Hue',0]]],[alpha,[['A','Alpha',3]]]];
  for(const [widget,fields] of registers){
    widget.addEventListener('contextmenu',e=>{
      e.preventDefault();
      if(widget===plane)showPopup(widget,fields);
      else widget.focus({preventScroll:true});
    });
    widget.addEventListener('keydown',e=>{
      if(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)){
        e.preventDefault();
        showPopup(widget,fields);
      }
    });
  }
  element.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&closePopup(true)){e.preventDefault();e.stopPropagation();}
  });
  element.addEventListener('pointerdown',e=>{if(popup&&!popup.contains(e.target))closePopup();},true);

  function drag(widget,update){
    let pointer=null;
    widget.addEventListener('pointerdown',e=>{
      if(e.button!==0||pointer!==null)return;
      applyName();
      pointer=e.pointerId;
      widget.setPointerCapture(pointer);
      widget.focus({preventScroll:true}); update(e,true);
    });
    widget.addEventListener('pointermove',e=>{if(e.pointerId===pointer)update(e,false);});
    widget.addEventListener('lostpointercapture',()=>{pointer=null;});
  }
  drag(plane,e=>{
    const rect=plane.getBoundingClientRect();
    channels[1]=clamp(1-Math.floor(e.clientY-rect.top)/rect.height);
    channels[2]=clamp(Math.floor(e.clientX-rect.left)/rect.width);
    redraw();
  });
  plane.addEventListener('keydown',e=>{
    const map={ArrowUp:[1,1],ArrowDown:[1,-1],ArrowLeft:[2,-1],ArrowRight:[2,1]};
    if(!Object.hasOwn(map,e.key))return;
    e.preventDefault();
    const [index,direction]=map[e.key];
    channels[index]=clamp(channels[index]+direction*(e.altKey ? .1 : .01));
    redraw();
  });
  for(const [widget,index,vertical] of [[hue,0,true],[alpha,3,false]]){
    let grab=null;
    drag(widget,(e,start)=>{
      const rect=widget.getBoundingClientRect(),size=vertical?rect.height:rect.width;
      const offset=Math.floor(vertical?e.clientY-rect.top:e.clientX-rect.left);
      // GTK's color scale has a one-pixel trough border and two-pixel
      // slider allocation. A trough click warps, then uses that integer
      // slider coordinate to initialize the grab.
      const trough=size-2, travel=Math.max(1,trough-2);
      if(start){
        if(Math.abs(offset-Math.round(trough*channels[index]+1))<=9){
          grab={pointer:offset,top:channels[index]*travel+1};
          return;
        }
        const low=Math.max(0,offset-3),high=Math.max(0,offset-1);
        grab={pointer:offset,top:Math.floor(trough*(low+high)/(2*travel))};
      }
      channels[index]=clamp((grab.top+offset-grab.pointer-1)/travel);
      redraw();
    });
    widget.addEventListener('keydown',e=>{
      const steps=vertical?{ArrowUp:-.01,ArrowDown:.01,PageUp:-.1,PageDown:.1}:
        {ArrowLeft:-.01,ArrowRight:.01,PageUp:.1,PageDown:-.1};
      if(e.key==='Home')channels[index]=0;
      else if(e.key==='End')channels[index]=1;
      else if(Object.hasOwn(steps,e.key))channels[index]=clamp(channels[index]+steps[e.key]);
      else return;
      e.preventDefault();redraw();
    });
  }

  redraw();
  return {element,focus:()=>entry.focus(),getColor:()=>{applyName();return selected();}};
}
