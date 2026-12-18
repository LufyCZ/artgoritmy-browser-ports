import { UnaryOperationExpression } from './MathExpression.js';

export class AsinExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Math.asin(a);
  }
  toString() { return `asin(${this.InnerExpression})`; }
}
