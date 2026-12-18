import { UnaryOperationExpression } from './MathExpression.js';

export class SignExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Number.isNaN(a) ? a : a === 0 ? 0 : Math.sign(this.InnerExpression.Evaluate(x, y));
  }
  toString() { return `sign(${this.InnerExpression})`; }
}
