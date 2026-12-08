import { Shape, type Attrs } from './Shape.js';
export class Rect extends Shape {
  readonly tag = 'rect';
  constructor(id: string, attrs: Attrs = {}) { super(id, attrs); }
  geometry(): string[] { return ['x','y','width','height']; }
  move(dx: number, dy: number): void { this.attrs.x = String(n(this.attrs.x)+dx); this.attrs.y = String(n(this.attrs.y)+dy); }
  scale(f: number): void { for (const k of this.geometry()) this.attrs[k] = String(n(this.attrs[k])*f); }
  clone(): Rect { return new Rect(this.id, {...this.attrs}); }
  summary(): string { return `x=${this.attrs.x} y=${this.attrs.y} w=${this.attrs.width} h=${this.attrs.height}${fill(this.attrs)}`; }
}
const n=(v?:string)=>Number(v??0); const fill=(a:Attrs)=>a.fill?` fill=${a.fill}`:'';
