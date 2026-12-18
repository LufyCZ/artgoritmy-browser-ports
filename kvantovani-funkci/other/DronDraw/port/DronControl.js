import {Settings} from './Settings.js';
import {targets} from './Resources.js';
export class DronControl {
    constructor() {
        this.ID = null; this.Selected = false;
        this.Width = 24; this.Height = 24;
        this.Location = {X: 0, Y: 0};
        this.lastLocalPos = {X: 0, Y: 0}; this.lastParentPos = {X: 0, Y: 0};
        this.element = document.createElement('button');
        this.element.className = 'dronControl';
        this.element.type = 'button';
        this.image = document.createElement('img'); this.image.alt = ''; this.element.append(this.image);
        this.SetImage();
    }
    SetToPos(newPos, parent) {
        this.lastLocalPos = {...newPos};
        let par;
        if (parent !== null) { par = parent; this.lastParentPos = {...parent}; }
        else par = {X: 0, Y: 0};
        this.Location = {X: newPos.X - Math.trunc(this.Width / 2) + par.X, Y: newPos.Y - Math.trunc(this.Height / 2) + par.Y};
        this.place();
    }
    ChangeParentPos(newParPos) {
        this.Location = {X: this.Location.X + (newParPos.X - this.lastParentPos.X), Y: this.Location.Y + (newParPos.Y - this.lastParentPos.Y)};
        this.lastParentPos = {...newParPos}; this.place();
    }
    ChangePos(newPos) {
        this.Location = {X: this.Location.X + (newPos.X - this.lastLocalPos.X), Y: this.Location.Y + (newPos.Y - this.lastLocalPos.Y)};
        this.lastLocalPos = {...newPos}; this.place();
    }
    SetImage() {
        const key = Settings.DronColor === 0 ? (this.Selected ? 'green_s' : 'red_u') : (this.Selected ? 'yellow_s' : 'blue_u');
        this.image.src = targets[key];
        this.element.setAttribute('aria-pressed', String(this.Selected));
    }
    place() { this.element.style.left = this.Location.X + 'px'; this.element.style.top = this.Location.Y + 'px'; }
}
