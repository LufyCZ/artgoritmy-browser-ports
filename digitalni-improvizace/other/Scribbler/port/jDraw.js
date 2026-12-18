import { MyPoints } from './MyPoints.js';
import { int, iadd, isub, elementAt, mathRandom, Color } from './java.js';
import { drawLine, drawingRaster, xorRect } from './raster.js';
export class jDraw {
    constructor(canvas = null, random = mathRandom) {
        this.canvas = canvas; this.random = random;
        this.paintMode = null; this.p1 = this.p2 = null;
        this.background = new Color(238,238,238);
        this.foreground = null;
        this.width = this.height = 0;
        this.eraseAll();
    }
    render(width,height,clip,context) {
        const surface=drawingRaster(width,height,this.background,clip,context);
        if(!surface)return null;
        const {image,left,top}=surface;
        const onScreen=Boolean(context);
        let iter_end = this.points_undo_ptr === -2 ? this.points.length : this.points_undo_ptr;
        // Graphics.setColor(null) is a no-op even for connections drawn
        // after trails. Before the first stroke the graphics uses foreground.
        let color = this.foreground ?? new Color(51,51,51), stroke = 1;
        for (let i = 0; i < iter_end - 1; i++) {
            const p = elementAt(this.points,i), pp = elementAt(this.points,i+1);
            if (p !== null && pp !== null) { if(p.color !== null) color = p.color; stroke = int(p.size / 10); drawLine(image,p,pp,color,stroke,left,top,onScreen); }
            else i++;
        }
        iter_end = this.lines_undo_ptr === -2 ? this.lines.length : this.lines_undo_ptr;
        for (let i = 0; i < iter_end - 1; i += 2) {
            const p = elementAt(this.lines,i), pp = elementAt(this.lines,i+1);
            if (p !== null && pp !== null) { if(pp.color !== null) color = pp.color; stroke = int(pp.size / 10); drawLine(image,p,pp,color,stroke,left,top,onScreen); }
            else i--;
        }
        if (this.paintMode === 'Rect' && this.p1 !== null && this.p2 !== null)
            xorRect(image,this.p1,this.p2,color,stroke,left,top);
        return surface;
    }
    paintComponent(g,clip) {
        const surface=this.render(g.canvas.width,g.canvas.height,clip,g);
        if(!surface)return;
        const {image,left,top}=surface;
        const pixels=g.createImageData(image.width,image.height);
        pixels.data.set(image.data);
        g.putImageData(pixels,left,top);
    }
    repaint(x,y,w,h) {
        if (!this.canvas) return;
        this.paintComponent(this.canvas.getContext('2d'), x === undefined ? null : [x,y,w,h]);
    }
    removeAllAfterUndoPointers() {
        if (this.points_undo_ptr !== -2) {
            if (this.points_undo_ptr === -1) this.points.length = 0;
            else this.points.splice(this.points_undo_ptr + 1);
        }
        if (this.lines_undo_ptr !== -2) {
            if (this.lines_undo_ptr === -1) this.lines.length = 0;
            else this.lines.splice(this.lines_undo_ptr + 1);
        }
        this.points_undo_ptr = this.lines_undo_ptr = -2;
    }
    addPoint(p,c,size) {
        this.points.push(c === undefined ? new MyPoints(p) : new MyPoints(p,c,size));
        this.removeAllAfterUndoPointers();
    }
    addSeparator() { this.points.push(null); this.lines.push(null); }
    doFunStuff(point,dist,intensity,c,size,fuzzyness) {
        let i;
        const near = this.nearPoints(point,dist);
        if (near.length > 0) {
            i = this.points.length - 2;
            while (i > 0 && elementAt(this.points,i) !== null &&
                this.linesAngle(point,elementAt(this.points,this.points.length-2),point,elementAt(this.points,i)) < 0.3 &&
                this.distance(point,elementAt(this.points,i)) <= dist) i--;
            while (i < this.points.length) {
                for (let j = 0; j < near.length; j++) {
                    if (elementAt(this.points,i) !== null && near[j].myCompare(elementAt(this.points,i))) { near.splice(j,1); break; }
                }
                i++;
            }
        }
        if (near.length > 0) {
            for (i = 0; i < intensity; i++) {
                const j = int(this.random.nextDouble() * near.length);
                this.lines.push(this.applyFuzzyness(near[j],fuzzyness,dist));
                this.lines.push(this.applyFuzzyness(new MyPoints(point,c,size),fuzzyness,dist));
                near.splice(j,1);
                if (near.length === 0) break;
            }
        }
    }
    nearPoints(point,dist) {
        const ret = [];
        for (let i=0; i<this.points.length-1; i++) {
            const p = this.points[i];
            if (p !== null && this.distance(p,point) <= dist) ret.push(new MyPoints(p));
        }
        return ret;
    }
    distance(a,b) {
        const x = isub(a.x,b.x), y = isub(a.y,b.y);
        return int(Math.sqrt(iadd(Math.imul(x,x),Math.imul(y,y))));
    }
    linesAngle(A,B,C,D) {
        const v1={x:isub(A.x,B.x),y:isub(A.y,B.y)}, v2={x:isub(C.x,D.x),y:isub(C.y,D.y)};
        const a=iadd(Math.imul(v1.x,v2.x),Math.imul(v1.y,v2.y));
        const v1_len=this.vectorLen(v1), v2_len=this.vectorLen(v2);
        if (v1_len === 0 || v2_len === 0) return 0;
        return Math.acos(a/(v1_len*v2_len));
    }
    vectorLen(v) { return Math.sqrt(iadd(Math.imul(v.x,v.x),Math.imul(v.y,v.y))); }
    eraseAll() {
        this.points=[]; this.lines=[]; this.points_undo_ptr=this.lines_undo_ptr=-2;
        this.tmp_lines=this.tmp_points=null;
    }
    getPoints() { return this.points; }
    getLines() { return this.lines; }
    setPoints(points) { this.points=points; }
    setLines(lines) { this.lines=lines; }
    undo() {
        if (this.points_undo_ptr === -2) {
            this.points_undo_ptr=this.points.length-1; this.lines_undo_ptr=this.lines.length-1;
        }
        this.points_undo_ptr--;
        while (this.points_undo_ptr >= 0 && elementAt(this.points,this.points_undo_ptr) !== null) this.points_undo_ptr--;
        this.lines_undo_ptr--;
        while (this.lines_undo_ptr >= 0 && elementAt(this.lines,this.lines_undo_ptr) !== null) this.lines_undo_ptr--;
        return this.canUndo();
    }
    redo() {
        if (this.points_undo_ptr >= this.points.length-1) { this.points_undo_ptr=this.lines_undo_ptr=-2; return false; }
        this.points_undo_ptr++;
        while (this.points_undo_ptr < this.points.length && elementAt(this.points,this.points_undo_ptr) !== null) this.points_undo_ptr++;
        this.lines_undo_ptr++;
        while (this.lines_undo_ptr < this.lines.length && elementAt(this.lines,this.lines_undo_ptr) !== null) this.lines_undo_ptr++;
        return this.canRedo();
    }
    applyFuzzyness(p,fuzzyness,radius) {
        if (fuzzyness !== 0) {
            const f=fuzzyness/100.0;
            const dx=int(f*radius/2-this.random.nextDouble()*f*radius);
            const dy=int(f*radius/2-this.random.nextDouble()*f*radius);
            p.x=iadd(p.x,dx); p.y=iadd(p.y,dy);
        }
        return p;
    }
    canUndo() { return this.points_undo_ptr !== -1; }
    canRedo() { return this.points_undo_ptr !== -2 && this.points_undo_ptr < this.points.length-1; }
    paintRect(p1,p2) { this.p1=p1; this.p2=p2; }
    setPaintMode(paintMode) {
        this.paintMode=paintMode;
        if (paintMode === 'Normal') {
            if (this.tmp_points !== null) { this.points=[...this.tmp_points]; this.tmp_points=null; }
            if (this.tmp_lines !== null) { this.lines=[...this.tmp_lines]; this.tmp_lines=null; }
        } else {
            if (this.tmp_points !== null) this.points=[...this.tmp_points]; else this.tmp_points=[...this.points];
            if (this.tmp_lines !== null) this.lines=[...this.tmp_lines]; else this.tmp_lines=[...this.lines];
        }
    }
}
