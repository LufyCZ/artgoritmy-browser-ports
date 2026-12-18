import { BinaryOperationExpression } from './MathExpression.js';
import { add } from '../X87Math.js';

export class AddExpression extends BinaryOperationExpression {
  Evaluate(x, y) {
    const left = this.Left.Evaluate(x, y), right = this.Right.EvaluateWide(x, y);
    return add(left, right);
  }
  toString() { return `(${this.Left}+${this.Right})`; }
}
