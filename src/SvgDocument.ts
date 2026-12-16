import { DOMParser } from '@xmldom/xmldom';
import { Group } from './Group.js';
import { ShapeFactory } from './ShapeFactory.js';
import { Shape, type Attrs } from './Shape.js';
import { Text } from './Text.js';

export class SvgDocument {
  private rootGroup = new Group('__root__');
  private widthValue: number;
  private heightValue: number;
  private filePath: string | undefined;

  constructor(width = 800, height = 600, path?: string) {
    this.validateDimensions(width, height);
    this.widthValue = width;
    this.heightValue = height;
    this.filePath = path;
  }

  get root(): Group { return this.rootGroup; }
  get width(): number { return this.widthValue; }
  get height(): number { return this.heightValue; }
  get path(): string | undefined { return this.filePath; }

  resize(width: number, height: number): void {
    this.validateDimensions(width, height);
    this.widthValue = width;
    this.heightValue = height;
  }

  setPath(path: string): void { this.filePath = path; }

  all(): Shape[] {
    const shapes: Shape[] = [];
    const visit = (group: Group): void => {
      for (const shape of group.children) {
        shapes.push(shape);
        if (shape instanceof Group) visit(shape);
      }
    };
    visit(this.rootGroup);
    return shapes;
  }

  find(id: string): Shape | undefined { return this.all().find(shape => shape.id === id); }

  add(shape: Shape, parent: Group = this.rootGroup): void {
    if (this.find(shape.id)) throw new Error(`id already exists: ${shape.id}`);
    parent.add(shape);
  }

  clone(): SvgDocument {
    const document = new SvgDocument(this.widthValue, this.heightValue, this.filePath);
    document.rootGroup = this.rootGroup.clone();
    return document;
  }

  restore(document: SvgDocument): void {
    this.widthValue = document.widthValue;
    this.heightValue = document.heightValue;
    this.filePath = document.filePath;
    this.rootGroup = document.rootGroup.clone();
  }

  serialize(): string {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${this.widthValue}" height="${this.heightValue}" viewBox="0 0 ${this.widthValue} ${this.heightValue}">\n${this.rootGroup.children.map(shape => serializeShape(shape, 1)).join('\n')}\n</svg>\n`;
  }

  static parse(source: string, path?: string, onWarning: (message: string) => void = () => {}): SvgDocument {
    const dom = new DOMParser({
      errorHandler: {
        warning: () => {},
        error: message => { throw new Error(message); },
        fatalError: message => { throw new Error(message); },
      },
    }).parseFromString(source, 'image/svg+xml');
    const svg = dom.documentElement;
    if (!svg || svg.localName !== 'svg') throw new Error('invalid SVG document');

    const explicitIds = new Set<string>();
    const collectIds = (element: Element): void => {
      const id = element.getAttribute('id');
      if (id) {
        if (explicitIds.has(id)) throw new Error(`duplicate id: ${id}`);
        explicitIds.add(id);
      }
      for (let index = 0; index < element.childNodes.length; index++) {
        const child = element.childNodes.item(index);
        if (child?.nodeType === 1) collectIds(child as Element);
      }
    };
    collectIds(svg);
    const rootId = svg.getAttribute('id');
    if (rootId) explicitIds.delete(rootId);

    const width = dimension(svg.getAttribute('width'), 800);
    const height = dimension(svg.getAttribute('height'), 600);
    const document = new SvgDocument(width, height, path);
    const usedIds = new Set(explicitIds);

    const readShape = (element: Element): Shape | undefined => {
      const type = element.localName;
      let id = element.getAttribute('id')?.trim() ?? '';
      if (!id) {
        let index = 1;
        while (usedIds.has(`${type}${index}`)) index++;
        id = `${type}${index}`;
        usedIds.add(id);
        onWarning(`warning: assigned id ${id} to unnamed <${type}>`);
      }

      const attrs: Attrs = {};
      for (let index = 0; index < element.attributes.length; index++) {
        const attribute = element.attributes.item(index);
        if (attribute && attribute.name !== 'id' && attribute.name !== 'xmlns') {
          attrs[attribute.name] = attribute.value;
        }
      }
      const shape = ShapeFactory.fromSvg(type, id, attrs, element.textContent ?? '');
      if (shape instanceof Group) {
        for (let index = 0; index < element.childNodes.length; index++) {
          const child = element.childNodes.item(index);
          if (child?.nodeType === 1) {
            const childShape = readShape(child as Element);
            if (childShape) shape.add(childShape);
          }
        }
      }
      return shape;
    };

    for (let index = 0; index < svg.childNodes.length; index++) {
      const child = svg.childNodes.item(index);
      if (child?.nodeType === 1) {
        const shape = readShape(child as Element);
        if (shape) document.rootGroup.add(shape);
      }
    }
    return document;
  }

  private validateDimensions(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new Error('canvas dimensions must be positive finite numbers');
    }
  }
}

function dimension(value: string | null, fallback: number): number {
  if (value === null || value.trim() === '') return fallback;
  const parsed = Number(value);
  const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  if (!decimalPattern.test(value.trim()) || !Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`invalid canvas dimension: ${value}`);
  }
  return parsed;
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function serializeShape(shape: Shape, depth: number): string {
  const padding = '  '.repeat(depth);
  const attributes = [`id="${escapeXml(shape.id)}"`, ...Object.entries(shape.attrs)
    .map(([name, value]) => `${name}="${escapeXml(value)}"`)].join(' ');
  if (shape instanceof Group) {
    const children = shape.children.map(child => serializeShape(child, depth + 1)).join('\n');
    return `${padding}<g ${attributes}>${children ? `\n${children}\n${padding}` : ''}</g>`;
  }
  if (shape instanceof Text) return `${padding}<text ${attributes}>${escapeXml(shape.content)}</text>`;
  return `${padding}<${shape.tag} ${attributes}/>`;
}
