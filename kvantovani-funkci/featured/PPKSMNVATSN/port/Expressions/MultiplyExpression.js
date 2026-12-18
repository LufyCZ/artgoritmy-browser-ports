import { BinaryOperationExpression } from './MathExpression.js';
import { multiply } from '../X87Math.js';

export class MultiplyExpression extends BinaryOperationExpression {
  Evaluate(x, y) {
    const left = this.Left.Evaluate(x, y), right = this.Right.EvaluateWide(x, y);
    return multiply(left, right);
  }
  toString() { return `(${this.Left}*${this.Right})`; }
}
