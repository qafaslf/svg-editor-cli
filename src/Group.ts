import { Shape, type Attrs } from './Shape.js';

export class Group extends Shape {
  readonly tag = 'g';
  private readonly childShapes: Shape[] = [];

  constructor(id: string, attrs: Attrs = {}, private readonly shapeKind?: string) {
    super(id, attrs);
  }

  get children(): readonly Shape[] { return Object.freeze([...this.childShapes]); }
  get kind(): string | undefined { return this.shapeKind; }
  geometry(): string[] { return []; }
  position(): string { return ''; }

  move(dx: number, dy: number): void {
    for (const shape of this.childShapes) shape.move(dx, dy);
  }

  scale(factor: number): void {
    for (const shape of this.childShapes) shape.scale(factor);
  }

  set(attr: string, value: string): void {
    if (attr !== 'fill' && attr !== 'stroke' && attr !== 'stroke-width') {
      throw new Error(`unknown attribute: ${attr}`);
    }
    this.attributes[attr] = value;
  }

  add(shape: Shape, index = this.childShapes.length): void {
    for (let ancestor: Group | null = this; ancestor; ancestor = ancestor.parent) {
      if (ancestor === shape) throw new Error('cannot create a cycle in the shape tree');
    }
    shape.parent?.remove(shape);
    this.childShapes.splice(index, 0, shape);
    shape.attachTo(this);
  }

  remove(shape: Shape): number {
    const index = this.childShapes.indexOf(shape);
    if (index >= 0) {
      this.childShapes.splice(index, 1);
      shape.attachTo(null);
    }
    return index;
  }

  clone(): Group {
    const group = new Group(this.id, this.attributes, this.kind);
    for (const child of this.childShapes) group.add(child.clone());
    return group;
  }

  summary(): string { return this.kind ? `(${this.kind})` : ''; }
}
