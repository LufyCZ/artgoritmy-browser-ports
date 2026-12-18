import {colors,cssColor,array} from './Delphi.js';
import {GDI,stretchSampleIndices} from './Graphics.js';
import {fileDialog,download,pathName} from './Files.js';
import {bindEditableCombo} from './EditableCombo.js';
import {decodeVclJpeg} from '../../../../_runtime/ijg/DelphiJpegRaster.mjs';
export function dfmString(s='') {
  if(!s.startsWith("'")&&!s.startsWith('#'))return s;
  return [...s.matchAll(/'((?:''|[^'])*)'|#(\d+)/g)].map(m=>m[1]===undefined?String.fromCharCode(+m[2]):m[1].replaceAll("''","'")).join('');
}
function element(tag,cls){const e=document.createElement(tag);if(cls)e.className=cls;return e;}

export async function prepareJpegPreviews(R,picker){
  const decode=bytes=>decodeVclJpeg(bytes,{borlandFloatIdct:true});
  R.jpegFiles=new WeakMap();
  R.jpegAssets=new Map();
  const files=[...R.files].filter(([path])=>/^pic\/\d+\.jpg$/i.test(path));
  await Promise.all(files.map(async ([,bytes])=>{
    try {R.jpegFiles.set(bytes,await decode(bytes));}
    catch(error){R.jpegFiles.set(bytes,{error});}
  }));
  await Promise.all(picker.c.filter(node=>node.p.Picture?.endsWith('.jpg')).map(async node=>{
    const name=node.p.Picture;
    const response=await fetch('port/assets/'+name);
    if(!response.ok)throw Error('Cannot open file '+name);
    const bytes=new Uint8Array(await response.arrayBuffer());
    // The DFM and the external pic directory contain separate copies of the original glyphs.
    const number=node.name.slice('Image'.length).padStart(2,'0');
    const external=R.files.get(`pic/${number}.jpg`);
    const matching=external?.length===bytes.length&&bytes.every((value,i)=>value===external[i]);
    const cached=matching?R.jpegFiles.get(external):undefined;
    R.jpegAssets.set(name,cached&&!cached.error?cached:await decode(bytes));
  }));
}

export function message(text,yesNo=false) {
  const dialog=element('dialog','message');const p=element('p');p.textContent=text;dialog.append(p);
  return new Promise(resolve=>{
    const finish=v=>{dialog.close();dialog.remove();resolve(v);};
    for(const [label,value] of (yesNo?[['Ano',1],['Ne',0]]:[['OK',1]])) {
      const b=element('button');b.textContent=label;b.onclick=()=>finish(value);dialog.append(b);
    }
    dialog.addEventListener('cancel',e=>{e.preventDefault();finish(0);});document.body.append(dialog);dialog.showModal();
  });
}
class Strings {
  constructor(control,initial=[]) {
    this.control=control;this.values=initial;
    return new Proxy(this, {get(o,k){
      if(/^\d+$/.test(String(k))) {if(+k>=o.values.length)throw Error(`List index out of bounds (${k})`);return o.values[k];}
      const v=o[k];return typeof v==='function'?v.bind(o):v;
    }});
  }
  get Count(){return this.values.length;}
  Clear(){
    this.values=[];
    if(this.control.comboEditor)this.control.ItemIndex=-1;
    else{this.control._index=-1;this.render();}
  }
  Add(s){this.values.push(String(s));this.render();return this.values.length-1;}
  Delete(i){if(i<0||i>=this.Count)throw Error(`List index out of bounds (${i})`);this.values.splice(i,1);this.render();}
  async SaveToFile(path){await this.control.R.saveText(path,this.values.join('\r\n')+'\r\n');}
  render(){
    const c=this.control,e=c.el;
    if(c.kind==='TMemo') {e.value=this.values.join('\r\n');return;}
    if(c.kind==='TRadioGroup') {
      e.replaceChildren();
      this.values.forEach((s,i)=>{const l=element('label'),input=element('input');input.type='radio';input.name=e.id;input.checked=c._index===i;input.onchange=()=>{c._index=i;};l.append(input,document.createTextNode(s));e.append(l);});
    } else {
      if(c.kind==='TComboBox') {
        if(c._index!==-1)c.input.value=this.values[c._index]??'';
        c.comboEditor.render(this.values);
      } else {e.replaceChildren(...this.values.map(s=>{const o=element('option');o.textContent=s;return o;}));e.selectedIndex=c._index;}
    }
  }
}
class Control {
  constructor(R,form,node,parent) {
    this.R=R;this.form=form;this.node=node;this.kind=node.cls;this.name=node.name;this.p=node.p;
    this._visible=this.p.Visible!=='False';this._enabled=this.p.Enabled!=='False';this._index=this.p.ItemIndex===undefined?-1:+this.p.ItemIndex;
    this._width=+(this.p.Width||0);this._height=+(this.p.Height||0);this._value=+(this.p.Value||0);
    const tag={TGroupBox:'div',TImage:'div',TButton:'button',TSpinEdit:'input',TComboBox:'div',TListBox:'select',TMemo:'textarea',TShape:'button',TRadioGroup:'div'}[this.kind]||'div';
    this.el=element(tag,'control '+this.kind);this.el.id=form.name+'_'+this.name;this.el.title=dfmString(this.p.Hint||'');
    this.el.style.left=(+this.p.Left||0)+'px';this.el.style.top=(+this.p.Top||0)+'px';this.el.style.width=this._width+'px';this.el.style.height=this._height+'px';
    for(const prop of ['Name','Height','Style','Color']) {
      const v=this.p['Font.'+prop];if(v===undefined)continue;
      if(prop==='Name')this.el.style.fontFamily=dfmString(v)+', Arial, sans-serif';
      if(prop==='Height')this.el.style.fontSize=Math.abs(+v)+'px';
      if(prop==='Style'&&v.includes('fsBold'))this.el.style.fontWeight='bold';
      if(prop==='Color')this.el.style.color=cssColor(colors[v]??0);
    }
    if(this.p.Alignment==='taCenter')this.el.style.textAlign='center';
    if(this.kind==='TButton'||this.kind==='TShape')this.el.type='button';
    if(this.kind==='TSpinEdit'){
      this.el.type='number';this.el.min=this.p.MinValue||0;this.el.max=this.p.MaxValue||0;this.el.step=1;this.el.value=this._value;
      if(this.p.EditorEnabled==='False')this.el.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','Tab'].includes(e.key))e.preventDefault();});
    }
    if(this.kind==='TComboBox'){
      this.input=element('input');this.input.value='';
      this.input.setAttribute('aria-label',this.name==='ComboBox1'?'Počet znaků':this.name);
      this.comboEditor=bindEditableCombo(this,index=>{
        this._index=index;this.input.value=this.Items.values[index];R.event(form,this.p.OnChange,this);
      });
    }
    if(this.kind==='TListBox')this.el.size=(this.p['Items.Strings']||[]).length||3;
    if(this.kind==='TMemo'){this.el.spellcheck=false;this.Lines=new Strings(this,(this.p['Lines.Strings']||[]).map(dfmString));this.Lines.render();}
    if(['TComboBox','TListBox','TRadioGroup'].includes(this.kind)){this.Items=new Strings(this,(this.p['Items.Strings']||[]).map(dfmString));this.Items.render();}
    if(this.kind==='TGroupBox'){this.legend=element('span','legend');this.el.append(this.legend);}
    this.Caption=dfmString(this.p.Caption||'');
    this.Brush=new Proxy({Color:colors[this.p['Brush.Color']]??0xffffff},{set:(o,k,v)=>{o[k]=v;this.el.style.backgroundColor=cssColor(v);return true;}});
    if(this.kind==='TShape'){this.Brush.Color=colors[this.p['Brush.Color']]??0xffffff;this.el.setAttribute('aria-label',this.name==='Shape1'?'Barva štětce':'Barva plátna');}
    this.Picture={
      LoadFromFile:path=>this.loadPicture(path),
      SaveToFile:async path=>{
        const bytes=this.Canvas.bmp();await R.writeFile(path,bytes);
        // A Save As download can have a literal extensionless filename.
        if(R.exportNames.delete(path))download(path,bytes,'application/octet-stream');
      },
      Bitmap:{FreeImage:()=>{this._canvas=null;this.el.replaceChildren();}}
    };
    if(this.p.Picture){
      const jpeg=R.jpegAssets?.get(this.p.Picture);
      if(jpeg)this.rasterPicture(jpeg);
      else this.image('port/assets/'+this.p.Picture);
    }
    this.Visible=this._visible;this.Enabled=this._enabled;parent.append(this.el);
    if(this.p.OnClick){this.el.tabIndex=form.name==='Form5'&&this.kind==='TImage'?-1:0;this.el.setAttribute('role',this.kind==='TImage'?'button':this.el.getAttribute('role')||'button');this.el.setAttribute('aria-label',this.name.startsWith('Image')?this.name:dfmString(this.p.Caption||this.name));
      this.el.addEventListener(this.kind==='TListBox'?'change':'click',()=>{if(this.kind==='TListBox')this._index=this.el.selectedIndex;R.event(form,this.p.OnClick,this);});
      if(this.kind==='TImage')this.el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();R.event(form,this.p.OnClick,this);}});
    }
    if(this.p.OnChange)(this.input||this.el).addEventListener(this.kind==='TComboBox'?'input':'change',event=>{
      if(this.kind==='TSpinEdit'){const v=Math.max(+this.el.min,Math.min(+this.el.max,+this.el.value));this._value=v;this.el.value=v;}
      else if(this.comboEditor){
        const draft=this.input.value.toLowerCase();
        this._index=this.Items.values.findIndex(item=>item.toLowerCase()===draft);
        this.comboEditor.typed();
        // The native edit accepts unmatched typing without notifying the form.
        if(this._index===-1&&draft&&event.inputType==='insertText')return;
      }
      else this._index=this.el.selectedIndex;
      R.event(form,this.p.OnChange,this);
    });
    if(this.p.OnMouseDown){this.el.oncontextmenu=e=>e.preventDefault();this.el.onmousedown=e=>{e.preventDefault();R.event(form,this.p.OnMouseDown,this,e.button===2?R.mbRight:e.button===0?R.mbLeft:'mbMiddle',[],e.offsetX,e.offsetY);};}
  }
  get Caption(){return this._caption;}
  set Caption(v){this._caption=v;if(this.legend)this.legend.textContent=v;else if(!['TComboBox','TListBox','TMemo','TRadioGroup','TImage','TShape','TSpinEdit'].includes(this.kind))this.el.textContent=v;}
  get Enabled(){return this._enabled;}
  set Enabled(v){this._enabled=v;this.el.disabled=!v;this.el.inert=!v;this.el.classList.toggle('disabled',!v);this.comboEditor?.setEnabled(v);}
  get Visible(){return this._visible;}
  set Visible(v){this._visible=v;this.el.hidden=!v;}
  get ItemIndex(){return this.kind==='TListBox'?this.el.selectedIndex:(this.comboEditor?.wheelIndex??this._index);}
  set ItemIndex(v){
    if(this.comboEditor&&v===-1&&this._index!==-1)this.input.value='';
    this._index=v;
    if(this.Items)this.Items.render();
  }
  get Value(){return this._value;}
  set Value(v){v=Math.max(+(this.p.MinValue||0),Math.min(+(this.p.MaxValue||2147483647),v));const change=v!==this._value;this._value=v;this.el.value=v;if(change&&this.R.ready&&this.p.OnChange)this.R.event(this.form,this.p.OnChange,this);}
  get Text(){return (this.input||this.el).value;}
  set Text(v){(this.input||this.el).value=v;}
  get ClientWidth(){return this._width;}
  set ClientWidth(v){this._width=v;this.el.style.width=v+'px';}
  get ClientHeight(){return this._height;}
  set ClientHeight(v){this._height=v;this.el.style.height=v+'px';}
  get ClientRect(){return [0,0,this._width,this._height];}
  get Canvas(){return this._canvas??=new GDI(this._width,this._height);}
  Clear(){this.Lines.Clear();}
  image(url){
    const img=element('img');
    img.alt='';img.draggable=false;
    img.style.objectFit=this.p.Proportional==='True'?'contain':this.p.Stretch==='True'?'fill':'none';
    this.el.replaceChildren(img);
    if(this.form.name==='Form5'&&this.p.Stretch==='True'){
      // VCL stretches the route bitmaps at control size without interpolating
      // between colors. Scale into a 1:1 canvas before CSS can smooth them.
      img.onload=()=>{
        if(img.parentNode!==this.el)return;
        const canvas=element('canvas');canvas.width=this._width;canvas.height=this._height;
        const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        this.el.replaceChildren(canvas);
      };
    }
    img.src=url;
  }
  rasterPicture({width,height,pixels}){
    const w=this._width,h=this._height,stretch=this.p.Stretch==='True';
    let destWidth=stretch?w:width,destHeight=stretch?h:height;
    if(this.p.Proportional==='True'){
      const scale=Math.min(w/width,h/height,stretch?Infinity:1);
      destWidth=Math.round(width*scale);
      destHeight=Math.round(height*scale);
    }
    const canvas=element('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h);
    const rgba=new Uint32Array(image.data.buffer);
    const sourceColumns=stretchSampleIndices(width,destWidth);
    const sourceRows=stretchSampleIndices(height,destHeight);
    for(let y=0;y<Math.min(h,destHeight);y++){
      const row=sourceRows[y]*width;
      for(let x=0;x<Math.min(w,destWidth);x++){
        rgba[y*w+x]=pixels[row+sourceColumns[x]]|0xff000000;
      }
    }
    ctx.putImageData(image,0,0);
    this.el.replaceChildren(canvas);
    return canvas;
  }
  loadPicture(path){
    path=pathName(path);const bytes=this.R.readFile(path);
    if(path.toLowerCase()==='files/zaloha.bmp'){
      this.R.preview=this.rasterPicture(this.R.Form4.plocha.Canvas);return;
    }
    const jpeg=this.R.jpegFiles?.get(bytes);
    if(jpeg){
      if(jpeg.error)throw jpeg.error;
      this.rasterPicture(jpeg);return;
    }
    const key=path.toLowerCase();let url=this.R.images.get(key);
    if(!url){url=URL.createObjectURL(new Blob([bytes],{type:key.endsWith('.jpg')?'image/jpeg':'image/bmp'}));this.R.images.set(key,url);}
    this.image(url);
  }
}
export function createForms(R,definitions) {
  for(const [name,node] of Object.entries(definitions)) {
    const form={name,p:node.p,_visible:false,_enabled:true,abc:array(1,26,()=>0),cislo_ukazky:'',position:0,krok:0,insertionType:0};R[name]=form;
    const routePicker=name==='Form5';
    let routeOpener;
    form.el=element('section','window');if(!node.p.BorderStyle){form.el.style.resize='both';form.el.style.overflow='hidden';}form.el.id=name;form.el.setAttribute('aria-label',dfmString(node.p.Caption));
    const head=element('header','titlebar');head.textContent=dfmString(node.p.Caption);
    if(!node.p.BorderIcons||node.p.BorderIcons.includes('biSystemMenu')) {const b=element('button');b.textContent='×';b.setAttribute('aria-label','Zavřít');if(routePicker)b.tabIndex=-1;b.onclick=()=>R.event(form,'Close');head.append(b);}
    form.el.append(head);const menu=element('nav','menu');form.el.append(menu);form.body=element('div','client');form.el.append(form.body);
    form.body.style.width=(+(node.p.ClientWidth||node.p.Width)- (node.p.ClientWidth?0:8))+'px';
    form.body.style.height=(+(node.p.ClientHeight||node.p.Height)-(node.p.ClientHeight?0:node.p.Menu?46:27))+'px';
    form.body.style.backgroundColor=cssColor(colors[node.p.Color]??colors.clBtnFace);
    Object.defineProperties(form,{
      Visible:{get(){return this._visible;},set(v){
        const activate=v&&!this._visible;
        if(routePicker&&activate)routeOpener=document.activeElement;
        this._visible=v;this.el.hidden=!v;
        if(v){
          this.SetFocus();
          if(routePicker&&activate)this.cancelBtn.el.focus({preventScroll:true});
          if(name==='Form6'&&activate&&this.ComboBox1.Enabled)this.ComboBox1.input.focus({preventScroll:true});
        }else{
          this.dismissMenu?.();
          if(routeOpener){routeOpener.focus({preventScroll:true});routeOpener=undefined;}
        }
        if(activate&&R.ready&&this.p.OnActivate)R.event(this,this.p.OnActivate,this);
      }},
      Enabled:{get(){return this._enabled;},set(v){this._enabled=v;this.body.inert=!v;menu.inert=!v;this.el.classList.toggle('inactive',!v);if(!v)this.dismissMenu?.();}}
    });
    form.SetFocus=()=>{form.el.style.zIndex=++R.z;};
    form.Close=async()=>{if(form.FormClose)await form.FormClose(form,0);form.Visible=false;};
    form.el.addEventListener('mousedown',()=>form.SetFocus());document.querySelector('main').append(form.el);
    if(name==='Form4')form.el.classList.add('main-window');else form.el.classList.add('floating');
    function build(node,parent) {
      if(/Dialog/.test(node.cls)){
        form[node.name]={DefaultExt:'',Filter:dfmString(node.p.Filter||''),FileName:'',Execute(){return fileDialog(R,this,node.cls.startsWith('TSave'));}};return;
      }
      if(node.cls==='TMainMenu'){for(const child of node.c)build(child,menu);return;}
      if(node.cls==='TMenuItem'){
        const c={Enabled:node.p.Enabled!=='False'};form[node.name]=c;
        if(node.c.length){const d=element('details'),s=element('summary');s.textContent=dfmString(node.p.Caption);d.append(s);const list=element('div','submenu');d.append(list);parent.append(d);for(const child of node.c)build(child,list);}
        else {const b=element('button');b.textContent=dfmString(node.p.Caption);parent.append(b);Object.defineProperty(c,'Enabled',{get(){return !b.disabled;},set(v){b.disabled=!v;}});c.Enabled=node.p.Enabled!=='False';b.onclick=()=>{parent.parentElement.open=false;form.dismissMenu?.();R.event(form,node.p.OnClick,c);};}
        return;
      }
      const c=new Control(R,form,node,parent);form[node.name]=c;
      for(const child of node.c)build(child,c.el);
    }
    for(const child of node.c)build(child,form.body);
    if(routePicker)form.el.addEventListener('keydown',event=>{
      if(event.key!=='Tab'||event.altKey||event.ctrlKey||event.metaKey)return;
      // The thumbnails are VCL TImages. Cancel is the picker’s only tab stop.
      event.preventDefault();
      form.cancelBtn.el.focus({preventScroll:true});
    });
    if(!menu.childNodes.length)menu.hidden=true;
    form.Visible=node.p.Visible==='True';
  }
}
