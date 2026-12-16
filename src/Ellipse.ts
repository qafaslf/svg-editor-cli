import { Shape, type Attrs } from './Shape.js';

export class Ellipse extends Shape {
  readonly tag = 'ellipse';

  constructor(id: string, attrs: Attrs = {}) { super(id, attrs); }
  geometry(): string[] { return ["cx", "cy", "rx", "ry"]; }

  move(dx: number, dy: number): void {
    this.attributes.cx = String(Number(this.attributes.cx ?? 0) + dx);
    this.attributes.cy = String(Number(this.attributes.cy ?? 0) + dy);
  }

  scale(factor: number): void {
    for (const key of this.geometry()) {
      this.attributes[key] = String(Number(this.attributes[key] ?? 0) * factor);
    }
  }

  clone(): Ellipse { return new Ellipse(this.id, this.attributes); }
  position(): string { return `${this.attributes.cx},${this.attributes.cy}`; }
  summary(): string { return `cx=${this.attributes.cx} cy=${this.attributes.cy} rx=${this.attributes.rx} ry=${this.attributes.ry}${this.attributes.fill ? ` fill=${this.attributes.fill}` : ''}`; }
}
