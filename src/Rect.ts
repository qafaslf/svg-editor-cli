import { Shape, type Attrs } from './Shape.js';

export class Rect extends Shape {
  readonly tag = 'rect';

  constructor(id: string, attrs: Attrs = {}) { super(id, attrs); }
  geometry(): string[] { return ["x", "y", "width", "height"]; }

  move(dx: number, dy: number): void {
    this.attributes.x = String(Number(this.attributes.x ?? 0) + dx);
    this.attributes.y = String(Number(this.attributes.y ?? 0) + dy);
  }

  scale(factor: number): void {
    for (const key of this.geometry()) {
      this.attributes[key] = String(Number(this.attributes[key] ?? 0) * factor);
    }
  }

  clone(): Rect { return new Rect(this.id, this.attributes); }
  position(): string { return `${this.attributes.x},${this.attributes.y}`; }
  summary(): string { return `x=${this.attributes.x} y=${this.attributes.y} w=${this.attributes.width} h=${this.attributes.height}${this.attributes.fill ? ` fill=${this.attributes.fill}` : ''}`; }
}
