// Fixed-function subset used by RenderWidget.cpp (lighting and depth testing are disabled).
import {f} from './helper.js';
export const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
export function multiply(a,b) {
  const c=new Float32Array(16);
  for(let j=0;j<4;j++) for(let i=0;i<4;i++) c[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3];
  return c;
}
export function translate(m,x,y,z=0) {const n=identity();n[12]=x;n[13]=y;n[14]=z;return multiply(m,n);}
export function scale(m,x,y,z=1) {const n=identity();n[0]=x;n[5]=y;n[10]=z;return multiply(m,n);}
export function rotate(m,degrees,axis=2) {
  const n=identity(),r=degrees*Math.PI/180,c=f(Math.cos(r)),s=f(Math.sin(r));
  const i=(axis+1)%3,j=(axis+2)%3;n[i*4+i]=c;n[j*4+j]=c;n[i*4+j]=s;n[j*4+i]=-s;
  return multiply(m,n);
}
export function perspective(fov,aspect) {
  const sine=Math.sin(fov*Math.PI/360);
  if(sine===0||aspect===0) return translate(identity(),0,0,-250); // gluLookAt still runs after gluPerspective's early return.
  const cot=Math.cos(fov*Math.PI/360)/sine,near=f(0.1),far=1000;
  const m=new Float32Array(16);m[0]=cot/aspect;m[5]=cot;m[10]=-(far+near)/(far-near);m[11]=-1;m[14]=-2*near*far/(far-near);
  return translate(m,0,0,-250);
}
export function quad() {return {vertices:new Float32Array([-1,-1,0,0,0,1,-1,0,1,0,1,1,0,1,1,-1,1,0,0,1]),quads:[0,1,2,3],outline:[0,1,2,3]};}
export function disk() {
  const vertices=[],quads=[],outline=[];
  for(let ring=0;ring<=20;ring++) for(let s=0;s<=40;s++) {
    const a=s===40?0:s*2*Math.PI/40,r=ring/20,x=f(f(Math.sin(a))*r),y=f(f(Math.cos(a))*r);
    vertices.push(x,y,0,f(0.5+x*0.5),f(0.5+y*0.5));
    if(ring===20&&s<40) outline.push(ring*41+s);
    if(ring<20&&s<40) {const k=ring*41+s;quads.push(k,k+41,k+42,k+1);}
  }
  return {vertices:new Float32Array(vertices),quads,outline};
}
const clipDistances=[
  p=>p[3]+p[0],p=>p[3]-p[0],p=>p[3]+p[1],p=>p[3]-p[1],p=>p[3]+p[2],p=>p[3]-p[2],
];
function clipIntersection(a,b,da,db) {
  const t=da/(da-db);
  return a.map((v,i)=>v+t*(b[i]-v));
}
export function clipPolygon(vertices) {
  for(const distance of clipDistances) {
    if(!vertices.length)break;
    const clipped=[];
    let a=vertices.at(-1),da=distance(a);
    for(const b of vertices) {
      const db=distance(b);
      if((da<0)!==(db<0))clipped.push(clipIntersection(a,b,da,db));
      if(db>=0)clipped.push(b);
      a=b;da=db;
    }
    vertices=clipped;
  }
  return vertices;
}
function clipSegment(a,b) {
  for(const distance of clipDistances) {
    const da=distance(a),db=distance(b);
    if(da<0&&db<0)return null;
    if(da<0)a=clipIntersection(a,b,da,db);
    else if(db<0)b=clipIntersection(a,b,da,db);
  }
  return [a,b];
}
export class FixedGL {
  constructor(canvas) {
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
    if(!this.gl) throw new Error('OpenGL initialization failed: WebGL 2.0 is not available.');
    const gl=this.gl;
    const shader=(type,text)=>{const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));return s;};
    this.program=gl.createProgram();
    gl.attachShader(this.program,shader(gl.VERTEX_SHADER,`#version 300 es
      in vec4 aPosition; in vec2 aUV; in vec3 aLine;
      uniform mat4 uMatrix;out vec2 uv;flat out vec3 line;
      void main(){gl_Position=uMatrix*aPosition;uv=aUV;line=aLine;}`));
    gl.attachShader(this.program,shader(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float; in vec2 uv; flat in vec3 line;out vec4 outColor;
      uniform sampler2D uTexture; uniform bool uTextured; uniform vec4 uColor;uniform float uHalfWidth;
      // Fraction of a square pixel on one side of a parallel line.
      // Projecting the square onto the normal gives two convolved
      // uniform intervals, with a triangular ramp at each end.
      float pixelArea(float d,float run,float rise){
        float distance=abs(d);
        float inner=(run-rise)*0.5;
        if(distance<=inner)return 0.5+d/run;
        float corner=max(0.0,(run+rise)*0.5-distance);
        float tail=rise>0.0?corner*corner/(2.0*run*rise):0.0;
        return d<0.0?tail:1.0-tail;
      }
      void main(){vec4 c=uColor;if(uTextured)c*=texture(uTexture,uv);
      if(uHalfWidth>0.0){
        float d=abs(dot(gl_FragCoord.xy,line.xy)-line.z);
        vec2 axis=abs(line.xy);
        float run=max(axis.x,axis.y),rise=min(axis.x,axis.y);
        c.a*=pixelArea(d+uHalfWidth,run,rise)-pixelArea(d-uHalfWidth,run,rise);
      }
      if(c.a<=0.0)discard;outColor=c;}`));
    gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(this.program));
    this.locations={};for(const k of ['uMatrix','uTexture','uTextured','uColor','uHalfWidth']) this.locations[k]=gl.getUniformLocation(this.program,k);
    this.attributes={};for(const k of ['aPosition','aUV','aLine']) this.attributes[k]=gl.getAttribLocation(this.program,k);
    this.buffer=gl.createBuffer();this.texture=gl.createTexture();this.debugTexture=gl.createTexture();
    this.colorTexture=gl.createTexture();this.framebuffer=gl.createFramebuffer();this.msFramebuffer=gl.createFramebuffer();this.msColor=gl.createRenderbuffer();
    this.initializeFeedback();
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    this.multisampling=false;this.alpha=false;this.meshCache=new WeakMap();
  }
  textureParameters(tex) {
    const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  }
  initializeFeedback() {
    const gl=this.gl;
    // In the desktop fixed-function pipeline an incomplete texture does not
    // modulate the primary color. White is the neutral sample for WebGL.
    this.textureParameters(this.texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  }
  resize(w,h) {
    const gl=this.gl;this.width=w;this.height=h;this.canvas.width=w;this.canvas.height=h;gl.viewport(0,0,w,h);
    this.textureParameters(this.colorTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.colorTexture,0);
    this.samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    gl.bindRenderbuffer(gl.RENDERBUFFER,this.msColor);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.RGBA8,w,h);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.msFramebuffer);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,this.msColor);
    this.bindTarget();this.clear();
  }
  resetSurfaceFormat(alpha,multisampling) {
    const gl=this.gl;
    this.alpha=alpha;this.multisampling=multisampling;
    // Old backbuffer pixels and the old texture ID do not survive a fresh
    // QGLWidget surface.
    this.initializeFeedback();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer);this.clear();
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.msFramebuffer);this.clear();
    this.bindTarget();
  }
  bindTarget() {this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,this.multisampling?this.msFramebuffer:this.framebuffer);this.gl.colorMask(true,true,true,this.alpha);}
  clear() {const gl=this.gl;gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,this.alpha?0:1);gl.clear(gl.COLOR_BUFFER_BIT);gl.colorMask(true,true,true,this.alpha);}
  resolve() {
    const gl=this.gl;if(!this.multisampling)return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.msFramebuffer);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.framebuffer);
    gl.blitFramebuffer(0,0,this.canvas.width,this.canvas.height,0,0,this.canvas.width,this.canvas.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  }
  copyFeedback() {
    // The Windows reference rejects non-power-of-two framebuffer copies.
    // A failed copy leaves the existing texture in place, including the
    // neutral white sample when no frame has been copied yet.
    const {width,height}=this.canvas;
    if((width&(width-1))||(height&(height-1)))return;
    const gl=this.gl;this.resolve();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.framebuffer);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,width,height,0);this.bindTarget();
  }
  present() {
    const gl=this.gl;this.resolve();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.framebuffer);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
    gl.blitFramebuffer(0,0,this.canvas.width,this.canvas.height,0,0,this.canvas.width,this.canvas.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);this.bindTarget();
  }
  grabFrameBuffer() {
    const gl=this.gl,{width,height}=this.canvas,pixels=new Uint8Array(width*height*4),data=new Uint8ClampedArray(pixels.length);
    this.resolve();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.framebuffer);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);this.bindTarget();
    for(let y=0;y<height;y++)data.set(pixels.subarray(y*width*4,(y+1)*width*4),(height-y-1)*width*4);
    // QGLWidget::grabFrameBuffer(false) discards alpha without multiplying RGB.
    for(let i=3;i<data.length;i+=4)data[i]=255;
    return {width,height,data};
  }
  setup(matrix,color,textured,texture=this.texture,halfWidth=0) {
    const gl=this.gl;gl.useProgram(this.program);gl.uniformMatrix4fv(this.locations.uMatrix,false,matrix);gl.uniform4fv(this.locations.uColor,color);
    gl.uniform1i(this.locations.uTextured,textured?1:0);gl.uniform1i(this.locations.uTexture,0);gl.uniform1f(this.locations.uHalfWidth,halfWidth);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  }
  draw(mesh,matrix,color=[1,1,1,1],textured=false,wire=false,width=1) {
    if(wire) return this.drawLines(mesh,matrix,color,width);
    const gl=this.gl;let data=this.meshCache.get(mesh);
    if(!data){const a=[];for(let i=0;i<mesh.quads.length;i+=4) {const q=mesh.quads.slice(i,i+4);for(const k of [q[0],q[1],q[2],q[0],q[2],q[3]]) a.push(...mesh.vertices.subarray(k*5,k*5+5));}data=new Float32Array(a);this.meshCache.set(mesh,data);}
    this.setup(matrix,color,textured);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.attributes.aPosition);gl.vertexAttribPointer(this.attributes.aPosition,3,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(this.attributes.aUV);gl.vertexAttribPointer(this.attributes.aUV,2,gl.FLOAT,false,20,12);
    gl.disableVertexAttribArray(this.attributes.aLine);
    gl.drawArrays(gl.TRIANGLES,0,data.length/5);
  }
  drawLines(mesh,matrix,color,width) {
    const gl=this.gl,v=mesh.vertices,out=[];
    const project=k=>{const x=v[k*5],y=v[k*5+1],z=v[k*5+2];return [matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13],matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14],matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15]];};
    const half=Math.max(width,1)*0.5;
    const {width:viewportWidth,height:viewportHeight}=this.canvas;
    const expand=(a,b)=>{
      if(a[3]<=0||b[3]<=0)return;
      const ax=a[0]/a[3],ay=a[1]/a[3];
      const dx=(b[0]/b[3]-ax)*viewportWidth,dy=(b[1]/b[3]-ay)*viewportHeight;
      const len=Math.hypot(dx,dy);if(!len)return;
      const nx=-dy/len,ny=dx/len;
      const footprint=Math.abs(nx)+Math.abs(ny);
      // On an MSAA target all samples within a covered pixel need the
      // same already-filtered alpha, including samples beyond the ramp.
      const coverage=half+footprint*(this.multisampling?1:0.5);
      const ox=nx*coverage*2/viewportWidth,oy=ny*coverage*2/viewportHeight;
      const distance=nx*(ax+1)*viewportWidth*0.5+ny*(ay+1)*viewportHeight*0.5;
      const side=(p,s)=>[p[0]/p[3]+s*ox,p[1]/p[3]+s*oy,p[2]/p[3],1,0,0,nx,ny,distance];
      const ap=side(a,1),am=side(a,-1),bp=side(b,1),bm=side(b,-1);out.push(...ap,...am,...bp,...bp,...am,...bm);
    };
    if(mesh.outline) {
      const polygon=mesh.outline.map(project);
      for(let j=0;j<polygon.length;j++) {
        const segment=clipSegment(polygon[j],polygon[(j+1)%polygon.length]);
        if(segment)expand(...segment);
      }
    } else for(let i=0;i<mesh.quads.length;i+=4) {
      // Desktop GL clips a polygon before GL_LINE mode draws its boundary,
      // including new edges along the clip planes. Explicit line loops don't.
      const polygon=clipPolygon(mesh.quads.slice(i,i+4).map(project));
      for(let j=0;j<polygon.length;j++)expand(polygon[j],polygon[(j+1)%polygon.length]);
    }
    this.setup(identity(),color,false,this.texture,half);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(out),gl.STREAM_DRAW);
    for(const [name,size,offset] of [['aPosition',4,0],['aUV',2,16],['aLine',3,24]]) {gl.enableVertexAttribArray(this.attributes[name]);gl.vertexAttribPointer(this.attributes[name],size,gl.FLOAT,false,36,offset);}
    gl.drawArrays(gl.TRIANGLES,0,out.length/9);
  }
  debug(lines) {
    const c=document.createElement('canvas');c.width=this.canvas.width;c.height=this.canvas.height;
    const ctx=c.getContext('2d');ctx.font='13px Arial';ctx.fillStyle='#00ff00';for(const [text,y] of lines)ctx.fillText(text,10,y);
    const gl=this.gl;this.textureParameters(this.debugTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    const mesh=quad();this.setup(identity(),[1,1,1,1],true,this.debugTexture);
    const data=new Float32Array([ ...mesh.vertices.slice(0,15), ...mesh.vertices.slice(0,5), ...mesh.vertices.slice(10,20)]);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.attributes.aPosition);gl.vertexAttribPointer(this.attributes.aPosition,3,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(this.attributes.aUV);gl.vertexAttribPointer(this.attributes.aUV,2,gl.FLOAT,false,20,12);
    gl.disableVertexAttribArray(this.attributes.aLine);gl.drawArrays(gl.TRIANGLES,0,6);
  }
}
