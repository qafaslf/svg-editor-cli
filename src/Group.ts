import { Shape, type Attrs } from './Shape.js';
export class Group extends Shape {
  readonly tag='g'; children: Shape[]=[];
  constructor(id:string,attrs:Attrs={},public kind?:string){super(id,attrs);}
  geometry():string[]{return [];}
  move(dx:number,dy:number):void{for(const s of this.children)s.move(dx,dy);}
  scale(f:number):void{for(const s of this.children)s.scale(f);}
  set(attr:string,value:string):void{if(attr==='fill'||attr==='stroke'||attr==='stroke-width'){for(const c of this.children)c.set(attr,value);return;}super.set(attr,value);}
  add(shape:Shape,index=this.children.length):void{this.children.splice(index,0,shape);shape.parent=this;}
  remove(shape:Shape):number{const i=this.children.indexOf(shape);if(i>=0){this.children.splice(i,1);shape.parent=null;}return i;}
  clone():Group{const g=new Group(this.id,{...this.attrs},this.kind);for(const c of this.children)g.add(c.clone());return g;}
  summary():string{return this.kind?`(${this.kind})`:'';}
}
