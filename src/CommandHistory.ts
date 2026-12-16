import type { Command } from './Command.js';
import type { SvgDocument } from './SvgDocument.js';

export class CommandHistory {
  private readonly undoStack: Command[] = [];
  private readonly redoStack: Command[] = [];
  private blocked = false;

  commit(command: Command, document: SvgDocument): string {
    const result = command.execute(document);
    this.blocked = false;
    this.undoStack.push(command);
    this.redoStack.length = 0;
    return result;
  }

  barrier(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.blocked = true;
  }

  undo(document: SvgDocument): string {
    if (this.blocked) throw new Error('undo not allowed after io command');
    const command = this.undoStack.at(-1);
    if (!command) throw new Error('nothing to undo');
    const result = command.undo(document);
    this.undoStack.pop();
    this.redoStack.push(command);
    return result;
  }

  redo(document: SvgDocument): string {
    if (this.blocked) throw new Error('undo not allowed after io command');
    const command = this.redoStack.at(-1);
    if (!command) throw new Error('nothing to redo');
    const result = command.redo(document);
    this.redoStack.pop();
    this.undoStack.push(command);
    return result;
  }
}
