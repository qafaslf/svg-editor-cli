import { Shape, type Attrs } from './Shape.js';
export class Ellipse extends Shape {
  readonly tag='ellipse'; constructor(id:string,attrs:Attrs={}){super(id,attrs);}
  geometry():string[]{return ['cx','cy','rx','ry'];}
  move(dx:number,dy:number):void{this.attrs.cx=String(Number(this.attrs.cx??0)+dx);this.attrs.cy=String(Number(this.attrs.cy??0)+dy);}
  scale(f:number):void{for(const k of this.geometry())this.attrs[k]=String(Number(this.attrs[k]??0)*f);}
  clone():Ellipse{return new Ellipse(this.id,{...this.attrs});}
  summary():string{return `cx=${this.attrs.cx} cy=${this.attrs.cy} rx=${this.attrs.rx} ry=${this.attrs.ry}${this.attrs.fill?` fill=${this.attrs.fill}`:''}`;}
}
