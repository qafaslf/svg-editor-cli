import { Shape, type Attrs } from './Shape.js';
import { Rect } from './Rect.js'; import { Circle } from './Circle.js'; import { Ellipse } from './Ellipse.js'; import { Line } from './Line.js'; import { Text } from './Text.js'; import { Group } from './Group.js';
export class ShapeFactory {
  static create(type:string,id:string,args:string[]):Shape{
    const need=(n:number)=>{if(args.length<n)throw new Error(`not enough parameters for ${type}`);};
    const num=(v:string)=>{if(!Number.isFinite(Number(v)))throw new Error(`invalid number: ${v}`);return v;};
    switch(type){
      case 'rect':need(4);return new Rect(id,{x:num(args[0]),y:num(args[1]),width:num(args[2]),height:num(args[3]),...(args[4]?{fill:args[4]}:{})});
      case 'circle':need(3);return new Circle(id,{cx:num(args[0]),cy:num(args[1]),r:num(args[2]),...(args[3]?{fill:args[3]}:{})});
      case 'ellipse':need(4);return new Ellipse(id,{cx:num(args[0]),cy:num(args[1]),rx:num(args[2]),ry:num(args[3]),...(args[4]?{fill:args[4]}:{})});
      case 'line':need(4);return new Line(id,{x1:num(args[0]),y1:num(args[1]),x2:num(args[2]),y2:num(args[3]),...(args[4]?{stroke:args[4]}:{})});
      case 'text':need(3);return new Text(id,{x:num(args[0]),y:num(args[1])},args.slice(2).join(' '));
      case 'g':return new Group(id);
      default:throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    }
  }
}
