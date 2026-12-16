import type { SvgDocument } from './SvgDocument.js';

export interface Command {
  execute(document: SvgDocument): string;
  undo(document: SvgDocument): string;
  redo(document: SvgDocument): string;
}
