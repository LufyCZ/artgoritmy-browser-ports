export class Filter {
 constructor(id,name){this.id=id;this.name=name;this.constants={};this.queue=[];this.parameters={};this.presets=[];}
 addModule(module,connections,resultName){this.queue.push({module,connections,resultName});}
 addConstant(name,value){this.constants[name]=value;}
 addParameter(par){this.parameters[par.variable]=par;}
 addPreset(preset){this.presets.push(preset);}
 removePreset(preset){this.presets.splice(this.presets.indexOf(preset),1);}
 toString(){return this.name;}
}
