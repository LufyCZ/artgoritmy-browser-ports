import { Spiro } from './Spiro.js';
import { int, iabs, iadd, Color } from './java.js';
import { drawLine, paintSurface } from './raster.js';
export class jPreview {
    constructor(canvas) { this.canvas=canvas; this.m=this.n=this.a=this.phi=this.dt=0; }
    paintComponent(g) {
        if (this.m===0 || this.n===0 || this.dt===0) {
            g.fillStyle='#eeeeee';g.fillRect(0,0,g.canvas.width,g.canvas.height);return;
        }
        const width=g.canvas.width, height=g.canvas.height;
        let size=width>height ? height:width, maxx=0,maxy=0,x,y;
        const maxt=2*Math.PI;
        Spiro.init(this.m,this.n,this.a,this.phi,0.1);
        while(Spiro.t<maxt) {
            x=int(size*Spiro.getX()); y=int(size*Spiro.getY());
            if(iabs(x)>maxx) maxx=iabs(x); if(iabs(y)>maxy) maxy=iabs(y);
            Spiro.step();
        }
        if(maxx===0 && maxy===0) {
            g.fillStyle='#eeeeee';g.fillRect(0,0,g.canvas.width,g.canvas.height);return;
        }
        size/=((maxx>maxy ? maxx:maxy)/size); size/=2.1;
        Spiro.restart(); Spiro.dt=this.dt;
        maxx=int(size*Spiro.getX()); maxy=int(size*Spiro.getY());
        const surface=paintSurface(g,'#eeeeee');
        if(!surface)return;
        const {image}=surface, color=new Color(51,51,51);
        while(Spiro.t<maxt) {
            Spiro.step(); x=int(size*Spiro.getX()); y=int(size*Spiro.getY());
            drawLine(image,{x:iadd(maxx,int(width/2)),y:iadd(maxy,int(height/2))},
                {x:iadd(x,int(width/2)),y:iadd(y,int(height/2))},color);
            maxx=x; maxy=y;
        }
        g.putImageData(image,0,0);
    }
    repaint() { this.paintComponent(this.canvas.getContext('2d')); }
    setA(a) { this.a=a; } setM(m) { this.m=m; } setN(n) { this.n=n; }
    setPhi(phi) { this.phi=phi; } setDt(dt) { this.dt=dt; }
}
