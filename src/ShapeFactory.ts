import { Circle } from './Circle.js';
import { Ellipse } from './Ellipse.js';
import { Group } from './Group.js';
import { Line } from './Line.js';
import { Rect } from './Rect.js';
import { Shape, type Attrs } from './Shape.js';
import { Text } from './Text.js';

type ShapeDefinition = {
  create(id: string, args: string[]): Shape;
  read(id: string, attrs: Attrs, content: string): Shape;
};

const required = (type: string, args: string[], count: number): void => {
  if (args.length !== count) {
    throw new Error(`usage: create ${type} <id> <parameters>`);
  }
};

const number = (value: string): string => {
  const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  if (!decimalPattern.test(value.trim()) || !Number.isFinite(Number(value))) {
    throw new Error(`invalid number: ${value}`);
  }
  return value;
};

export class ShapeFactory {
  private static readonly definitions = new Map<string, ShapeDefinition>([
    ['rect', {
      create: (id, args) => {
        if (args.length !== 4 && args.length !== 5) required('rect', args, 4);
        return new Rect(id, {
          x: number(args[0]), y: number(args[1]),
          width: number(args[2]), height: number(args[3]),
          ...(args[4] ? { fill: args[4] } : {}),
        });
      },
      read: (id, attrs) => new Rect(id, attrs),
    }],
    ['circle', {
      create: (id, args) => {
        if (args.length !== 3 && args.length !== 4) required('circle', args, 3);
        return new Circle(id, {
          cx: number(args[0]), cy: number(args[1]), r: number(args[2]),
          ...(args[3] ? { fill: args[3] } : {}),
        });
      },
      read: (id, attrs) => new Circle(id, attrs),
    }],
    ['ellipse', {
      create: (id, args) => {
        if (args.length !== 4 && args.length !== 5) required('ellipse', args, 4);
        return new Ellipse(id, {
          cx: number(args[0]), cy: number(args[1]),
          rx: number(args[2]), ry: number(args[3]),
          ...(args[4] ? { fill: args[4] } : {}),
        });
      },
      read: (id, attrs) => new Ellipse(id, attrs),
    }],
    ['line', {
      create: (id, args) => {
        if (args.length !== 4 && args.length !== 5) required('line', args, 4);
        return new Line(id, {
          x1: number(args[0]), y1: number(args[1]),
          x2: number(args[2]), y2: number(args[3]),
          ...(args[4] ? { stroke: args[4] } : {}),
        });
      },
      read: (id, attrs) => new Line(id, attrs),
    }],
    ['text', {
      create: (id, args) => {
        if (args.length < 3) required('text', args, 3);
        return new Text(id, { x: number(args[0]), y: number(args[1]) }, args.slice(2).join(' '));
      },
      read: (id, attrs, content) => new Text(id, attrs, content),
    }],
    ['g', {
      create: (id, args) => {
        required('g', args, 0);
        return new Group(id);
      },
      read: (id, attrs) => new Group(id, attrs),
    }],
  ]);

  static create(type: string, id: string, args: string[]): Shape {
    const definition = this.definitions.get(type);
    if (!definition) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return definition.create(id, args);
  }

  static fromSvg(type: string, id: string, attrs: Attrs, content: string): Shape | undefined {
    return this.definitions.get(type)?.read(id, attrs, content);
  }
}
