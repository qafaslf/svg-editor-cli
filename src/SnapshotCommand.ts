import type { Command } from './Command.js';
import type { SvgDocument } from './SvgDocument.js';

/** One edit, including compound changes, is one reversible transaction. */
export class SnapshotCommand implements Command {
  private before?: SvgDocument;
  private after?: SvgDocument;

  constructor(
    private readonly action: (document: SvgDocument) => string,
    private readonly label: string,
  ) {}

  execute(document: SvgDocument): string {
    this.before = document.clone();
    try {
      const result = this.action(document);
      this.after = document.clone();
      return result;
    } catch (error) {
      document.restore(this.before);
      this.before = undefined;
      throw error;
    }
  }

  undo(document: SvgDocument): string {
    if (!this.before) throw new Error('command was not executed');
    document.restore(this.before);
    return `${this.label} undone`;
  }

  redo(document: SvgDocument): string {
    if (!this.after) throw new Error('command was not executed');
    document.restore(this.after);
    return `${this.label} redone`;
  }
}
