export type Attrs = Record<string, string>;
export abstract class Shape {
  parent: Group | null = null;
  constructor(public id: string, public attrs: Attrs = {}) {}
  abstract readonly tag: string;
  abstract geometry(): string[];
  abstract clone(): Shape;
  abstract move(dx: number, dy: number): void;
  abstract scale(factor: number): void;
  set(attr: string, value: string): void {
    if (attr === 'text' || attr === 'label') throw new Error(`unknown attribute: ${attr}`);
    const allowed = new Set([...this.geometry(), 'fill', 'stroke', 'stroke-width']);
    if (!allowed.has(attr)) throw new Error(`unknown attribute: ${attr}`);
    if (this.geometry().includes(attr) && !Number.isFinite(Number(value))) throw new Error(`invalid number: ${value}`);
    this.attrs[attr] = value;
  }
  abstract summary(): string;
}
import type { Group } from './Group.js';
