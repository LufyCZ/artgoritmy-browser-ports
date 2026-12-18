// Based on the bundled Qt gradient editor, Copyright (C) 2012 Nokia Corporation.
// Original LGPL 2.1 / GPL 3.0 notices: app/src/3rdparty/qtgradienteditor/qtgradientwidget.cpp.
import {el} from '../../gui/widgets.mjs';
import {brushSampler,sourceOver} from '../../qt/raster.mjs';
import {outlineMask} from '../../qt/qgrayraster.mjs';
import {ellipseCurves,ellipseStroke,solidCoveragePainter} from '../../qt/qantialias.mjs';
import {QAntialiasedCosmeticStroker} from '../../qt/qcosmeticstroker.mjs';
import {rectCoverage,squareLineCoverage} from '../../qt/qrasterizer.mjs';
import {clamp,qRound} from '../../core/utils.mjs';
const HANDLE = 20;
const GRIP = HANDLE / 3;
const NATIVE_PREVIEW = 176;

export class QtGradientWidget {
  constructor(getGradient, changed) {
    this.getGradient = getGradient;
    this.changed = changed;
    this.canvas = el('canvas', {width:NATIVE_PREVIEW,height:NATIVE_PREVIEW,'aria-label':'Gradient Editor'});
    this.canvas.className = 'gradient-preview';
    this.bind();
  }

  draw() {
    const cv = this.canvas, g = this.getGradient(), c = cv.getContext('2d');
    const {width:w, height:h} = cv;
    const d = c.createImageData(w,h),pixels=d.data;
    const sample = brushSampler({style:g.type+15,color:[0,0,0,65535],gradient:g},w,h,undefined,null,true);
    const originX=Math.trunc((w%40+40)/2),originY=Math.trunc((h%40+40)/2);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      const checker=(Math.floor((x-originX)/40)+Math.floor((y-originY)/40))&1;
      pixels[i]=pixels[i+1]=pixels[i+2]=255*(1-checker);
      pixels[i+3]=255;
      sourceOver(pixels,i,sample(x+.5,y+.5,x===0));
    }

    const gray=solidCoveragePainter(pixels,[128,128,128,128]);
    const white=solidCoveragePainter(pixels,[255,255,255,255]);
    const fill=(contours,blend,clip)=>{
      const mask=outlineMask(contours,0,w,h);
      for(let i=0;i<mask.length;i++)if(mask[i]&&(!clip||clip(i%w,Math.floor(i/w))))blend(i,mask[i]);
    };
    const cosmetic=clip=>new QAntialiasedCosmeticStroker(w,h,(x,y,coverage)=>{
      if(!clip||clip(x,y))white(y*w+x,coverage);
    });
    const ellipse=(curves,width,blend=white,clip)=>{
      if(width===1){
        const pen=cosmetic(clip);
        for(const curve of curves)pen.renderCubicSubdivision(curve,6,0);
      }else fill(ellipseStroke(curves,width),blend,clip);
    };
    const point=(key,r=HANDLE/2,filled=true)=>{
      const p=g[key],curves=ellipseCurves(p.x*w,p.y*h,r);
      if(filled)fill([curves],gray);
      ellipse(curves,this.handle===key?2:1);
    };
    if(g.type===0){
      point('start');
      point('end');
    }else if(g.type===1){
      const x=g.center.x*w,y=g.center.y*h,left=x-GRIP,top=y-GRIP;
      const bottom=top+2*GRIP;
      rectCoverage(w,h,0,top,w,2*GRIP,gray);
      rectCoverage(w,h,left,0,2*GRIP,top,gray);
      rectCoverage(w,h,left,bottom,2*GRIP,h-top-2*GRIP,gray);
      point('center',HANDLE/2,false);

      // Qt clips the radius outlines to an integer QRegion. The gray cross
      // itself keeps its fractional edges from the three QRectF fills.
      const x0=qRound(left),y0=qRound(top),thickness=qRound(2*GRIP);
      const laterY=qRound(bottom);
      const cross=(px,py)=>(px>=x0&&px<x0+thickness&&(py<y0||py>=laterY))||
        (py>=y0&&py<y0+thickness);
      const radius=(value,width)=>{
        if(value>0)ellipse(ellipseCurves(x,y,value*w,value*h),width,white,cross);
      };
      radius(g.radius,1);
      if(this.handle==='radius')radius(g.radius/this.radiusFactor,2);
      point('focal',GRIP);
    }else{
      const x=g.center.x*w,y=g.center.y*h,radius=Math.min(w,h)/2-GRIP;
      ellipse(ellipseCurves(x,y,radius),2*GRIP,gray);
      const pen=cosmetic();
      const tick=(angle,sign,width)=>{
        const radians=Math.PI*angle/180;
        const dx=Math.cos(radians)*w/2,dy=-Math.sin(radians)*h/2;
        const length=Math.sqrt(dx*dx+dy*dy);
        const point=r=>({x:x+sign*dx*r/length,y:y+sign*dy*r/length});
        const a=point(radius-GRIP),b=point(radius+GRIP);
        if(width===1)pen.stroke(a.x,a.y,b.x,b.y,3);
        else squareLineCoverage(a,b,width,w,h,(x,y,coverage)=>white(y*w+x,coverage));
      };
      for(let i=0;i<2;i++){
        tick(g.angle+i*90,1,1);
        tick(g.angle+i*90,-1,1);
      }
      if(this.handle==='angle')tick(g.angle-this.angleOffset,1,2);
      point('center');
    }
    c.putImageData(d,0,0);
  }

  bind(){
    const cv=this.canvas,coords=e=>{const r=cv.getBoundingClientRect();return {x:Math.trunc((e.clientX-r.left)*cv.width/r.width),y:Math.trunc((e.clientY-r.top)*cv.height/r.height)};};
    const angle=(p,g)=>{const x=(p.x-g.center.x*cv.width)/(cv.width/2),y=(p.y-g.center.y*cv.height)/(cv.height/2),r=Math.sqrt(x*x+y*y);let a=Math.acos(x/r)*180/Math.PI;if(Math.asin(y/r)>0)a=-a;return a;};
    cv.onpointerdown=e=>{
      if(e.button)return;const g=this.getGradient(),p=coords(e),near=(v,r=10)=>(p.x-v.x*cv.width)**2+(p.y-v.y*cv.height)**2<r*r;let h=null;
      if(g.type===0){if(near(g.start))h='start';else if(near(g.end))h='end';}
      else if(g.type===1){
        if(near(g.focal,20/3))h='focal';else if(near(g.center))h='center';
        else if(Math.abs(p.x-g.center.x*cv.width)<=20/3||Math.abs(p.y-g.center.y*cv.height)<=20/3){
          h='radius';this.originalRadius=g.radius;this.radiusFactor=g.radius/Math.sqrt((p.x/cv.width-g.center.x)**2+(p.y/cv.height-g.center.y)**2);if(this.radiusFactor===0)this.radiusFactor=1;
        }
      }else{
        if(near(g.center))h='center';else{const radius=Math.min(cv.width,cv.height)/2-20/3,d=(p.x-g.center.x*cv.width)**2+(p.y-g.center.y*cv.height)**2;if(d>(radius-20/3)**2&&d<(radius+20/3)**2){h='angle';this.originalAngle=g.angle;this.angleOffset=g.angle-angle(p,g);}}
      }
      if(!h)return;this.handle=h;
      if(h!=='radius'&&h!=='angle')this.dragOffset={x:p.x-g[h].x*cv.width,y:p.y-g[h].y*cv.height};
      if(e.pointerId!==undefined)cv.setPointerCapture(e.pointerId);
      if(h==='radius')cv.onpointermove(e);this.draw();
    };
    cv.onpointermove=e=>{
      if(!this.handle)return;const g=this.getGradient(),p=coords(e),h=this.handle,inside=(p.x-g.center?.x*cv.width)**2+(p.y-g.center?.y*cv.height)**2<100;
      if(h==='radius')g.radius=inside?this.originalRadius:Math.min(2,Math.sqrt((p.x/cv.width-g.center.x)**2+(p.y/cv.height-g.center.y)**2)*this.radiusFactor);
      else if(h==='angle'){
        let a=inside?this.originalAngle:angle(p,g)+this.angleOffset;
        while(a>=360)a-=360;
        while(a<0)a+=360;
        g.angle=a;
      }
      else g[h]={x:clamp((p.x-this.dragOffset.x)/cv.width,0,1),y:clamp((p.y-this.dragOffset.y)/cv.height,0,1)};
      this.changed();
      this.draw();
    };
    cv.onpointerup=cv.onpointercancel=()=>{this.handle=null;this.draw();};
  }
}
