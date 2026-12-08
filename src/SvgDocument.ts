import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { Group } from './Group.js';
import { Rect } from './Rect.js';
import { Circle } from './Circle.js';
import { Ellipse } from './Ellipse.js';
import { Line } from './Line.js';
import { Text } from './Text.js';
import { Shape, type Attrs } from './Shape.js';

export class SvgDocument {
  root = new Group('__root__');
  constructor(public width=800, public height=600, public path?:string) {}
  all():Shape[]{const out:Shape[]=[];const visit=(g:Group)=>{for(const s of g.children){out.push(s);if(s instanceof Group)visit(s);}};visit(this.root);return out;}
  find(id:string):Shape|undefined{return this.all().find(s=>s.id===id);}
  add(shape:Shape,parent:Group=this.root):void{if(this.find(shape.id))throw new Error(`id already exists: ${shape.id}`);parent.add(shape);}
  clone():SvgDocument{const d=new SvgDocument(this.width,this.height,this.path);d.root=this.root.clone();return d;}
  restore(d:SvgDocument):void{this.width=d.width;this.height=d.height;this.path=d.path;this.root=d.root.clone();}
  serialize():string{return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}">\n${this.root.children.map(s=>serializeShape(s,1)).join('\n')}\n</svg>\n`;}
  static parse(source:string,path?:string,onWarning:(s:string)=>void=()=>{}):SvgDocument{
    const dom=new DOMParser({errorHandler:{warning:()=>{},error:m=>{throw new Error(m);},fatalError:m=>{throw new Error(m);}}}).parseFromString(source,'image/svg+xml');
    const svg=dom.documentElement;if(!svg||svg.localName!=='svg')throw new Error('invalid SVG document');
    const d=new SvgDocument(Number(svg.getAttribute('width'))||800,Number(svg.getAttribute('height'))||600,path);const ids=new Set<string>();
    const read=(el:Element):Shape|undefined=>{const tag=el.localName;let id=el.getAttribute('id');if(!id){let i=1;while(ids.has(`${tag}${i}`))i++;id=`${tag}${i}`;onWarning(`warning: assigned id ${id} to unnamed <${tag}>`);}if(ids.has(id))throw new Error(`duplicate id: ${id}`);ids.add(id);
      const a:Attrs={};for(let i=0;i<el.attributes.length;i++){const at=el.attributes.item(i)!;if(at.name!=='id'&&at.name!=='xmlns')a[at.name]=at.value;}
      let s:Shape;switch(tag){case 'rect':s=new Rect(id,a);break;case 'circle':s=new Circle(id,a);break;case 'ellipse':s=new Ellipse(id,a);break;case 'line':s=new Line(id,a);break;case 'text':s=new Text(id,a,el.textContent??'');break;case 'g':s=new Group(id,a);break;default:return;}
      if(s instanceof Group)for(let i=0;i<el.childNodes.length;i++){const n=el.childNodes.item(i);if(n.nodeType===1){const c=read(n as Element);if(c)s.add(c);}}return s;};
    for(let i=0;i<svg.childNodes.length;i++){const n=svg.childNodes.item(i);if(n.nodeType===1){const s=read(n as Element);if(s)d.root.add(s);}}return d;
  }
}
function esc(v:string):string{return v.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');}
function serializeShape(s:Shape,depth:number):string{const pad='  '.repeat(depth);const attrs=[`id="${esc(s.id)}"`,...Object.entries(s.attrs).map(([k,v])=>`${k}="${esc(v)}"`)].join(' ');if(s instanceof Group)return `${pad}<g ${attrs}>${s.children.length?'\n'+s.children.map(c=>serializeShape(c,depth+1)).join('\n')+'\n'+pad:''}</g>`;if(s instanceof Text)return `${pad}<text ${attrs}>${s.content.replaceAll('&','&amp;').replaceAll('<','&lt;')}</text>`;return `${pad}<${s.tag} ${attrs}/>`;}
