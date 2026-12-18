import { UnaryOperationExpression } from './MathExpression.js';

export class FractExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return a - Math.trunc(a);
  }
  toString() { return `fract(${this.InnerExpression})`; }
}
