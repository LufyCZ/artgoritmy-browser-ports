export class BCurveList {
  constructor() { this.bcList = []; }
  add(bcg, num) { for (let i = 0; i < num; i++) this.bcList.push(bcg.genBCurve()); }
  clear() { this.bcList.length = 0; }
  pop(p) {
    const size = this.bcList.length;
    if (size <= p) this.clear();
    else for (let i = 1; i <= p; i++) this.bcList.splice(size - i, 1);
  }
  drawCurves(g) { for (const bc of this.bcList) bc.drawBCurve(g); }
  getSize() { return this.bcList.length; }
  getCurve(i) { return this.bcList[i]; }
  addCurve(bc) { this.bcList.push(bc); }
  getList() { return this.bcList; }
  setList(al) { this.bcList = al; }
}
