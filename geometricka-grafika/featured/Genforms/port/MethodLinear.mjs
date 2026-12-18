export class MethodLinear {
  constructor(m) { this.Number = m?.Number ?? 0n; this.Step = m?.Step ?? 1n; }
  getNext() { this.Number = BigInt.asUintN(64, this.Number + this.Step); return this.Number; }
  toString() { return "Lineární"; }
}
