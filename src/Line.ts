import { Shape, type Attrs } from './Shape.js';
export class Line extends Shape {
  readonly tag='line'; constructor(id:string,attrs:Attrs={}){super(id,attrs);}
  geometry():string[]{return ['x1','y1','x2','y2'];}
  move(dx:number,dy:number):void{for(const k of ['x1','x2'])this.attrs[k]=String(Number(this.attrs[k]??0)+dx);for(const k of ['y1','y2'])this.attrs[k]=String(Number(this.attrs[k]??0)+dy);}
  scale(f:number):void{for(const k of this.geometry())this.attrs[k]=String(Number(this.attrs[k]??0)*f);}
  clone():Line{return new Line(this.id,{...this.attrs});}
  summary():string{return `(${this.attrs.x1},${this.attrs.y1}) -> (${this.attrs.x2},${this.attrs.y2})${this.attrs.stroke?` stroke=${this.attrs.stroke}`:''}`;}
}
