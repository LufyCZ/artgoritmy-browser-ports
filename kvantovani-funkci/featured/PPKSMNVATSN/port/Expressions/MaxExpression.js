import { BinaryOperationExpression } from './MathExpression.js';

export class MaxExpression extends BinaryOperationExpression {
  Evaluate(x, y) {
    const a = this.Left.Evaluate(x, y), b = this.Right.Evaluate(x, y);
    return a > b ? a : Number.isNaN(a) ? a : b;
  }
  toString() { return `max(${this.Left}, ${this.Right})`; }
}
