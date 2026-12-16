import { Shape, type Attrs } from './Shape.js';

export class Circle extends Shape {
  readonly tag = 'circle';

  constructor(id: string, attrs: Attrs = {}) { super(id, attrs); }
  geometry(): string[] { return ["cx", "cy", "r"]; }

  move(dx: number, dy: number): void {
    this.attributes.cx = String(Number(this.attributes.cx ?? 0) + dx);
    this.attributes.cy = String(Number(this.attributes.cy ?? 0) + dy);
  }

  scale(factor: number): void {
    for (const key of this.geometry()) {
      this.attributes[key] = String(Number(this.attributes[key] ?? 0) * factor);
    }
  }

  clone(): Circle { return new Circle(this.id, this.attributes); }
  position(): string { return `${this.attributes.cx},${this.attributes.cy}`; }
  summary(): string { return `cx=${this.attributes.cx} cy=${this.attributes.cy} r=${this.attributes.r}${this.attributes.fill ? ` fill=${this.attributes.fill}` : ''}`; }
}
