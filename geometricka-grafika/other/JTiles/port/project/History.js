export class HistoryOverflowError extends Error {
  constructor(){super('java.lang.ArrayIndexOutOfBoundsException: arraycopy: last source index 21 out of bounds for object array[20]');}
}
export class History {
  constructor(){this.historyList=Array(20).fill(null);this.size=0;this.position=0;}
  canGoBack(){return this.position>0;} canGoForward(){return this.position<this.size-1;}
  back(){return this.canGoBack()?this.historyList[--this.position]:null;}
  forward(){return this.canGoForward()?this.historyList[++this.position]:null;}
  change(item){if(this.size===0){this.size=1;this.historyList[this.position]=item;return;}if(this.position<this.size-1){this.position++;this.historyList[this.position]=item;for(let i=this.position+1;i<this.size-1;i++)this.historyList[i]=null;}else{if(this.size===20){throw new HistoryOverflowError();}else{this.position++;this.historyList[this.position]=item;}}this.size=this.position+1;}
  clear(hi){for(let i=1;i<20;i++)this.historyList[i]=null;this.size=1;this.position=0;this.historyList[0]=hi;}
}
