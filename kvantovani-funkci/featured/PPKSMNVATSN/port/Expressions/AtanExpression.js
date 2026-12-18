import { UnaryOperationExpression } from './MathExpression.js';
import { unaryArctangent } from '../X87Math.js';

export class AtanExpression extends UnaryOperationExpression {
  Evaluate(x, y) { return unaryArctangent(this.InnerExpression.Evaluate(x, y)); }
  EvaluateWide(x, y) { return unaryArctangent(this.InnerExpression.Evaluate(x, y), true); }
  toString() { return `atan(${this.InnerExpression})`; }
}
