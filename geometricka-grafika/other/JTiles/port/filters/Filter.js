export class Filter { getName(){return this.name;} getDescription(){return this.description;} toString(){return this.getName();} showSettings(parent){return parent(this);} }
