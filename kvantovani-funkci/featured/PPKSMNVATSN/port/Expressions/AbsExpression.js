import { UnaryOperationExpression } from './MathExpression.js';

export class AbsExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Math.abs(a);
  }
  toString() { return `abs(${this.InnerExpression})`; }
}
