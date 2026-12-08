import { Shape, type Attrs } from './Shape.js';
export class Circle extends Shape {
  readonly tag='circle'; constructor(id:string,attrs:Attrs={}){super(id,attrs);}
  geometry():string[]{return ['cx','cy','r'];}
  move(dx:number,dy:number):void{this.attrs.cx=String(Number(this.attrs.cx??0)+dx);this.attrs.cy=String(Number(this.attrs.cy??0)+dy);}
  scale(f:number):void{for(const k of this.geometry())this.attrs[k]=String(Number(this.attrs[k]??0)*f);}
  clone():Circle{return new Circle(this.id,{...this.attrs});}
  summary():string{return `cx=${this.attrs.cx} cy=${this.attrs.cy} r=${this.attrs.r}${this.attrs.fill?` fill=${this.attrs.fill}`:''}`;}
}
