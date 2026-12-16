import type { Group } from './Group.js';

export type Attrs = Record<string, string>;

export abstract class Shape {
  private parentValue: Group | null = null;
  protected attributes: Attrs;

  constructor(private readonly shapeId: string, attrs: Attrs = {}) {
    if (!shapeId.trim()) throw new Error('id must not be empty');
    this.attributes = { ...attrs };
  }

  get id(): string { return this.shapeId; }
  get parent(): Group | null { return this.parentValue; }
  get attrs(): Readonly<Attrs> { return Object.freeze({ ...this.attributes }); }

  /** Group updates this link after changing its child collection. */
  attachTo(parent: Group | null): void {
    if (parent && !parent.children.includes(this)) {
      throw new Error('parent must contain the shape');
    }
    if (this.parentValue && this.parentValue.children.includes(this)) {
      throw new Error('remove shape from its old parent first');
    }
    this.parentValue = parent;
  }

  abstract readonly tag: string;
  abstract geometry(): string[];
  abstract clone(): Shape;
  abstract move(dx: number, dy: number): void;
  abstract scale(factor: number): void;
  abstract position(): string;
  abstract summary(): string;

  protected updateGeometry(values: Record<string, number>): void {
    for (const value of Object.values(values)) {
      if (!Number.isFinite(value)) throw new Error('geometry update exceeds finite numeric range');
    }
    for (const [key, value] of Object.entries(values)) {
      this.attributes[key] = String(value);
    }
  }

  set(attr: string, value: string): void {
    const allowed = [...this.geometry(), 'fill', 'stroke', 'stroke-width'];
    if (!allowed.includes(attr)) throw new Error(`unknown attribute: ${attr}`);
    if (this.geometry().includes(attr) &&
        !isFiniteDecimal(value)) {
      throw new Error(`invalid number: ${value}`);
    }
    this.attributes[attr] = value;
  }
}

function isFiniteDecimal(value: string): boolean {
  const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  return decimalPattern.test(value.trim()) && Number.isFinite(Number(value));
}
