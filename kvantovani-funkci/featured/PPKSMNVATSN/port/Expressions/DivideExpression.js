import { BinaryOperationExpression } from './MathExpression.js';
import { divide } from '../X87Math.js';

export class DivideExpression extends BinaryOperationExpression {
  Evaluate(x, y) {
    const left = this.Left.Evaluate(x, y), right = this.Right.EvaluateWide(x, y);
    return divide(left, right);
  }
  toString() { return `(${this.Left}/${this.Right})`; }
}
