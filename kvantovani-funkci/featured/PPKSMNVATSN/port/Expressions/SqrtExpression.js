import { UnaryOperationExpression } from './MathExpression.js';

export class SqrtExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Math.sqrt(a);
  }
  toString() { return `sqrt(${this.InnerExpression})`; }
}
