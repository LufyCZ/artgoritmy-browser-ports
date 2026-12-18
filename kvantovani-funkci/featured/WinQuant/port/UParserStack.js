export class EStackEmpty extends Error {}
export class TParserStack {
  constructor(){this.items=[];}
  ClearStack(){this.items=[];}
  Reverse(){this.items.reverse();}
  Copy(source){this.items=source.items.slice();}
  Push(val){this.items.push(val);}
  Pop(){if(this.Empty())throw new EStackEmpty('INTERNAL ERROR: Trying to pop from empty stack!');return this.items.pop();}
  Peek(){if(this.Empty())throw new EStackEmpty('INTERNAL ERROR: Trying to peek from empty stack!');return this.items.at(-1);}
  Empty(){return this.items.length===0;}
}
