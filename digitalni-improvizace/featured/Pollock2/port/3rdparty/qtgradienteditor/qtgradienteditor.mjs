// Based on the bundled Qt gradient editor, Copyright (C) 2012 Nokia Corporation.
// Original LGPL 2.1 / GPL 3.0 notices: app/src/3rdparty/qtgradienteditor/qtgradienteditor.cpp.
import {el,button,spin} from '../../gui/widgets.mjs';
import {QtGradientStopsModel} from './qtgradientstopsmodel.mjs';
import {QtGradientStopsWidget} from './qtgradientstopswidget.mjs';
import {QtGradientPosition} from './qtgradientposition.mjs';
import {QtGradientWidget} from './qtgradientwidget.mjs';
import {colorDialog} from './qtcolorbutton.mjs';
import {QtColorLine} from './qtcolorline.mjs';
import {clone,qRound,clamp} from '../../core/utils.mjs';
import {toHsvF,fromHsvF,css,name} from '../../qt/color.mjs';
import {defaultGradientStops} from '../../qt/raster.mjs';
import {bindSpinWheel} from '../../qt/wheel.mjs';

function bindNumericWheel(input, currentValue, apply = value => {
  input.value = value;
  input.dispatchEvent(new Event('change'));
}, decimals = null) {
  bindSpinWheel(input, steps => {
    const min = Number(input.min), max = Number(input.max);
    const current = currentValue();
    const display = decimals === null ? String(current) : current.toFixed(decimals);
    const draft = input.valueAsNumber;
    if (!(draft >= min && draft <= max)) {
      input.value = display;
      return;
    }
    // QDoubleSpinBox keeps the unrounded double between steps.
    const value = draft === Number(display) ? current : draft;
    const next = clamp(value + steps * Number(input.step), min, max);
    if (next !== value) apply(next);
  });
}

export class QtGradientEditor {
  constructor(tr=s=>s){
    this.tr=(s,ctx='QtGradientEditor')=>tr(s,ctx);this.type=0;this.spread=0;this.spec='HSV';this.geometries=[{start:{x:0,y:0},end:{x:1,y:1}},{center:{x:.5,y:.5},focal:{x:.5,y:.5},radius:.5},{center:{x:.5,y:.5},angle:0}];this.model=new QtGradientStopsModel();for(const {pos,color} of defaultGradientStops)this.model.addStop(pos,color);this.model.setCurrentStop(this.model.list[0]);
    this.preview=new QtGradientWidget(
      ()=>Object.assign(this.geometries[this.type],{type:this.type,spread:this.spread,coordinateMode:1,
        interpolationMode:0,stops:this.model.stops().map(s=>({pos:s.pos,color:s.color}))}),
      ()=>this.syncGeometryFromPreview(),
    );
    this.stops=new QtGradientStopsWidget(this.model,(s,c)=>tr(s,c));this.position=new QtGradientPosition(this.model,this.tr("Current stop's position"),this.tr);this.zoom=spin(100,100,10000,100,v=>this.stops.setZoom(Math.trunc(v)/100),this.tr('Zoom'));
    bindNumericWheel(this.zoom,()=>qRound(this.stops.zoom*100));
    this.geometry=el('div',{class:'gradient-geometry'});this.channels=el('div',{class:'gradient-channels'});this.channelInputs=[];this.lines=[];this.labels=[];this.longLabels=[];
    for(let i=0;i<4;i++){
      const label=el('span'),long=el('label');
      const n=spin(0,0,i===0?359:255,1,v=>this.changeChannel(i,v,false),'Color component');
      const line=new QtColorLine(v=>this.changeChannel(i,v,true));
      bindNumericWheel(n,()=>Number(line.element.getAttribute('aria-valuenow')));
      this.channelInputs.push(n);this.lines.push(line);this.labels.push(label);this.longLabels.push(long);
      long.append(n);
      this.channels.append(el('div',{class:'channel'},label,line.element,long));
    }
    this.colorButton=button('',async()=>{const current=this.model.current;if(!current)return;const c=await colorDialog(current.color,s=>tr(s,'QColorDialog'));if(c)for(const s of new Set([current,...this.model.selectedStops()]))this.model.changeStop(s,c);},this.tr("Current stop's color"));this.colorButton.className='stop-color';
    this.colorButton.draggable=true;
    this.colorButton.ondragstart=e=>{
      const color=this.model.current?.color;
      if(!color){e.preventDefault();return;}
      this.stops.beginColorDrag(color);
      // The exact 16-bit QColor is held by the editor during this drag.
      e.dataTransfer.setData('application/x-pollock2-gradient-color',name(color));
      e.dataTransfer.effectAllowed='copy';
    };
    this.colorButton.ondragend=()=>this.stops.endColorDrag();
    const radios=el('div',{class:'row'},this.tr('Color'),this.colorButton);for(const spec of ['HSV','RGB']){const radio=el('input',{type:'radio',checked:this.spec===spec});radio.onchange=()=>{this.spec=spec;for(const r of radios.querySelectorAll('input'))r.checked=r===radio;this.updateColor();};radios.append(el('label',{},radio,spec));}
    this.typeButtons=[];this.spreadButtons=[];const types=el('div',{class:'row'});['Linear','Radial','Conical'].forEach((text,i)=>{const title=this.tr(text+' Type'),b=button('',()=>{this.type=i;this.refreshGeometry();this.preview.draw();},title);b.setAttribute('aria-label',title);b.append(el('img',{src:'app/src/3rdparty/qtgradienteditor/images/type'+text.toLowerCase()+'.png',alt:''}));this.typeButtons.push(b);types.append(b);});types.append(el('span',{class:'spacer'}));['Pad','Repeat','Reflect'].forEach((text,i)=>{const title=this.tr(text+' Spread'),b=button('',()=>{this.spread=[0,2,1][i];this.preview.draw();this.refreshGeometry();},title);b.setAttribute('aria-label',title);b.append(el('img',{src:'app/src/3rdparty/qtgradienteditor/images/spread'+text.toLowerCase()+'.png',alt:''}));this.spreadButtons.push(b);types.append(b);});
    const zoomIn=button('+',()=>this.stops.setZoom(this.stops.zoom*2),this.tr('Zoom In'));
    const zoomOut=button('−',()=>this.stops.setZoom(this.stops.zoom/2),this.tr('Zoom Out'));
    const zoomReset=button('↔',()=>this.stops.setZoom(1),this.tr('Reset Zoom'));
    this.stops.onZoom=z=>{
      this.zoom.value=qRound(z*100);
      zoomIn.disabled=z>=100;
      zoomOut.disabled=zoomReset.disabled=z<=1;
    };
    this.stops.onZoom(this.stops.zoom);
    this.zoom.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const v=this.zoom.valueAsNumber||qRound(this.stops.zoom*100);
      this.stops.setZoom((v+(e.key==='ArrowUp'?100:-100))/100);
    };
    const zoomRow=el('div',{class:'row'},this.tr('Zoom'),zoomIn,zoomOut,zoomReset,this.zoom,'%');
    const stopOptions=el('div',{class:'gradient-stop-options'},zoomRow,
      el('div',{class:'gradient-position-row'},this.tr('Position'),this.position.element));
    this.element=el('div',{class:'gradient-editor'},types,
      el('div',{class:'gradient-preview-row'},this.preview.canvas,this.geometry),
      el('div',{class:'gradient-main'},el('div',{},this.stops.element,radios,this.channels),stopOptions));
    this.model.on('changed',()=>{this.preview.draw();this.updateColor();});this.model.on('selection',()=>this.updateColor());this.refreshGeometry();this.preview.draw();this.updateColor();
  }
  gradient(){
    const stops=this.model.stops();
    // The exported QGradient has default stops even when the editor has no
    // handles. Do not copy the default stops back into the editable model.
    return {type:this.type,spread:this.spread,coordinateMode:1,interpolationMode:0,...clone(this.geometries[this.type]),
      stops:(stops.length?stops:defaultGradientStops).map(s=>({pos:s.pos,color:clone(s.color)}))};
  }
  refreshGeometry(){
    this.geometry.replaceChildren();
    const g=this.geometries[this.type];
    const fields=this.type===0?[['Start X','start','x'],['Start Y','start','y'],['Final X','end','x'],['Final Y','end','y']]:
      this.type===1?[['Central X','center','x'],['Central Y','center','y'],['Focal X','focal','x'],['Focal Y','focal','y'],['Radius','radius']]:
        [['Central X','center','x'],['Central Y','center','y'],['Angle','angle']];
    this.geometryFields=fields.map(([text,key,component])=>{
      const decimals=key==='angle'?1:3;
      const get=()=>component?g[key][component]:g[key];
      const set=value=>{if(component)g[key][component]=value;else g[key]=value;};
      const apply=value=>{
        set(value);
        n.value=value.toFixed(decimals);
        this.preview.draw();
      };
      const n=spin(get(),0,key==='radius'?2:key==='angle'?360:1,key==='angle'?1:.01,apply,text,decimals);
      bindNumericWheel(n,get,apply,decimals);
      n.value=get().toFixed(decimals);
      this.geometry.append(el('label',{},this.tr(text),n));
      return {get,set,n,decimals};
    });
    const checked=(b,v)=>{b.classList.toggle('checked',v);b.setAttribute('aria-pressed',String(v));};
    this.typeButtons?.forEach((b,i)=>checked(b,i===this.type));
    this.spreadButtons?.forEach((b,i)=>{b.disabled=this.type===2;checked(b,[0,2,1][i]===this.spread);});
  }
  syncGeometryFromPreview(){
    // QDoubleSpinBox emits valueChanged only if the displayed rounded
    // value changed. That signal writes the rounded value back to the
    // preview, while a move within the same display bin keeps its raw value.
    for(const {get,set,n,decimals} of this.geometryFields){
      const formatted=get().toFixed(decimals);
      if(Number(formatted)===n.valueAsNumber)continue;
      n.value=formatted;
      set(Number(formatted));
    }
  }
  changeChannel(i,value,floating){
    const current=this.model.current;
    if(!current)return;
    const hsvMode=this.spec==='HSV',hue=i===0&&hsvMode;
    const v=floating?value*(hue?35999/36000:1):value/(hue?360:255);
    for(const s of new Set([current,...this.model.selectedStops()])){
      let color;
      // Qt's alpha track creates an HSV QColor for the current stop even
      // in RGB mode. A later numeric alpha edit preserves that color spec.
      const currentAlpha=i===3&&s===current;
      const source=currentAlpha?this.alphaLineColor:s.color;
      if(hsvMode||currentAlpha&&(floating||source.qcolor?.spec===2)){
        const hsv=toHsvF(source);
        hsv[i]=v;
        if(i>0&&(hsv[0]===-1||hsv[0]===1)&&!(i===3&&s===current))hsv[0]=0;
        color=fromHsvF(...hsv);
      }else{
        color=clone(s.color);
        delete color.qcolor;
        color[i]=qRound(clamp(v,0,1)*65535);
      }
      // A pointer edit updates Qt's alpha line before emitting its color.
      // The ensuing model update sees that same QColor and leaves it alone.
      if(currentAlpha&&floating)this.alphaLineColor=color;
      this.model.changeStop(s,color);
    }
  }
  syncAlphaLineColor(color){
    const words=c=>c?.qcolor?.spec===2?[2,...c.qcolor.values]:c&&[1,...c];
    const old=words(this.alphaLineColor),next=words(color);
    if(old&&next.every((v,i)=>v===old[i]))return;
    // Incoming HSV grays are normalized by QtColorLine::checkColor.
    // Incoming RGB grays remain RGB and still have an undefined HSV hue.
    const hsv=color.qcolor?.spec===2?toHsvF(color):null;
    this.alphaLineColor=hsv&&(hsv[0]===-1||hsv[0]===1)?fromHsvF(0,...hsv.slice(1)):color;
  }
  colorRamp(i,color,hsv){
    if(i===3)return [[...color.slice(0,3),0],[...color.slice(0,3),65535]];
    if(this.spec==='RGB')return [0,65535].map(value=>{
      const c=[...color.slice(0,3),65535];
      c[i]=value;
      return c;
    });
    const h=Math.max(0,Math.trunc(qRound(hsv[0]*36000)/100))/360;
    const s=(qRound(hsv[1]*65535)>>>8)/255,v=(qRound(hsv[2]*65535)>>>8)/255;
    if(i===0)return Array.from({length:7},(_,stop)=>fromHsvF((stop%6)/6,s,v));
    if(i===1)return [0,1].map(saturation=>fromHsvF(h,saturation,v));
    return [0,1].map(value=>fromHsvF(h,s,value));
  }
  updateColor(){
    const stop=this.model.current,disabled=!stop;
    if(stop)this.lastStopColor=stop.color;
    const c=this.lastStopColor??defaultGradientStops[0].color;
    if(stop&&!this.lines[3].drag)this.syncAlphaLineColor(c);
    const hsv=toHsvF(c),ctx='qdesigner_internal::QtGradientStopsController',hsvMode=this.spec==='HSV';
    const values=hsvMode?hsv:c.map(v=>v/65535);
    const labels=hsvMode?['H','S','V','A']:['R','G','B','A'];
    const longs=hsvMode?['Hue','Sat','Val','Alpha']:['Red','Green','Blue','Alpha'];
    const names=hsvMode?['Hue','Saturation','Value','Alpha']:longs;
    this.colorButton.disabled=disabled;
    this.position.sync();
    this.colorButton.style.background=disabled?'':css(c);
    for(let i=0;i<4;i++){
      const n=this.channelInputs[i],hue=i===0&&hsvMode,max=hue?359:255;
      const value=hue?Math.max(0,Math.trunc(values[0]*360)):qRound(values[i]*255);
      n.max=max;
      n.disabled=disabled;
      n.value=value;
      this.labels[i].textContent=this.tr(labels[i],ctx);
      this.longLabels[i].firstChild?.nodeType===3&&this.longLabels[i].firstChild.remove();
      this.longLabels[i].prepend(this.tr(longs[i],ctx));
      this.lines[i].setState({
        position:Math.max(0,values[i])*(hue?36000/35999:1),
        name:this.tr(names[i],ctx),value,max,disabled,
        colors:this.colorRamp(i,c,hsv),handle:i===3?c:[...c.slice(0,3),65535],checkered:i===3,
      });
    }
  }
}
