import { ConstantExpression, XVariableExpression, YVariableExpression } from './MathExpression.js';
import { expressionTypes } from './Operations.js';

const constructors = { ...expressionTypes, constant: ConstantExpression, x: XVariableExpression, y: YVariableExpression };
const operators = new Map(Object.entries(constructors).map(([name, type]) => [type, name]));

// Configuration text formats decimal values for display. Transfer the actual
// binary64 constants so exporting through a worker cannot re-round the AST.
export function packExpression(expression) {
  const operator = operators.get(expression.constructor);
  if (!operator) throw new TypeError('Expression cannot be transferred');
  if (operator === 'constant') return [operator, expression.Value];
  if (expression.InnerExpression) return [operator, packExpression(expression.InnerExpression)];
  if (expression.Left) return [operator, packExpression(expression.Left), packExpression(expression.Right)];
  return [operator];
}

export function unpackExpression([operator, ...args]) {
  const Type = constructors[operator];
  if (operator === 'constant') return new Type(args[0]);
  return new Type(...args.map(unpackExpression));
}
