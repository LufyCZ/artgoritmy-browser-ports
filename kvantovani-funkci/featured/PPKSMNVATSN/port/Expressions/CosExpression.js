import { UnaryOperationExpression } from './MathExpression.js';
import { cosine } from '../X87Math.js';

export class CosExpression extends UnaryOperationExpression {
  Evaluate(x, y) { return cosine(this.InnerExpression.EvaluateWide(x, y)); }
  EvaluateWide(x, y) { return cosine(this.InnerExpression.EvaluateWide(x, y), true); }
  toString() { return `cos(${this.InnerExpression})`; }
}
