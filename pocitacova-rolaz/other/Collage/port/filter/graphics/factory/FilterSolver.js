export class FilterSolver {
 constructor(filter,inputImage,inputVariables){this.filter=filter;this.variables={...filter.constants,...inputVariables,inputImage:{type:'PICTURE',value:inputImage}};this.moduleId=0;}
 nextStep(){if(this.isEnd())return false;const item=this.filter.queue[this.moduleId],vars={};for(const conn of item.connections)if(this.variables[conn.from])vars[conn.to]=this.variables[conn.from];this.variables[item.resultName]=item.module.getResult(vars);this.moduleId++;return true;}
 getResult(){return this.isEnd()&&this.variables.outputImage?.type==='PICTURE'?this.variables.outputImage.value:null;}
 isEnd(){return this.moduleId>=this.filter.queue.length;}
 getProgress(){return this.moduleId/this.filter.queue.length;}
}
