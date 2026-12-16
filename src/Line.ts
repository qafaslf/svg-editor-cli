import { Shape, type Attrs } from './Shape.js';

export class Line extends Shape {
  readonly tag = 'line';

  constructor(id: string, attrs: Attrs = {}) { super(id, attrs); }
  geometry(): string[] { return ["x1", "y1", "x2", "y2"]; }

  move(dx: number, dy: number): void {
    this.updateGeometry({
      x1: Number(this.attributes.x1 ?? 0) + dx,
      x2: Number(this.attributes.x2 ?? 0) + dx,
      y1: Number(this.attributes.y1 ?? 0) + dy,
      y2: Number(this.attributes.y2 ?? 0) + dy,
    });
  }

  scale(factor: number): void {
    const values = Object.fromEntries(this.geometry().map(key => [
      key, Number(this.attributes[key] ?? 0) * factor,
    ]));
    this.updateGeometry(values);
  }

  clone(): Line { return new Line(this.id, this.attributes); }
  position(): string { return `${this.attributes.x1},${this.attributes.y1}`; }
  summary(): string { return `(${this.attributes.x1},${this.attributes.y1}) -> (${this.attributes.x2},${this.attributes.y2})${this.attributes.stroke ? ` stroke=${this.attributes.stroke}` : ''}`; }
}
