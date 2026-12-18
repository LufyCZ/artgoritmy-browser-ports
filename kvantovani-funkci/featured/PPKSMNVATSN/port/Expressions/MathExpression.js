import { formatDouble } from '../Numeric.js';

export class MathExpression {
  EvaluateWide(x, y) { return this.Evaluate(x, y); }
}
export class ConstantExpression extends MathExpression {
  constructor(value) { super(); this.Value = value; }
  Clone() { return new ConstantExpression(this.Value); }
  Evaluate() { return this.Value; }
  toString() { return this.Value === Math.PI ? 'pi' : this.Value === Math.E ? 'e' : formatDouble(this.Value); }
}
export class XVariableExpression extends MathExpression {
  Clone() { return new XVariableExpression(); }
  Evaluate(x) { return x; }
  toString() { return 'x'; }
}
export class YVariableExpression extends MathExpression {
  Clone() { return new YVariableExpression(); }
  Evaluate(x, y) { return y; }
  toString() { return 'y'; }
}
export class BinaryOperationExpression extends MathExpression {
  constructor(left, right) { super(); this.Left = left; this.Right = right; }
  Clone() { return new this.constructor(this.Left.Clone(), this.Right.Clone()); }
}
export class UnaryOperationExpression extends MathExpression {
  constructor(innerExpression) { super(); this.InnerExpression = innerExpression; }
  Clone() { return new this.constructor(this.InnerExpression.Clone()); }
}
