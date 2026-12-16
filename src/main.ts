import { createInterface } from 'node:readline';
import { readFileSync, writeFileSync } from 'node:fs';
import { CommandHistory } from './CommandHistory.js';
import { Group } from './Group.js';
import { ShapeFactory } from './ShapeFactory.js';
import { Shape } from './Shape.js';
import { SnapshotCommand } from './SnapshotCommand.js';
import { SvgDocument } from './SvgDocument.js';
import { Text } from './Text.js';

class CliApplication {
  private document: SvgDocument | undefined;
  private readonly history = new CommandHistory();

  run(inputLine: string): string {
    const trimmed = inputLine.trim();
    if (!trimmed || trimmed.startsWith('#')) return '';

    const [command, ...args] = tokenize(trimmed);
    switch (command) {
      case 'help': return helpText;
      case 'init': return this.initialize(args);
      case 'read': return this.read(args);
      case 'save': return this.save(args);
      case 'canvas': return this.canvas(args);
      case 'tree': return this.tree(args);
      case 'show': return this.show(args);
      case 'undo': return this.undo(args);
      case 'redo': return this.redo(args);
      case 'create': return this.create(args);
      case 'delete': return this.delete(args);
      case 'move': return this.move(args);
      case 'scale': return this.scale(args);
      case 'set': return this.set(args);
      case 'group': return this.group(args);
      case 'ungroup': return this.ungroup(args);
      case 'addto': return this.addTo(args);
      case 'front':
      case 'back': return this.changeOrder(command, args);
      default: throw new Error(`unknown command: ${command}`);
    }
  }

  private initialize(args: string[]): string {
    if (args.length > 2) throw new Error('usage: init [w] [h]');
    const width = args[0] ? number(args[0]) : 800;
    const height = args[1] ? number(args[1]) : 600;
    this.document = new SvgDocument(width, height);
    this.history.barrier();
    return `canvas ${width}x${height} created`;
  }

  private read(args: string[]): string {
    if (args.length !== 1) throw new Error('usage: read <file.svg>');
    const filePath = args[0];
    let source: string;
    try {
      source = readFileSync(filePath, 'utf8');
    } catch {
      throw new Error(`cannot read file: ${filePath}`);
    }

    const nextDocument = SvgDocument.parse(source, filePath, message => console.log(message));
    this.document = nextDocument;
    this.history.barrier();
    return `read ${filePath} (${nextDocument.all().length} elements)`;
  }

  private save(args: string[]): string {
    if (args.length > 1) throw new Error('usage: save [file.svg]');
    const document = this.requireDocument();
    const filePath = args[0] ?? document.path;
    if (!filePath) throw new Error('usage: save [file.svg]');

    try {
      writeFileSync(filePath, document.serialize());
      document.setPath(filePath);
    } catch {
      throw new Error(`cannot write file: ${filePath}`);
    }
    this.history.barrier();
    return `saved to ${filePath} (${document.all().length} elements)`;
  }

  private canvas(args: string[]): string {
    const document = this.requireDocument();
    if (args.length === 0) return `canvas ${document.width}x${document.height}`;
    if (args.length !== 2) throw new Error('usage: canvas <w> <h>');

    const width = number(args[0]);
    const height = number(args[1]);
    document.resize(width, height);
    this.history.barrier();
    return `canvas resized to ${document.width}x${document.height}`;
  }

  private tree(args: string[]): string {
    if (args.length > 1) throw new Error('usage: tree [id]');
    const document = this.requireDocument();
    if (args.length === 0) {
      return [`svg (${document.width}x${document.height})`, ...renderTree(document.root.children)].join('\n');
    }

    const shape = this.findShape(args[0]);
    const descendants = shape instanceof Group ? renderTree(shape.children) : [];
    return [`${shape.tag}#${shape.id}${shape.summary() ? ` ${shape.summary()}` : ''}`, ...descendants].join('\n');
  }

  private show(args: string[]): string {
    if (args.length !== 1) throw new Error('usage: show <id>');
    const shape = this.findShape(args[0]);
    const document = this.requireDocument();
    const parent = shape.parent === document.root
      ? 'svg'
      : `${shape.parent?.tag}#${shape.parent?.id}`;
    const attributes = Object.entries(shape.attrs).map(([key, value]) => `${key}=${value}`).join(' ');
    const text = shape instanceof Text ? `\n  text=${JSON.stringify(shape.content)}` : '';
    return `${shape.tag}#${shape.id}  parent=${parent}\n  ${attributes}${text}`;
  }

  private undo(args: string[]): string {
    if (args.length) throw new Error('usage: undo');
    return this.history.undo(this.requireDocument());
  }

  private redo(args: string[]): string {
    if (args.length) throw new Error('usage: redo');
    return this.history.redo(this.requireDocument());
  }

  private create(args: string[]): string {
    if (args.length < 2) throw new Error('usage: create <type> <id> <params...>');
    const [type, id] = args;
    if (args.at(-1) === 'in') {
      throw new Error('usage: create <type> <id> <params...> in <containerId>');
    }
    const inIndex = args.length >= 2 && args.at(-2) === 'in' ? args.length - 2 : -1;
    const parentId = inIndex >= 0 ? args[inIndex + 1] : undefined;
    const parameters = args.slice(2, inIndex >= 0 ? inIndex : undefined);

    return this.edit(`${type}#${id}`, document => {
      let parent = document.root;
      if (parentId) {
        const target = document.find(parentId);
        if (!target) throw new Error(`no such container: ${parentId}`);
        if (!(target instanceof Group)) throw new Error(`not a container: ${parentId}`);
        parent = target;
      }
      const shape = ShapeFactory.create(type, id, parameters);
      document.add(shape, parent);
      return `${type}#${id} created${parentId ? ` in g#${parentId}` : ''}`;
    });
  }

  private delete(args: string[]): string {
    if (args.length !== 1) throw new Error('usage: delete <id>');
    return this.edit(`delete ${args[0]}`, document => {
      const shape = document.find(args[0]);
      if (!shape) throw new Error(`no such shape: ${args[0]}`);
      shape.parent?.remove(shape);
      return `${shape.tag}#${shape.id} deleted`;
    });
  }

  private move(args: string[]): string {
    if (args.length !== 3) throw new Error('usage: move <id> <dx> <dy>');
    return this.edit(`move ${args[0]}`, document => {
      const shape = document.find(args[0]);
      if (!shape) throw new Error(`no such shape: ${args[0]}`);
      const dx = number(args[1]);
      const dy = number(args[2]);
      shape.move(dx, dy);
      return shape instanceof Group
        ? `g#${shape.id} moved by (${args[1]},${args[2]})`
        : `${shape.tag}#${shape.id} moved to (${shape.position()})`;
    });
  }

  private scale(args: string[]): string {
    if (args.length !== 2) throw new Error('usage: scale <id> <factor>');
    return this.edit(`scale ${args[0]}`, document => {
      const shape = document.find(args[0]);
      if (!shape) throw new Error(`no such shape: ${args[0]}`);
      const factor = number(args[1]);
      if (factor <= 0) throw new Error('scale factor must be positive');
      shape.scale(factor);
      return `${shape.tag}#${shape.id} scaled by ${factor}`;
    });
  }

  private set(args: string[]): string {
    if (args.length < 3) throw new Error('usage: set <id> <attr> <value>');
    return this.edit(`set ${args[0]}`, document => {
      const shape = document.find(args[0]);
      if (!shape) throw new Error(`no such shape: ${args[0]}`);
      const value = args.slice(2).join(' ');
      shape.set(args[1], value);
      return `${shape.tag}#${shape.id} updated: ${args[1]}=${value}`;
    });
  }

  private group(args: string[]): string {
    if (args.length < 3) throw new Error('usage: group <newGid> <id1> <id2>...');
    return this.edit(`group ${args[0]}`, document => {
      const [id, ...ids] = args;
      if (new Set(ids).size !== ids.length) throw new Error('duplicate shape id in group');
      if (document.find(id)) throw new Error(`id already exists: ${id}`);

      const selected = ids.map(shapeId => {
        const shape = document.find(shapeId);
        if (!shape) throw new Error(`no such shape: ${shapeId}`);
        return shape;
      });
      for (const shape of selected) {
        if (shape instanceof Group && selected.some(other => other !== shape && isDescendant(other, shape))) {
          throw new Error(`cannot group a container into its own descendant: ${shape.id}`);
        }
      }

      const documentOrder = new Map(document.all().map((shape, index) => [shape, index]));
      selected.sort((left, right) => documentOrder.get(left)! - documentOrder.get(right)!);
      const sameParent = selected.every(shape => shape.parent === selected[0].parent);
      const parent = sameParent && selected[0].parent ? selected[0].parent : document.root;
      const insertionIndex = Math.min(
        ...selected.filter(shape => shape.parent === parent).map(shape => parent.children.indexOf(shape)),
      );
      const newGroup = new Group(id);
      for (const shape of selected) {
        shape.parent?.remove(shape);
        newGroup.add(shape);
      }
      parent.add(newGroup, Math.max(0, insertionIndex));
      return `g#${id} created with ${selected.length} children`;
    });
  }

  private ungroup(args: string[]): string {
    if (args.length !== 1) throw new Error('usage: ungroup <gid>');
    return this.edit(`ungroup ${args[0]}`, document => {
      const shape = document.find(args[0]);
      if (!shape) throw new Error(`no such shape: ${args[0]}`);
      if (!(shape instanceof Group)) throw new Error(`not a container: ${args[0]}`);
      if (shape.kind) throw new Error(`cannot ungroup composite shape: ${args[0]}`);
      if (shape.parent === document.root) throw new Error(`cannot ungroup top-level container: ${args[0]}`);

      const parent = shape.parent!;
      let index = parent.children.indexOf(shape);
      parent.remove(shape);
      for (const child of [...shape.children]) {
        shape.remove(child);
        parent.add(child, index++);
      }
      return `g#${args[0]} ungrouped`;
    });
  }

  private addTo(args: string[]): string {
    if (args.length !== 2) throw new Error('usage: addto <gid> <id>');
    return this.edit(`addto ${args[1]}`, document => {
      const target = document.find(args[0]);
      const shape = document.find(args[1]);
      if (!target) throw new Error(`no such container: ${args[0]}`);
      if (!(target instanceof Group)) throw new Error(`not a container: ${args[0]}`);
      if (!shape) throw new Error(`no such shape: ${args[1]}`);
      if (shape === target || (shape instanceof Group && isDescendant(target, shape))) {
        throw new Error(`cannot move a container into its own descendant: ${args[0]}`);
      }
      shape.parent?.remove(shape);
      target.add(shape);
      return `${shape.tag}#${shape.id} moved into g#${target.id}`;
    });
  }

  private changeOrder(command: string, args: string[]): string {
    if (args.length !== 1) throw new Error(`usage: ${command} <id>`);
    return this.edit(`${command} ${args[0]}`, document => {
      const shape = document.find(args[0]);
      if (!shape) throw new Error(`no such shape: ${args[0]}`);
      const parent = shape.parent!;
      parent.remove(shape);
      parent.add(shape, command === 'front' ? parent.children.length : 0);
      return `${shape.tag}#${shape.id} moved to ${command}`;
    });
  }

  private edit(label: string, action: (document: SvgDocument) => string): string {
    const command = new SnapshotCommand(action, label);
    return this.history.commit(command, this.requireDocument());
  }

  private findShape(id: string): Shape {
    const shape = this.requireDocument().find(id);
    if (!shape) throw new Error(`no such shape: ${id}`);
    return shape;
  }

  private requireDocument(): SvgDocument {
    if (!this.document) throw new Error("no document. use 'init' or 'read' first");
    return this.document;
  }
}

function tokenize(line: string): string[] {
  const tokens: string[] = [];
  const pattern = /"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) {
    tokens.push((match[1] ?? match[2] ?? match[3])
      .replaceAll('\\"', '"')
      .replaceAll('\\\\', '\\'));
  }
  return tokens;
}

function renderTree(shapes: readonly Shape[], prefix = ''): string[] {
  const lines: string[] = [];
  shapes.forEach((shape, index) => {
    const isLast = index === shapes.length - 1;
    const branch = isLast ? '└── ' : '├── ';
    lines.push(`${prefix}${branch}${shape.tag}#${shape.id}${shape.summary() ? ` ${shape.summary()}` : ''}`);
    if (shape instanceof Group) {
      const continuation = isLast ? '    ' : '│   ';
      lines.push(...renderTree(shape.children, `${prefix}${continuation}`));
    }
  });
  return lines;
}

function number(value: string): number {
  const parsed = Number(value);
  const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  if (!decimalPattern.test(value.trim()) || !Number.isFinite(parsed)) {
    throw new Error(`invalid number: ${value}`);
  }
  return parsed;
}

function isDescendant(candidate: Shape, ancestor: Group): boolean {
  for (let parent = candidate.parent; parent; parent = parent.parent) {
    if (parent === ancestor) return true;
  }
  return false;
}

const helpText = `Commands: init [w] [h], read <file.svg>, save [file.svg], canvas [w] [h], create <type> <id> <params...> [in <gid>], delete <id>, move <id> <dx> <dy>, scale <id> <factor>, set <id> <attr> <value>, group <gid> <id...>, ungroup <gid>, addto <gid> <id>, front <id>, back <id>, tree [id], show <id>, undo, redo, help, quit`;
const application = new CliApplication();

console.log("svg-editor 0.1 — type 'help' for commands");
const interface_ = createInterface({ input: process.stdin, output: process.stdout, prompt: 'svg> ' });
interface_.prompt();
interface_.on('line', (line: string) => {
  if (['quit', 'exit'].includes(line.trim())) {
    interface_.close();
    return;
  }
  try {
    const result = application.run(line);
    if (result) console.log(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`error: ${message}`);
  }
  interface_.prompt();
});
interface_.on('close', () => process.exit(0));
