export class MethodFibo {
  constructor(m) { this.First = m?.First ?? 0n; this.Second = m?.Second ?? 1n; }
  getNext() { const num = this.First; this.First = this.Second; this.Second = BigInt.asUintN(64, this.Second + num); return num; }
  toString() { return "Fibonacciho posloupnost"; }
}
