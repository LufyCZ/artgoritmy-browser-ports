import { ImageInfo } from './ImageInfo.js';
import { ColorStop } from './ColorStop.js';
import { Parser } from './Expressions/Parser.js';
import { DotNetError } from './Numeric.js';

export class AppModel {
  constructor() {
    this.validationErrors = { ExpressionString: null, Width: null, Height: null };
    Object.assign(this, { CoordinateSystem: 'Cartesian', DomainXStart: -16, DomainYStart: -10, DomainXEnd: 16, DomainYEnd: 10, RangeEnd: 1, RangeStart: -1, CircleRadius: 0.5, Width: 800, Height: 600, AAQuality: 2 });
    this.Gradient = [new ColorStop(0, [139, 0, 0, 255]), new ColorStop(0.3, [255, 255, 255, 255]), new ColorStop(1, [240, 128, 128, 255])];
    this.SetExpression('min(sin(x), cos(y)) * cos(x) * sin(y) + x * 0.08');
  }
  SetExpression(value) {
    if (this.ExpressionString === value) return false;
    this.ExpressionString = value;
    try {
      const expression = Parser.Parse(value);
      this.validationErrors.ExpressionString = null; this.Expression = expression;
      return true;
    } catch (error) {
      if (error.name !== 'FormatException') throw error;
      this.validationErrors.ExpressionString = error.message;
      return false;
    }
  }
  CreateCurrentImageInfo() {
    const stops = this.Gradient.map(s => new ColorStop(s.Value, s.Color.slice())).sort((a, b) => Number.isNaN(a.Value) ? Number.isNaN(b.Value) ? 0 : -1 : Number.isNaN(b.Value) ? 1 : a.Value - b.Value);
    if (!stops.length) throw new DotNetError('ArgumentOutOfRangeException', 'Index was out of range. Must be non-negative and less than the size of the collection.\nParameter name: index');
    if (stops[0].Value !== 0) stops.unshift(new ColorStop(0, stops[0].Color));
    if (stops[stops.length - 1].Value !== 1) stops.push(new ColorStop(1, stops[stops.length - 1].Color));
    return new ImageInfo({ Width: this.Width, Height: this.Height, CoordinateSystem: this.CoordinateSystem, CircleRadius: this.CircleRadius, DomainLeft: this.DomainXStart, DomainTop: this.DomainYStart, DomainWidth: this.DomainXEnd - this.DomainXStart, DomainHeight: this.DomainYEnd - this.DomainYStart, RangeStart: this.RangeStart, RangeEnd: this.RangeEnd, GradientStops: stops, Expression: this.Expression.Clone() });
  }
  LoadConfig(text) {
    const info = ImageInfo.Parse(text);
    this.CoordinateSystem = info.CoordinateSystem; this.CircleRadius = info.CircleRadius;
    this.DomainXStart = info.DomainLeft; this.DomainXEnd = this.DomainXStart + info.DomainWidth;
    this.DomainYStart = info.DomainTop; this.DomainYEnd = this.DomainYStart + info.DomainHeight;
    this.RangeStart = info.RangeStart; this.RangeEnd = info.RangeEnd; this.Gradient = info.GradientStops;
    this.Expression = info.Expression; this.SetExpression(String(info.Expression));
  }
}
