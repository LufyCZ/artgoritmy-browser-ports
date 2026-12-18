export class AModule {
 constructor(inputs,name,outputType='PICTURE'){this.inputs=inputs;this.name=name;this.outputType=outputType;}
 toString(){return this.name;}
 getResult(variables){for(const [name,type] of this.inputs){const value=variables[name];if(!value)throw Error(this.name+': Missing input ('+name+').');if(value.type!==type)throw Error('Bad input type ('+name+' - is '+value.type+', should be '+type+').');}return {type:this.outputType,value:this.getModuleResult(variables)};}
}
