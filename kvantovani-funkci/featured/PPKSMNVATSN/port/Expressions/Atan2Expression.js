import { BinaryOperationExpression } from './MathExpression.js';
import { arctangent } from '../X87Math.js';

export class Atan2Expression extends BinaryOperationExpression {
  Evaluate(x, y) { return this.EvaluateAngle(x, y, false); }
  EvaluateWide(x, y) { return this.EvaluateAngle(x, y, true); }
  EvaluateAngle(x, y, wide) {
    const a = this.Left.Evaluate(x, y), b = this.Right.Evaluate(x, y);
    return arctangent(a, b, wide);
  }
  toString() { return `atan2(${this.Left}, ${this.Right})`; }
}
