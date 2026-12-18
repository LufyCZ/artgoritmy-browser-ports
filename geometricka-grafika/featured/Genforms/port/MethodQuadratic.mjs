export class MethodQuadratic {
  constructor(m) { this.Number = m?.Number ?? 0n; this.Step = m?.Step ?? 1n; }
  getNext() { this.Number = BigInt.asUintN(64, this.Number + this.Step); return BigInt.asUintN(64, this.Number * this.Number); }
  toString() { return "Kvadratická"; }
}
