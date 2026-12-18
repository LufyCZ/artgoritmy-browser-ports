import { Color } from './java.js';
export class MyPoints {
    constructor(x, y, color, size) {
        if (arguments.length === 0) Object.assign(this, {x:-1, y:-1, color:null, size:0});
        else if (typeof x === 'object') {
            const p = x;
            if (arguments.length === 1 && p instanceof MyPoints) Object.assign(this, p);
            else Object.assign(this, {x:p.x, y:p.y, color:y === undefined ? new Color(0) : y, size:color ?? 1});
        } else Object.assign(this, {x, y, color:color === undefined ? new Color(0) : color, size:size ?? 1});
    }
    getColor() { return this.color; }
    getSize() { return this.size; }
    getX() { return this.x; }
    getY() { return this.y; }
    getPoint() { return {x:this.x, y:this.y}; }
    setColor(color) { this.color = color; }
    setSize(size) { this.size = size; }
    setX(x) { this.x = x; }
    setY(y) { this.y = y; }
    myCompare(p) { return this.x === p.x && this.y === p.y; }
}
