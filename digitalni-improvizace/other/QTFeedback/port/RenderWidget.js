import {f,sin_lut,cos_lut,gradientBuffer} from './helper.js';
import {Heightfield} from './Heightfield.js';
import {FixedGL,identity,multiply,translate,scale,rotate,perspective,quad,disk} from './FixedGL.js';
import {wheelMotion} from './wheel.js';

export class RenderWidget {
  constructor(canvas) {
    this.canvas=canvas;this.hfield=new Heightfield(16);this.hfield.setUVMode(0);
    this.timer=0;this.objWireWidth=1;this.objAlpha=1;this.objWireAlpha=1;this.objOffset=50;this.objRotation=0;
    this.scale=100;this.scaleX=100;this.resetView();this.frames=0;this.quadratic=false;this.planeQuadratic=false;
    this.midKey=false;this.fmethod=0;this.strFrames='Frames: 0';this.screenshotCounter=0;this.screenshotExt='jpg';this.screenshotText='';
    this.objAsFb=false;this.objAligned=false;this.objRotating=false;this.objWireGradient=false;
    this.objGradientBuffer=null;this.objWireGradientBuffer=null;this.gl=new FixedGL(canvas);
    this.lOBJECT=quad();this.lDISK=disk();this.lPLANE=quad();this.objType=this.lOBJECT;
    this.generateHeightfield();this.bindMouse();this.animMode=true;
    this.tifps=setInterval(()=>{this.strFrames='Frames: '+this.frames;this.frames=0;},1000);
  }
  start() {this.setAnimationMode(true);}
  update() {try {this.paintGL();} catch(error) {this.setAnimationMode(false);this.onError?.(error);}}
  resizeGL(w,h) {
    if(this.quadratic)w=h=Math.min(w,h);
    if(this.gl.width!==w||this.gl.height!==h)this.gl.resize(w,h);
    this.projection=perspective(this.fov,f(w/h));this.setPlaneQuadratic(this.planeQuadratic);
  }
  paintGL() {
    if(!this.projection)return;
    if(this.surfaceFormatPending) {
      const {alpha,multisampling}=this.surfaceFormatPending;
      this.surfaceFormatPending=null;
      this.gl.resetSurfaceFormat(alpha,multisampling);
      // QGLWidget::setFormat replaces the context. initializeGL recompiles
      // the heightfield list and resets the display-list choice to Quad,
      // without changing the separate object-type combobox.
      this.generateHeightfield();this.objType=this.lOBJECT;
      this.resizeGL(this.canvas.width,this.canvas.height);
    }
    this.gl.bindTarget();if(this.clearBuffer)this.gl.clear();
    this.renderBackPlane(this.fmethod===2?rotate(scale(identity(),0.9,0.9,1),90):identity());
    this.renderFrontPlanes();this.gl.copyFeedback();
    if(this.fmethod===1||this.fmethod===2) {
      if(this.clearBuffer)this.gl.clear();
      this.renderBackPlane();this.objAsFb=!this.objAsFb;
      if(this.fmethod===2)this.objAligned=!this.objAligned;
      this.renderFrontPlanes();
      if(this.fmethod===2)this.objAligned=!this.objAligned;
      this.objAsFb=!this.objAsFb;
      if(this.fmethod===2)this.gl.copyFeedback();
    }
    for(const axis of ['X','Y','Z']) {this['rotation'+axis]=f(this['rotation'+axis]+this['velocity'+axis]);this['velocity'+axis]=f(this['velocity'+axis]*0.9);}
    if(this.debugMode)this.renderDebugText();
    this.gl.present();this.frames++;this.timer=(this.timer+1)|0;
    if(this.objRotating)this.objRotation=f(this.objRotation+f(0.1));
    if(this.objRotation>360)this.objRotation=0;
  }
  renderBackPlane(base=identity()) {
    let m=translate(base,this.centerX,this.centerY);
    m=rotate(rotate(rotate(m,this.rotationX,0),this.rotationY,1),this.rotationZ,2);m=scale(m,this.scaleX,this.scale,this.scaleZ);
    m=multiply(this.projection,m);
    const dynamic=()=>this.hfield.rmethod===Heightfield.NOISE?this.hfield.generateNoiseMesh(this.timer):this.hfield.generateMesh(this.timer);
    if(!this.transp)this.gl.draw(this.hfield.rmethod===Heightfield.NOISE||this.uvmode!==0?dynamic():this.lHEIGHTFIELD,m,[1,1,1,1],true);
    // The Windows reference's coverage for the requested 1.2 px
    // feedback lines corresponds to an effective 1.25 px strip.
    if(this.wire)this.gl.draw(this.hfield.rmethod===Heightfield.NOISE?dynamic():this.lHEIGHTFIELD,m,[this.wireBrightness,this.wireBrightness,this.wireBrightness,1],false,true,1.25);
    if(this.depth>0) {
      const depthMatrix=scale(translate(base,-0.5*this.canvas.width,-0.5*this.canvas.height),this.canvas.width,this.canvas.height,1);
      this.gl.draw(this.lPLANE,multiply(this.projection,depthMatrix),[0,0,0,this.depth]);
    }
  }
  renderFrontPlanes() {
    const draw=(wire)=>{
      let color=[1,1,1,1];
      if(wire) {
        if(this.objWireGradient)color=this.gradientColor(this.objWireGradientBuffer,this.objWireAlpha);
        else color=[this.objWireBrightness,this.objWireBrightness,this.objWireBrightness,1];
      } else if(!this.objAsFb) {
        if(this.objGradientBuffer)color=this.gradientColor(this.objGradientBuffer,this.objAlpha);
        else {
          const phase=f(f(0.062832)*this.timer),b=f(Math.abs(Math.sin(phase)));
          color=[f(0.8+0.4*(b-0.5)),f(0.5+0.4*Math.cos(phase)),f(0.2*Math.exp(-b)+0.2*(0.5-f(b*b))),1];
        }
      }
      for(let k=0;k<this.objAmount;k++) {
        const thetaInt=Math.trunc(k*360/this.objAmount);
        let m=rotate(translate(identity(),this.objCenterX,this.objCenterY),this.objRotation);
        if(this.objAmount>1) {
          m=translate(m,f(this.objOffset*cos_lut(thetaInt)),f(this.objOffset*sin_lut(thetaInt)));
          m=rotate(m,this.objAligned?thetaInt:f(thetaInt+this.objRotation));
        }
        m=scale(m,this.objScale,this.objScale,1);
        this.gl.draw(this.objType,multiply(this.projection,m),color,!wire&&this.objAsFb,wire,this.objWireWidth);
      }
    };
    if(!this.objTransp)draw(false);if(this.objWire)draw(true);
  }
  gradientColor(buffer,alpha) {
    if(!buffer||!buffer.length)throw new Error('Access violation: gradient buffer is empty.');
    const k=Math.imul(4,this.timer)%buffer.length;
    if(k<0)throw new Error('Access violation: gradient buffer index is negative.');
    return [buffer[k],buffer[k+1],buffer[k+2],alpha===0?buffer[k+3]:alpha];
  }
  renderDebugText() {
    const fmt=n=>Number(n.toPrecision(6)).toString();
    this.gl.debug([[this.strFrames,30],['RotationX: '+fmt(this.rotationX),50],['RotationY: '+fmt(this.rotationY),70],['RotationZ: '+fmt(this.rotationZ),90],['centerX: '+fmt(this.centerX),110],['centerY: '+fmt(this.centerY),130],['FoV: '+fmt(this.fov),170],['Objectmode: '+Number(this.objmodeKey),190],['Object Scale: '+this.objScale,210],['Widget Size: '+this.canvas.width+' x '+this.canvas.height,230],...(this.screenshotText?[[this.screenshotText,this.canvas.height-40]]:[])]);
  }
  generateHeightfield() {if(this.hfield.rmethod!==Heightfield.NOISE)this.lHEIGHTFIELD=this.hfield.generateMesh();}
  setReliefMode(rm) {this.hfield.setReliefMode(rm);this.generateHeightfield();}
  setHeightmapImage(hm) {this.hfield.setHeightmapImage(hm);this.hfield.setReliefMode(Heightfield.HEIGHTMAP);this.generateHeightfield();}
  setScale(s) {this.scale=Math.trunc(s/2)+40;this.setPlaneQuadratic(this.planeQuadratic);}
  setObjScale(s) {this.objScale=s;}
  setObjRotate(b) {this.objRotating=b;}
  setUVMode(m) {this.uvmode=m;this.hfield.setUVMode(m);}
  setUVAlpha(a) {this.hfield.setUVAlpha(f(f(0.0006)*a));}
  setSamples(s) {this.hfield.setSamples(s);this.generateHeightfield();}
  setReliefHeight(h) {this.scaleZ=h;}
  setObjTransp(b) {this.objTransp=b;}
  setObjWire(b) {this.objWire=b;}
  setPlaneWire(b) {this.wire=b;}
  setObjAmount(n) {this.objAmount=n;}
  setObjWireBrightness(b) {this.objWireBrightness=f(b*0.0039215686);}
  setWireBrightness(b) {this.wireBrightness=f(b*0.0039215686);}
  setObjAsFeedback(b) {this.objAsFb=b;}
  setAnimationMode(b) {this.animMode=b;clearInterval(this.tidraw);if(b)this.tidraw=setInterval(()=>this.update(),20);}
  setDepth(v) {this.depth=f(v*f(0.001));}
  setObjGradientImage(g) {this.objGradientBuffer=gradientBuffer(g);}
  setObjWireGradientImage(g) {this.objWireGradientBuffer=gradientBuffer(g);}
  setQuadraticSize(b) {
    this.quadratic=b;
    if(this.projection) {
      const {width,height}=this.canvas;this.resizeGL(width,height);
      if(this.canvas.width!==width||this.canvas.height!==height)this.update();
    }
  }
  setTransp(b) {this.transp=b;}
  setObjAligned(b) {this.objAligned=b;}
  setObjWireGradient(b) {this.objWireGradient=b;}
  setClearBuffer(b) {this.clearBuffer=b;}
  setFeedbackMode(m) {this.fmethod=m;}
  resetView() {
    this.rotationX=this.rotationY=this.rotationZ=this.velocityX=this.velocityY=this.velocityZ=0;
    this.centerX=this.objCenterX=this.centerY=this.objCenterY=0;this.fov=45;
    // The original does not rebuild the projection here: wheel/reset interaction is retained.
  }
  setMidKey(b) {this.midKey=b;}
  setObjMode(b) {this.objmodeKey=b;}
  setNoiseSize(s) {this.hfield.setNoiseSize(s);}
  setUVNoiseSize(s) {this.hfield.setUVNoiseSize(s);}
  setObjType(t) {this.objType=t===1?this.lDISK:this.lOBJECT;}
  setSurfaceFormat(property,value) {
    // At startup the WebGL target has not yet been allocated. There is no
    // retained surface to discard, and the original startup seed is kept.
    if(!this.projection) {this.gl[property]=value;return;}
    const queued=this.surfaceFormatPending;
    this.surfaceFormatPending={alpha:this.gl.alpha,multisampling:this.gl.multisampling,...queued,[property]:value};
    // Replacing and showing the Qt child widget also queues a paint when
    // the animation timer is stopped. Coalesce with any earlier timer paint.
    if(!queued)requestAnimationFrame(()=>{if(this.surfaceFormatPending)this.update();});
  }
  setAlphaChannel(b) {this.setSurfaceFormat('alpha',b);}
  setObjWireWidth(i) {this.objWireWidth=f(0.1*i);}
  setMultisampling(b) {this.setSurfaceFormat('multisampling',b);}
  setObjAlpha(i) {this.objAlpha=f(0.01*i);}
  setObjWireAlpha(i) {this.objWireAlpha=f(0.01*i);}
  setPlaneQuadratic(b) {this.planeQuadratic=b;this.scaleX=b?this.scale:Math.trunc(this.scale*this.canvas.width/this.canvas.height);}
  setDebugMode(b) {this.debugMode=b;}
  bindMouse() {
    const c=this.canvas;let activePointer=null,lastX=0,lastY=0;
    c.addEventListener('contextmenu',e=>e.preventDefault());
    const anchor=e=>{lastX=e.clientX;lastY=e.clientY;};
    c.addEventListener('pointerdown',e=>{
      if(activePointer!==null)return;
      activePointer=e.pointerId;
      anchor(e);
      c.setPointerCapture(e.pointerId);
      c.style.cursor='none';
    });
    // Chord changes deliver mouse events even while the pointer stays captured.
    c.addEventListener('mousedown',e=>{
      if(activePointer===null)return;
      anchor(e);
      c.style.cursor='none';
      if(e.button===1)e.preventDefault();
    });
    c.addEventListener('mouseup',e=>{
      if(activePointer===null)return;
      anchor(e);
      c.style.cursor='default';
    });
    const endDrag=e=>{
      if(e.pointerId!==activePointer)return;
      activePointer=null;
      c.style.cursor='default';
    };
    for(const event of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(event,endDrag);
    c.addEventListener('pointermove',e=>{
      if(e.pointerId!==activePointer||!e.buttons||e.button!==-1)return;
      const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;
      if((e.buttons&1)&&!this.midKey) {if(this.objmodeKey)this.objRotation=f(this.objRotation+dy*0.1);else this.velocityZ=f(this.velocityZ-(dx+dy)*0.01);}
      if((e.buttons&4)||((e.buttons&1)&&this.midKey)) {if(this.objmodeKey){this.objCenterY=f(this.objCenterY-dy*0.3);this.objCenterX=f(this.objCenterX+dx*0.3);}else{this.centerY=f(this.centerY-dy*0.1);this.centerX=f(this.centerX+dx*0.1);}}
      if(e.buttons&2) {if(this.objmodeKey)this.objOffset=f(this.objOffset+dy*0.1);else this.velocityX=f(this.velocityX+(dx+dy)*0.01);}
    });
    c.addEventListener('wheel',e=>{
      const {angle:delta}=wheelMotion(e);
      if(!delta)return;
      e.preventDefault();
      this.fov=f(this.fov+0.0001*delta);
      this.resizeGL(c.width,c.height);
    },{passive:false});
  }
}
