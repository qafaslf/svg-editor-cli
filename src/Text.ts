import { Shape, type Attrs } from './Shape.js';
export class Text extends Shape {
  readonly tag='text'; constructor(id:string,attrs:Attrs={},public content=''){super(id,attrs);}
  geometry():string[]{return ['x','y'];}
  move(dx:number,dy:number):void{this.attrs.x=String(Number(this.attrs.x??0)+dx);this.attrs.y=String(Number(this.attrs.y??0)+dy);}
  scale(f:number):void{for(const k of this.geometry())this.attrs[k]=String(Number(this.attrs[k]??0)*f);}
  set(attr:string,value:string):void{if(attr==='text'){this.content=value;return;}super.set(attr,value);}
  clone():Text{return new Text(this.id,{...this.attrs},this.content);}
  summary():string{return `(${this.attrs.x},${this.attrs.y}) "${this.content}"`;}
}
