import { UnaryOperationExpression } from './MathExpression.js';

export class AcosExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Math.acos(a);
  }
  toString() { return `acos(${this.InnerExpression})`; }
}
