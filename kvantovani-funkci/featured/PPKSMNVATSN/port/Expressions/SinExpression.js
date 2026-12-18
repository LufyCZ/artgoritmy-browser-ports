import { UnaryOperationExpression } from './MathExpression.js';
import { sine } from '../X87Math.js';

export class SinExpression extends UnaryOperationExpression {
  Evaluate(x, y) { return sine(this.InnerExpression.EvaluateWide(x, y)); }
  EvaluateWide(x, y) { return sine(this.InnerExpression.EvaluateWide(x, y), true); }
  toString() { return `sin(${this.InnerExpression})`; }
}
