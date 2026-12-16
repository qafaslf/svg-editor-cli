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
    this.attributes.x = String(Number(this.attributes.x ?? 0) + dx);
    this.attributes.y = String(Number(this.attributes.y ?? 0) + dy);
  }

  scale(factor: number): void {
    for (const key of this.geometry()) {
      this.attributes[key] = String(Number(this.attributes[key] ?? 0) * factor);
    }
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
