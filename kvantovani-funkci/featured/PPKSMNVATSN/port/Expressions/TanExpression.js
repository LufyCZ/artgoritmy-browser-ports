import { UnaryOperationExpression } from './MathExpression.js';
import { tangent } from '../X87Math.js';

export class TanExpression extends UnaryOperationExpression {
  Evaluate(x, y) { return tangent(this.InnerExpression.Evaluate(x, y)); }
  EvaluateWide(x, y) { return tangent(this.InnerExpression.Evaluate(x, y), true); }
  toString() { return `tan(${this.InnerExpression})`; }
}
