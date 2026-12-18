import {f,noise,CRandom,qGray} from './helper.js';
export class Heightfield {
  static FLAT=0; static NOISE=1; static HEIGHTMAP=2;
  constructor(samples) {
    this._uvmode=0;this._heightmap=null;this._alpha=0;this.rmethod=0;
    this._noiseSize=1;this._uvnoiseSize=1;this.random=new CRandom();this.setSamples(samples);
  }
  setSamples(s) {
    this._samples=s;this._size=s*s;this._values=new Float32Array(this._size);
    this._stepx=this._stepy=f(2/(s-1));this.setReliefMode(this.rmethod);
  }
  setNoiseSize(s) {this._noiseSize=f(0.01*s);}
  setUVNoiseSize(s) {this._uvnoiseSize=f(0.1*s);}
  setUVMode(m) {this._uvmode=m;}
  setUVAlpha(a) {this._alpha=f(a);}
  setReliefMode(rm) {
    if(rm===Heightfield.HEIGHTMAP) {
      if(!this._heightmap) throw new Error('Access violation: Heightfield::_heightmap is null.');
      this.heightmapValues();
    } else if(rm!==Heightfield.NOISE) this.flattenValues();
    this.rmethod=rm;
  }
  flattenValues() {this._values.fill(0);}
  heightmapValues() {
    const im=this._heightmap,tw=f(im.width/this._samples),th=f(im.height/this._samples);
    for(let k=0;k<this._size;k++) {
      // This is intentionally not a conventional row/column heightmap lookup.
      const x=Math.trunc(f(f(tw*k)/this._samples)),y=Math.trunc(f(th*(k%this._samples))),p=4*(y*im.width+x);
      const gray=x<0||y<0||x>=im.width||y>=im.height?0:qGray(im.data[p],im.data[p+1],im.data[p+2]);
      this._values[k]=f(gray*0.00392157-0.5);
    }
  }
  setHeightmapImage(im) {this._heightmap=im;}
  randomUVValue(k,l,timer) {
    switch(this._uvmode) {
      case 1:return f((this.random.rand()%1000)*0.001);
      case 2:return f(f(0.5)*f(1+noise(f(f(f(this._uvnoiseSize/this._samples)*k)+0.005*timer),f(f(f(this._uvnoiseSize/this._samples)*l)+0.005*timer))));
      case 3:return f(0.5*(k%2+l%2));
      default:return 0;
    }
  }
  generateNoiseMesh(timer) {return this.generateMesh(timer,true);}
  generateMesh(timer,noiseMesh=false) {
    const n=this._samples,a=this._alpha,sx=this._stepx,sy=this._stepy;
    const simple=timer===undefined||(noiseMesh&&(this._uvmode===0||a===0));
    const vertices=[],quads=[];
    const uv=(k,l)=>f(f(f(f(1-a)*k)*sx)*0.5+f(a*this.randomUVValue(k,l,timer)));
    const uy=(k,l)=>f(f(f(f(1-a)*l)*sy)*0.5+f(a*this.randomUVValue(k,l,timer)));
    for(let i=0;i<n-1;i++) {
      const start=vertices.length/5;
      for(let j=0;j<n;j++) {
        for(let v=0;v<2;v++) {
          const row=i+v;
          // MSVC evaluates the second glTexCoord2f argument first (exe 0x90864e/0x908677).
          const vv=simple?f(f(row*sy)*0.5):uy(j,row);
          const u=simple?f(f(j*sx)*0.5):uv(j,i); // upper u also uses i, as in the C++.
          const z=noiseMesh?noise(f(f(f(this._noiseSize/n)*row)+(simple?0.001:0.01)*timer),f(f(f(this._noiseSize/n)*j)+(simple?0.001:0.01)*timer)):this._values[j+row*n];
          vertices.push(f(-1+f(j*sx)),f(-1+f(row*sy)),z,u,vv);
        }
      }
      for(let j=0;j<n-1;j++) {const k=start+j*2;quads.push(k,k+1,k+3,k+2);}
    }
    return {vertices:new Float32Array(vertices),quads};
  }
}
