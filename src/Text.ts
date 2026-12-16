import { Shape, type Attrs } from './Shape.js';

export class Text extends Shape {
  readonly tag = 'text';
  private textContent: string;

  constructor(id: string, attrs: Attrs = {}, content = '') {
    super(id, attrs);
    this.textContent = content;
  }

  get content(): string { return this.textContent; }
  geometry(): string[] { return ["x", "y"]; }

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

  set(attr: string, value: string): void {
    if (attr === 'text') {
      this.textContent = value;
      return;
    }
    super.set(attr, value);
  }

  clone(): Text { return new Text(this.id, this.attributes, this.content); }
  position(): string { return `${this.attributes.x},${this.attributes.y}`; }
  summary(): string { return `(${this.attributes.x},${this.attributes.y}) "${this.textContent}"`; }
}
