import { Shape, type Attrs } from './Shape.js';

export class Rect extends Shape {
  readonly tag = 'rect';

  constructor(id: string, attrs: Attrs = {}) { super(id, attrs); }
  geometry(): string[] { return ["x", "y", "width", "height"]; }

  move(dx: number, dy: number): void {
    this.updateGeometry({
      x: Number(this.attributes.x ?? 0) + dx,
      y: Number(this.attributes.y ?? 0) + dy,
    });
  }

  scale(factor: number): void {
    const values = Object.fromEntries(this.geometry().map(key => [
      key, Number(this.attributes[key] ?? 0) * factor,
    ]));
    this.updateGeometry(values);
  }

  clone(): Rect { return new Rect(this.id, this.attributes); }
  position(): string { return `${this.attributes.x},${this.attributes.y}`; }
  summary(): string { return `x=${this.attributes.x} y=${this.attributes.y} w=${this.attributes.width} h=${this.attributes.height}${this.attributes.fill ? ` fill=${this.attributes.fill}` : ''}`; }
}
