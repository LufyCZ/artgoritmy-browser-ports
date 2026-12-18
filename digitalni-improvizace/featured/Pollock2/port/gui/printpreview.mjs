import {button,dialog,el} from './widgets.mjs';
import {displayPixels} from './graphicsview.mjs';
import {renderScene} from '../qt/raster.mjs';

const mm=(w,h)=>[w/25.4,h/25.4];
const sizes={
  A3:mm(297,420), A4:mm(210,297), A5:mm(148,210),
  'Envelope #10':[4.125,9.5], 'Envelope B5':mm(176,250), 'Envelope C5':mm(162,229),
  'Envelope DL':mm(110,220), 'Envelope Monarch':[3.875,7.5],
  Executive:[7.25,10.5], 'JIS B5':mm(182,257), Tabloid:[11,17],
  'US Legal':[8.5,14], 'US Letter':[8.5,11]
};
const presets=[12.5,25,50,100,125,150,200,400,800];
const edges=['left','right','top','bottom'];
const initial=()=>({size:'US Letter',orientation:'portrait',left:0,right:0,top:0,bottom:0});
const dimension=({size,orientation})=>orientation==='landscape'?[...sizes[size]].reverse():sizes[size];
const clamp=(zoom)=>Math.min(10,Math.max(.01,zoom));
const paintable=(setup)=>{
  const [w,h]=dimension(setup);
  return [(w-setup.left-setup.right)*96,(h-setup.top-setup.bottom)*96];
};
const sceneSize=(setup,width,height)=>{
  const [w,h]=paintable(setup);
  const factor=Math.min(1,w/width,h/height);
  return [width*factor,height*factor];
};

async function setupPage(current,tr) {
  const size=el('select',{'aria-label':tr('Size')},Object.keys(sizes).map(name=>el('option',{value:name,text:tr(name)})));
  size.value=current.size;
  const tray=el('select',{disabled:true,'aria-label':tr('Tray')},el('option',{text:tr('Automatically Select')}));
  const portraits=['portrait','landscape'].map(value=>el('input',{type:'radio',name:'print-page-orientation',value,checked:current.orientation===value}));
  const margins=Object.fromEntries(edges.map(edge=>[edge,el('input',{type:'number',min:0,max:100,step:.001,value:current[edge]})]));
  const title=edge=>tr(edge[0].toUpperCase()+edge.slice(1));
  const diagram=el('div',{class:'print-setup-diagram','aria-hidden':'true'},el('div',{class:'print-setup-paper'}));
  const body=el('div',{class:'print-setup'},diagram,
    el('fieldset',{},el('legend',{text:tr('Paper')}),el('label',{},tr('Size')+':',size),el('label',{},tr('Tray')+':',tray)),
    el('div',{class:'print-setup-fields'},
      el('fieldset',{},el('legend',{text:tr('Orientation')}),
        el('label',{},portraits[0],tr('Portrait')),el('label',{},portraits[1],tr('Landscape'))),
      el('fieldset',{},el('legend',{text:tr('Margins [inches]')}),
        edges.map(edge=>el('label',{},title(edge)+':',margins[edge])))));
  const draft=()=>({
    size:size.value,orientation:portraits[1].checked?'landscape':'portrait',
    ...Object.fromEntries(edges.map(edge=>[edge,margins[edge].valueAsNumber]))
  });
  const draw=()=>{
    const state=draft(),[w,h]=dimension(state),factor=124/Math.max(w,h);
    const sheet=diagram.firstChild;
    sheet.style.width=w*factor+'px';sheet.style.height=h*factor+'px';
    const inset=edges.map(edge=>(state[edge]||0)*factor);
    sheet.style.padding=[inset[2],inset[1],inset[3],inset[0]].map(value=>value+'px').join(' ');
  };
  diagram.firstChild.append(el('div',{}));body.addEventListener('input',draw);draw();
  const ok=tr('OK'),cancel=tr('Cancel');
  const d=dialog(tr('Setup Page'),body,[ok,cancel],true,choice=>{
    if(choice!==ok)return true;
    if(!edges.every(edge=>margins[edge].reportValidity()&&Number.isFinite(margins[edge].valueAsNumber)))return false;
    const [availableWidth,availableHeight]=paintable(draft());
    if(availableWidth<=0||availableHeight<=0){
      const input=availableWidth<=0?margins.left:margins.top;
      input.setCustomValidity(tr('Margins must leave room on the page.'));
      input.reportValidity();
      input.setCustomValidity('');
      return false;
    }
    return true;
  });
  d.element.setAttribute('aria-label',tr('Setup Page'));
  body.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.type==='number'){e.preventDefault();d.finish(ok);}});
  size.focus();
  return await d.promise===ok?draft():null;
}

function installPrintImage(root,src,setup) {
  root.querySelector('.print-image')?.remove();
  document.querySelector('#pollock-page-setup')?.remove();
  const image=el('img',{class:'print-image',src,alt:''});
  const changed=setup.orientation!=='portrait'||setup.size!=='US Letter'||edges.some(edge=>setup[edge]);
  if(changed){
    const [w,h]=dimension(setup);
    const margin=[setup.top,setup.right,setup.bottom,setup.left].map(value=>value+'in').join(' ');
    document.head.append(el('style',{id:'pollock-page-setup',text:`@media print{@page{size:${w}in ${h}in;margin:${margin}}}`}));
    image.style.maxHeight=h-setup.top-setup.bottom+'in';
  }
  root.append(image);
  return image;
}

export async function showPrintPreview(root,scene,tr) {
  const {x,y,width,height}=scene.rect;
  if(width<=0||height<=0)return;
  root.querySelector('.print-image')?.remove();
  document.querySelector('#pollock-page-setup')?.remove();
  const canvas=el('canvas',{width,height});
  const pixels=renderScene(scene,width,height,{scale:1,x:-x,y:-y},true);
  canvas.getContext('2d').putImageData(new ImageData(displayPixels(pixels),width,height),0,0);
  const src=canvas.toDataURL(), title=tr('Print Preview: document1');
  const source=el('img',{src,alt:tr('Scene artwork'),draggable:false});
  const paper=el('div',{class:'print-preview-paper'},source);
  const surface=el('div',{class:'print-preview-surface',tabIndex:0,'aria-label':tr('Page preview')},
    el('div',{class:'print-preview-stage'},paper));
  const toolbar=el('div',{class:'print-preview-tools',role:'toolbar','aria-label':tr('Print preview controls')});
  const body=el('div',{class:'print-preview'},toolbar,surface);
  let settings=initial(),layout='single',fit='page',zoom=.4,printing=false;
  const action=(glyph,name,run)=>{
    const b=button(glyph,run,tr(name));
    b.setAttribute('aria-label',tr(name));
    return b;
  };
  const select=(group,value)=>()=>{
    if(group==='fit')fit=value;
    if(group==='layout'){
      layout=value;
      if(fit==='manual'||layout==='overview')fit='page';
    }
    if(group==='orientation')settings={...settings,orientation:value};
    redraw();
  };
  const fitWidth=action('↔','Fit width',select('fit','width'));
  const fitPage=action('⛶','Fit page',select('fit','page'));
  const zooms=el('datalist',{id:'print-preview-zoom'},presets.map(value=>el('option',{value:value+'%'})));
  const zoomText=el('input',{type:'text','aria-label':tr('Zoom')});
  zoomText.setAttribute('list',zooms.id);
  const setZoom=value=>{
    const pane=surface.getBoundingClientRect(),before=paper.getBoundingClientRect();
    const center=[pane.left+surface.clientWidth/2,pane.top+surface.clientHeight/2];
    const anchor=[(center[0]-before.left)/before.width,(center[1]-before.top)/before.height];
    fit='manual';zoom=clamp(value);redraw();
    const after=paper.getBoundingClientRect();
    surface.scrollLeft+=after.left+after.width*anchor[0]-center[0];
    surface.scrollTop+=after.top+after.height*anchor[1]-center[1];
  };
  const zoomBy=factor=>()=>setZoom(zoom*factor);
  const minus=action('−','Zoom out',zoomBy(1/1.1)),plus=action('+','Zoom in',zoomBy(1.1));
  const portrait=action('▯','Portrait',select('orientation','portrait'));
  const landscape=action('▭','Landscape',select('orientation','landscape'));
  const nav=[['⇤','First page'],['←','Previous page'],['→','Next page'],['⇥','Last page']].map(([glyph,name])=>{
    const b=action(glyph,name,()=>{});b.disabled=true;return b;
  });
  const pageNumber=el('input',{type:'number',min:1,max:1,value:1,'aria-label':tr('Page'),onchange:()=>{pageNumber.value='1';}});
  const single=action('▤','Single page',select('layout','single'));
  const facing=action('◫','Facing pages',select('layout','facing'));
  const overview=action('▦','Overview',select('layout','overview'));
  const setup=action('⚙','Page setup',async()=>{
    const changed=await setupPage(settings,tr);
    if(changed){settings=changed;redraw(true);}
  });
  const print=action('⎙','Print',async()=>{
    if(printing)return;
    printing=true;
    try {
      const image=installPrintImage(root,src,settings);
      await image.decode();
      window.addEventListener('afterprint',()=>{
        if(!image.isConnected)return;
        image.remove();
        document.querySelector('#pollock-page-setup')?.remove();
      },{once:true});
      window.print();
    } finally {printing=false;}
  });
  const group=(...items)=>el('div',{class:'print-preview-tool-group'},items);
  toolbar.append(group(fitWidth,fitPage,zoomText,zooms,minus,plus),group(portrait,landscape),
    group(nav[0],nav[1],pageNumber,el('span',{text:'/ 1'}),nav[2],nav[3]),
    group(single,facing,overview),group(setup,print));
  const d=dialog(title,body,[]);
  d.element.classList.add('pollock-print-preview');
  d.element.setAttribute('aria-label',title);
  const readZoom=()=>{
    const value=/^\s*(\d+(?:\.\d+)?)\s*%?\s*$/.exec(zoomText.value);
    if(value)setZoom(Number(value[1])/100);
    else redraw();
  };
  zoomText.addEventListener('change',readZoom);
  zoomText.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();readZoom();}});
  d.element.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='p'){e.preventDefault();print.click();}
  });
  function redraw(keepZoom=false){
    const [w,h]=dimension(settings).map(inches=>inches*96);
    if(!keepZoom&&fit!=='manual'){
      const across=layout==='facing'?2:1;
      const roomX=surface.offsetWidth-(layout==='overview'?92:fit==='width'?62:44);
      const roomY=surface.offsetHeight-(layout==='overview'?48:40);
      const widthFit=roomX/(w*across);
      zoom=clamp(fit==='width'&&layout!=='overview'?widthFit:Math.min(widthFit,roomY/h));
    }
    paper.style.width=w*zoom+'px';paper.style.height=h*zoom+'px';
    const [artWidth,artHeight]=sceneSize(settings,width,height);
    Object.assign(source.style,{left:settings.left*96*zoom+'px',top:settings.top*96*zoom+'px',
      width:artWidth*zoom+'px',height:artHeight*zoom+'px'});
    zoomText.value=(zoom*100).toFixed(1)+'%';
    for(const [b,on] of [[fitWidth,fit==='width'],[fitPage,fit==='page'],[portrait,settings.orientation==='portrait'],
      [landscape,settings.orientation==='landscape'],[single,layout==='single'],[facing,layout==='facing'],[overview,layout==='overview']]){
      b.classList.toggle('checked',on);b.setAttribute('aria-pressed',String(on));
    }
    fitWidth.disabled=fitPage.disabled=pageNumber.disabled=layout==='overview';
  }
  const resize=new ResizeObserver(()=>redraw());
  resize.observe(surface,{box:'border-box'});
  redraw();
  fitPage.focus();
  await d.promise;
  resize.disconnect();
}
