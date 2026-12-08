import type { SvgDocument } from './SvgDocument.js';
export interface Command { execute(document:SvgDocument):string; undo(document:SvgDocument):string; redo(document:SvgDocument):string; }
/** Snapshot-backed command: each edit is one reversible command transaction. */
export class SnapshotCommand implements Command {
  private before?:SvgDocument; private after?:SvgDocument;
  constructor(private action:(document:SvgDocument)=>string,private label:string){}
  execute(d:SvgDocument):string{this.before=d.clone();try{const result=this.action(d);this.after=d.clone();return result;}catch(e){d.restore(this.before);this.before=undefined;throw e;}}
  undo(d:SvgDocument):string{if(!this.before)throw new Error('command was not executed');d.restore(this.before);return `${this.label} undone`;}
  redo(d:SvgDocument):string{if(!this.after)throw new Error('command was not executed');d.restore(this.after);return `${this.label} redone`;}
}
export class CommandHistory {
  private undoStack:Command[]=[];private redoStack:Command[]=[];private blocked=false;
  commit(command:Command,d:SvgDocument):string{const result=command.execute(d);this.blocked=false;this.undoStack.push(command);this.redoStack=[];return result;}
  barrier():void{this.undoStack=[];this.redoStack=[];this.blocked=true;}
  allow():void{this.blocked=false;}
  undo(d:SvgDocument):string{if(this.blocked)throw new Error('undo not allowed after io command');const c=this.undoStack.pop();if(!c)throw new Error('nothing to undo');this.redoStack.push(c);return c.undo(d);}
  redo(d:SvgDocument):string{if(this.blocked)throw new Error('undo not allowed after io command');const c=this.redoStack.pop();if(!c)throw new Error('nothing to redo');this.undoStack.push(c);return c.redo(d);}
}
