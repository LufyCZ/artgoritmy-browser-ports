import { UnaryOperationExpression } from './MathExpression.js';

export class ExpExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Math.exp(a);
  }
  toString() { return `exp(${this.InnerExpression})`; }
}
