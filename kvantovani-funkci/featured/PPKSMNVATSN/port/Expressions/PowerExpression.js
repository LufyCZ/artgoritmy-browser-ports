import { BinaryOperationExpression } from './MathExpression.js';
import { squareRoot } from '../X87Math.js';

export class PowerExpression extends BinaryOperationExpression {
  Evaluate(x, y) {
    const a = this.Left.Evaluate(x, y), b = this.Right.Evaluate(x, y);
    // Framework 4 propagates NaN even for an exponent of zero.
    if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
    if (a === 1 && !Number.isFinite(b)) return 1;
    // At exponent 1/2 the original x86 result matches a 64-bit significand
    // rounded to binary64, including a tie just below one.
    if (b === 0.5 && a > 0 && Number.isFinite(a)) return squareRoot(a);
    return Math.pow(a, b);
  }
  toString() { return `(${this.Left}^${this.Right})`; }
}
