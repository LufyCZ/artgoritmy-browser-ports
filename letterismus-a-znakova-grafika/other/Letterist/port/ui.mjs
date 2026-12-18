import {Bitmap,SpinEditValue} from './primitives.mjs';
export const controls=new Map(),windows=new Map();let z=2;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function bitmapCanvas(bitmap,canvas=document.createElement('canvas')) {
  canvas.width=bitmap.width;canvas.height=bitmap.height;if(!bitmap.width||!bitmap.height)return canvas;const ctx=canvas.getContext('2d'),image=ctx.createImageData(bitmap.width,bitmap.height);
  for(let i=0;i<bitmap.pixels.length;i++){const c=bitmap.pixels[i];image.data[i*4]=c&255;image.data[i*4+1]=c>>>8&255;image.data[i*4+2]=c>>>16&255;image.data[i*4+3]=255;}
  ctx.putImageData(image,0,0);return canvas;
}
export function canvasBitmap(canvas) {const b=new Bitmap(canvas.width,canvas.height),d=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;for(let i=0;i<b.pixels.length;i++)b.pixels[i]=d[i*4]|d[i*4+1]<<8|d[i*4+2]<<16;return b;}
export function get(form,name) {return controls.get(`${form}.${name}`);}
export function set(form,name,value) {
  const c=get(form,name);if(!c)return;
  if(c.matches('input,select,textarea')){
    c.value=value;
    if(c.matches('[role="spinbutton"]'))syncSpinValue(c);
  }else if(c.input)c.input.checked=!!value;else c.textContent=value;
}
function syncSpinValue(edit) {
  edit.setAttribute('aria-valuenow',SpinEditValue(edit.value,Number(edit.min)));
}
function bindSpinEdit(edit,props,parent) {
  const min=props.MinValue??0,max=props.MaxValue??0,bounded=min!==max;
  edit.min=min;edit.max=max;edit.setAttribute('role','spinbutton');
  if(bounded){
    edit.setAttribute('aria-valuemin',min);
    edit.setAttribute('aria-valuemax',max);
  }
  syncSpinValue(edit);
  const adjust=delta=>{
    const value=(SpinEditValue(edit.value,min)+delta)|0;
    edit.value=bounded?Math.max(min,Math.min(max,value)):value;
    edit.dispatchEvent(new Event('input',{bubbles:true}));
  };
  edit.addEventListener('keydown',event=>{
    if(event.key!=='ArrowUp'&&event.key!=='ArrowDown')return;
    event.preventDefault();
    if(!edit.readOnly)adjust(event.key==='ArrowUp'?1:-1);
  });
  edit.addEventListener('beforeinput',event=>{
    // VCL restricts typed characters but accepts literal clipboard text.
    if(event.inputType==='insertText'&&event.data&&!/^[+\-\d]+$/.test(event.data))event.preventDefault();
  });
  edit.addEventListener('input',()=>syncSpinValue(edit));
  const arrows=el('span','spin-arrows');
  arrows.style.cssText=`left:${(props.Left??0)+(props.Width??26)-16}px;top:${(props.Top??0)+2}px;height:${(props.Height??26)-4}px`;
  for(const [delta,label] of [[1,'Increase'],[-1,'Decrease']]){
    const button=el('button',delta===1?'spin-up':'spin-down');
    button.type='button';button.tabIndex=-1;button.disabled=edit.disabled||edit.readOnly;
    button.setAttribute('aria-label',`${label} ${edit.getAttribute('aria-label')}`);
    button.onpointerdown=event=>event.preventDefault();
    button.onclick=()=>{edit.focus();adjust(delta);};
    arrows.append(button);
  }
  parent.append(arrows);
}
function bindLayerTrackBar(slider) {
  const adjust=delta=>{
    const previous=slider.value;
    slider.value=slider.valueAsNumber+delta;
    if(slider.value!==previous)slider.dispatchEvent(new Event('input',{bubbles:true}));
  };
  slider.addEventListener('keydown',event=>{
    const delta={ArrowUp:-1,ArrowDown:1,PageUp:-2,PageDown:2}[event.key];
    if(!delta)return;
    event.preventDefault();
    adjust(delta);
  });
  slider.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const bounds=slider.getBoundingClientRect();
    const fraction=(slider.valueAsNumber-Number(slider.min))/(Number(slider.max)-Number(slider.min));
    const halfThumb=4;
    const center=halfThumb+fraction*(bounds.width-2*halfThumb);
    const offset=event.clientX-bounds.left-center;
    if(Math.abs(offset)<=halfThumb)return;
    event.preventDefault();
    slider.focus();
    adjust(Math.sign(offset)*2);
  });
}
export function windowFrame(title,width,height,x,y,close) {
  const win=el('section','window');win.style.cssText=`left:${x}px;top:${y}px;width:${width+6}px;`;win.setAttribute('aria-label',title);
  const bar=el('div','titlebar'),text=el('span','',title);bar.append(text);const button=el('button','','×');button.setAttribute('aria-label','Close '+title);button.onclick=()=>close?close():win.hidden=true;bar.append(button);
  const client=el('div','client');client.style.cssText=`width:${width}px;height:${height}px`;win.append(bar,client);document.querySelector('#desktop').append(win);
  win.onpointerdown=()=>win.style.zIndex=++z;
  bar.onpointerdown=e=>{if(e.target===button)return;const r=win.getBoundingClientRect(),dx=e.clientX-r.x,dy=e.clientY-r.y;bar.setPointerCapture(e.pointerId);bar.onpointermove=e=>{win.style.left=Math.max(0,e.clientX-dx)+'px';win.style.top=Math.max(0,e.clientY-dy)+'px';};bar.onpointerup=()=>bar.onpointermove=null;};
  return {win,client,title:text};
}
const invisible=new Set(['TOpenDialog','TSaveDialog','TFontDialog','TColorDialog','TImageList','TMainMenu','TPopupMenu']);
export function createForm(key,tree,handler,{x=40,y=60}={}) {
  const p=tree.props,width=p.ClientWidth??p.Width-8,height=p.ClientHeight??p.Height-34;
  const frame=windowFrame(p.Caption,width,height,x,y,()=>{if(key==='e1'){handler('Exit1Click');return;}frame.win.hidden=true;handler('Close');});frame.win.hidden=true;frame.key=key;windows.set(key,frame);if(p.BorderIcons==='[]')frame.win.querySelector('.titlebar button').hidden=true;
  if(!p.BorderStyle||p.BorderStyle==='bsSizeToolWin'){
    frame.win.classList.add('resizable');frame.win.style.minWidth=Math.min(width+6,300)+'px';frame.win.style.minHeight='100px';
    frame.win.style.height=(height+27+(key==='e1'?20:0))+'px';frame.client.style.width='100%';frame.client.style.height=`calc(100% - ${key==='e1'?41:21}px)`;
  }
  const render=(node,parent)=>{
    const p=node.props,t=node.type;let e,input;
    if(invisible.has(t))return;
    switch(t){
      case 'TGroupBox':e=el('div','group-box');e.append(el('span','legend',p.Caption));break;
      case 'TToolBar':e=el('div','toolbar');break;
      case 'TToolButton':
        if(p.Style==='tbsDivider'||p.Style==='tbsSeparator'){e=el('div','divider');break;}
        e=el('button');e.title=p.Hint||p.Caption;e.setAttribute('aria-label',p.Hint||p.Caption);
        {const icon=el('i','toolicon');icon.style.backgroundPosition=`${-(p.ImageIndex%4)*20}px ${-Math.floor(p.ImageIndex/4)*20}px`;e.append(icon);}break;
      case 'TButton':case 'TBitBtn':e=el('button','',p.Caption??({bkOK:'OK',bkCancel:'Cancel',bkClose:'Close'}[p.Kind]??''));if(p['Glyph.Data']){e.textContent='';const img=el('img');img.src='port/'+p['Glyph.Data'];img.width=16;img.height=16;e.append(img);e.setAttribute('aria-label',node.name==='Button19'?'Zoom +':'Zoom -');}break;
      case 'TSpinEdit':case 'TEdit':e=el('input');e.type='text';e.value=p.Value??p.Text??'';e.readOnly=p.ReadOnly??false;break;
      case 'TComboBox':{
        e=el('input');e.type='text';const list=el('datalist');list.id=key+'-'+node.name+'-items';e.setAttribute('list',list.id);document.body.append(list);
        e.add=option=>list.append(option);e.replaceChildren=(...options)=>list.replaceChildren(...options);
        Object.defineProperty(e,'selectedIndex',{get(){return [...list.children].findIndex(o=>o.text===e.value);},set(i){e.value=list.children[i]?.text??'';}});
        for(const item of p['Items.Strings']??[])e.add(new Option(item,item));e.value=p.Text??'';if(p.ItemIndex!==undefined)e.selectedIndex=p.ItemIndex;
        break;
      }
      case 'TCheckBox':case 'TRadioButton':e=el('label','check');input=el('input');input.type=t==='TCheckBox'?'checkbox':'radio';input.name=key+'.'+parent.dataset.name;input.checked=p.Checked??false;input.setAttribute('aria-label',p.Caption);e.append(input,document.createTextNode(p.Caption));e.input=input;break;
      case 'TTrackBar':case 'TScrollBar':e=el('input');e.type='range';e.min=p.Min??0;e.max=p.Max??(t==='TTrackBar'?10:100);e.value=p.Position??0;e.step=1;break;
      case 'TImage':case 'TPaintBox':e=el(p['Picture.Data']?'img':'canvas','form-canvas');if(p['Picture.Data'])e.src='port/'+p['Picture.Data'];else{e.width=p.Width;e.height=p.Height;}break;
      case 'TGauge':{
        e=el('div','gauge');const progress=el('progress'),caption=el('span','','0 %');progress.max=100;progress.value=0;e.setAttribute('role','progressbar');e.append(progress,caption);
        Object.defineProperty(e,'max',{get:()=>progress.max,set:n=>{progress.max=Math.max(1,n);e.setAttribute('aria-valuemax',n);}});
        Object.defineProperty(e,'value',{get:()=>progress.value,set:n=>{progress.value=n;caption.textContent=Math.trunc(progress.value*100/progress.max)+' %';e.setAttribute('aria-valuenow',progress.value);}});break;
      }
      case 'TStringGrid':e=el('div','grid'+(node.name==='StringGrid2'?' selected':''));break;
      case 'TMemo':e=el('textarea');e.value=(p['Lines.Strings']??[]).join('\n');e.readOnly=p.ReadOnly??false;e.style.textAlign=p.Alignment==='taCenter'?'center':'left';break;
      case 'TPageControl':e=el('div','tabs');break;
      case 'TTabSheet':e=el('div','tabpage');break;
      case 'TBevel':e=el('div','group');break;
      case 'TLabel':case 'TStaticText':e=el('span','',p.Caption);break;
      case 'TStatusBar':return;
      default:e=el('div');
    }
    if(e.matches('input,select,textarea,canvas,progress'))e.setAttribute('aria-label',p.Caption||node.name);
    controls.set(key+'.'+node.name,e);e.dataset.name=node.name;e.dataset.form=key;
    if(t!=='TTabSheet')e.style.cssText+=`;left:${p.Left??0}px;top:${p.Top??0}px;width:${p.Width??26}px;height:${p.Height??26}px;`;
    if(t==='TTrackBar'||t==='TScrollBar')e.style.top=(p.Top??0)+Math.max(0,Math.trunc((p.Height??12)/2)-2)+'px';
    if(p['Font.Name'])e.style.fontFamily=`"${p['Font.Name']}",serif`;if(p['Font.Height'])e.style.fontSize=Math.abs(p['Font.Height'])+'px';
    if(t!=='TTabSheet')e.classList.add('control');parent.append(e);
    e.disabled=p.Enabled===false;if(p.Visible===false)e.hidden=true;
    if(t==='TSpinEdit')bindSpinEdit(e,p,parent);
    if(key==='d1'&&t==='TTrackBar')bindLayerTrackBar(e);
    const event=p.OnClick??p.OnSelect??(t==='TComboBox'?p.OnChange:undefined);
    if(event)(input??e).addEventListener(t==='TComboBox'?'change':'click',()=>handler(event,node.name));
    if(p.OnChange&&t!=='TComboBox')e.addEventListener('input',()=>handler(p.OnChange,node.name));
    if(p.Kind&&!p.OnClick)e.onclick=()=>{frame.win.hidden=true;handler(p.Kind,node.name);};
    if(t==='TPageControl'){
      const tabs=el('div','tabbar');e.append(tabs);
      for(const [i,n] of node.children.entries()){render(n,e);const page=get(key,n.name);page.hidden=i!==0;const b=el('button','',n.props.Caption);b.onclick=()=>{for(const child of node.children)get(key,child.name).hidden=child!==n;handler('TabChange',n.name);};tabs.append(b);}
    }else for(const child of node.children)render(child,e);
  };
  for(const child of tree.children)render(child,frame.client);
  return frame;
}
export function show(key) {const f=windows.get(key);f.win.hidden=false;f.win.style.zIndex=++z;return f;}
export function message(text,buttons=['OK'],title='Elephant 1.1',{cancel}={}) {
  return new Promise(resolve=>{const back=el('div','modalback'),win=el('section','window'),bar=el('div','titlebar',title),body=el('div','message',text),row=el('div','modalbuttons');win.setAttribute('role','dialog');win.setAttribute('aria-label',title);win.append(bar,body,row);back.append(win);document.body.append(back);
    const desktop=document.querySelector('#desktop'),focused=document.activeElement,wasInert=desktop.inert;
    const finish=label=>{
      back.remove();
      if(cancel){desktop.inert=wasInert;if(focused?.isConnected)focused.focus();}
      resolve(label);
    };
    const choices=buttons.map(label=>{
      const button=el('button','',label);
      button.onclick=()=>finish(label);
      row.append(button);
      return button;
    });
    if(cancel){
      desktop.inert=true;
      win.setAttribute('aria-modal','true');
      const close=el('button','','×');
      close.setAttribute('aria-label','Close '+title);
      close.tabIndex=-1;
      close.onclick=()=>finish(cancel);
      bar.replaceChildren(el('span','',title),close);
      win.addEventListener('keydown',event=>{
        if(event.key==='Escape'){
          event.preventDefault();
          finish(cancel);
        }else if(event.key==='Tab'){
          event.preventDefault();
          const current=choices.indexOf(document.activeElement);
          const next=current<0?(event.shiftKey?choices.length-1:0):
            (current+choices.length+(event.shiftKey?-1:1))%choices.length;
          choices[next].focus();
        }
      });
    }
    choices[0].focus();
  });
}
export function customDialog(title,body) {const back=el('div','modalback'),frame=el('section','window');frame.setAttribute('role','dialog');frame.setAttribute('aria-label',title);frame.append(el('div','titlebar',title),body);back.append(frame);document.body.append(back);return()=>back.remove();}
export {el};
