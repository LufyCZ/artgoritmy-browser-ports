import { UnaryOperationExpression } from './MathExpression.js';

export class LogExpression extends UnaryOperationExpression {
  Evaluate(x, y) {
    const a = this.InnerExpression.Evaluate(x, y);
    return Math.log(a);
  }
  toString() { return `log(${this.InnerExpression})`; }
}
