import { BinaryOperationExpression } from './MathExpression.js';
import { subtract } from '../X87Math.js';

export class SubtractExpression extends BinaryOperationExpression {
  Evaluate(x, y) {
    const left = this.Left.Evaluate(x, y), right = this.Right.EvaluateWide(x, y);
    return subtract(left, right);
  }
  toString() { return `(${this.Left}-${this.Right})`; }
}
