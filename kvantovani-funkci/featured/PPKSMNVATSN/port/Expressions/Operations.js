import { AddExpression } from './AddExpression.js';
import { SubtractExpression } from './SubtractExpression.js';
import { MultiplyExpression } from './MultiplyExpression.js';
import { DivideExpression } from './DivideExpression.js';
import { PowerExpression } from './PowerExpression.js';
import { Atan2Expression } from './Atan2Expression.js';
import { MinExpression } from './MinExpression.js';
import { MaxExpression } from './MaxExpression.js';
import { AbsExpression } from './AbsExpression.js';
import { SinExpression } from './SinExpression.js';
import { CosExpression } from './CosExpression.js';
import { AcosExpression } from './AcosExpression.js';
import { AsinExpression } from './AsinExpression.js';
import { AtanExpression } from './AtanExpression.js';
import { TanExpression } from './TanExpression.js';
import { LogExpression } from './LogExpression.js';
import { FractExpression } from './FractExpression.js';
import { SignExpression } from './SignExpression.js';
import { ExpExpression } from './ExpExpression.js';
import { SqrtExpression } from './SqrtExpression.js';

export const expressionTypes = {
  '+': AddExpression,
  '-': SubtractExpression,
  '*': MultiplyExpression,
  '/': DivideExpression,
  '^': PowerExpression,
  'atan2': Atan2Expression,
  'min': MinExpression,
  'max': MaxExpression,
  'abs': AbsExpression,
  'sin': SinExpression,
  'cos': CosExpression,
  'acos': AcosExpression,
  'asin': AsinExpression,
  'atan': AtanExpression,
  'tan': TanExpression,
  'log': LogExpression,
  'fract': FractExpression,
  'sign': SignExpression,
  'exp': ExpExpression,
  'sqrt': SqrtExpression,
  'ln': LogExpression
};
