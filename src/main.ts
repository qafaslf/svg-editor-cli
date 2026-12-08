import { createInterface } from 'node:readline';
import { SvgDocument } from './SvgDocument.js';
import { ShapeFactory } from './ShapeFactory.js';
import { Group } from './Group.js';
import { Shape } from './Shape.js';
import { Text } from './Text.js';
import { SnapshotCommand, CommandHistory } from './Command.js';

let doc:SvgDocument|undefined;const history=new CommandHistory();
const quote=(s:string)=>`"${s}"`;
function tokens(line:string):string[]{const out:string[]=[];const re=/"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|(\S+)/g;let m:RegExpExecArray|null;while((m=re.exec(line)))out.push((m[1]??m[2]??m[3]).replaceAll('\\"','"').replaceAll('\\\\','\\'));return out;}
function needDoc():SvgDocument{if(!doc)throw new Error("no document. use 'init' or 'read' first");return doc;}
function get(id:string):Shape{const s=needDoc().find(id);if(!s)throw new Error(`no such shape: ${id}`);return s;}
function parent(s:Shape):Group{if(!s.parent)throw new Error(`no such shape: ${s.id}`);return s.parent;}
function num(s:string):number{const n=Number(s);if(!Number.isFinite(n))throw new Error(`invalid number: ${s}`);return n;}
function attrs(s:Shape):string{return Object.entries(s.attrs).map(([k,v])=>`${k}=${v}`).join(' ');}
function renderTree(items:Shape[],prefix=''):string[]{const lines:string[]=[];items.forEach((s,i)=>{const last=i===items.length-1;const branch=last?'└── ':'├── ';lines.push(`${prefix}${branch}${s.tag}#${s.id}${s.summary()?` ${s.summary()}`:''}`);if(s instanceof Group)lines.push(...renderTree(s.children,prefix+(last?'    ':'│   ')));});return lines;}
function run(line:string):string{
 const a=tokens(line.trim());if(!a.length)return '';const [cmd,...p]=a;
 if(cmd==='help')return `Commands: init [w] [h], read <file.svg>, save [file.svg], canvas [w] [h], create <type> <id> <params...> [in <gid>], delete <id>, move <id> <dx> <dy>, scale <id> <factor>, set <id> <attr> <value>, group <gid> <id...>, ungroup <gid>, addto <gid> <id>, front <id>, back <id>, tree [id], show <id>, undo, redo, help, quit`;
 if(cmd==='init'){const w=p[0]?num(p[0]):800,h=p[1]?num(p[1]):600;doc=new SvgDocument(w,h);history.barrier();return `canvas ${w}x${h} created`;}
 if(cmd==='read'){if(!p[0])throw new Error('usage: read <file.svg>');const path=p[0];let data:string;try{data=awaitRead(path);}catch{throw new Error(`cannot read file: ${path}`);}doc=SvgDocument.parse(data,path,s=>console.log(s));history.barrier();return `read ${path} (${doc.all().length} elements)`;}
 if(cmd==='save'){const d=needDoc(),path=p[0]??d.path;if(!path)throw new Error('usage: save <file.svg>');try{writeFileSync(path,d.serialize());d.path=path;}catch{throw new Error(`cannot write file: ${path}`);}history.barrier();return `saved to ${path} (${d.all().length} elements)`;}
 if(cmd==='canvas'){const d=needDoc();if(!p.length)return `canvas ${d.width}x${d.height}`;if(p.length<2)throw new Error('usage: canvas <w> <h>');d.width=num(p[0]);d.height=num(p[1]);history.barrier();return `canvas resized to ${d.width}x${d.height}`;}
 if(cmd==='tree'){const d=needDoc();if(!p[0])return [`svg (${d.width}x${d.height})`,...renderTree(d.root.children)].join('\n');const s=get(p[0]);return [`${s.tag}#${s.id}${s.summary()?` ${s.summary()}`:''}`,...(s instanceof Group?renderTree(s.children):[])].join('\n');}
 if(cmd==='show'){const s=get(p[0]??'');return `${s.tag}#${s.id}  parent=${s.parent===needDoc().root?'svg':`${s.parent?.tag}#${s.parent?.id}`}\n  ${attrs(s)}${s instanceof Text?`\n  text=${quote(s.content)}`:''}`;}
 if(cmd==='undo')return history.undo(needDoc());if(cmd==='redo')return history.redo(needDoc());
 const d=needDoc();
 const edit=(label:string,fn:(d:SvgDocument)=>string)=>history.commit(new SnapshotCommand(fn,label),d);
 if(cmd==='create'){if(p.length<2)throw new Error('usage: create <type> <id> <params...>');const type=p[0],id=p[1];if(p.at(-1)==='in')throw new Error('usage: create <type> <id> <params...> in <containerId>');const inAt=p.length>=2&&p[p.length-2]==='in'?p.length-2:-1;const dest=inAt>=0?p[inAt+1]:undefined;const params=p.slice(2,inAt>=0?inAt:undefined);return edit(`${type}#${id}`,dd=>{let target=dd.root;if(dest){const x=dd.find(dest);if(!x)throw new Error(`no such container: ${dest}`);if(!(x instanceof Group))throw new Error(`not a container: ${dest}`);target=x;}const s=ShapeFactory.create(type,id,params);dd.add(s,target);return `${type}#${id} created${dest?` in g#${dest}`:''}`;});}
 if(cmd==='delete'){return edit(`delete ${p[0]}`,dd=>{const s=dd.find(p[0]);if(!s)throw new Error(`no such shape: ${p[0]}`);s.parent!.remove(s);return `${s.tag}#${s.id} deleted`;});}
 if(cmd==='move'){if(p.length<3)throw new Error('usage: move <id> <dx> <dy>');return edit(`move ${p[0]}`,dd=>{const s=dd.find(p[0]);if(!s)throw new Error(`no such shape: ${p[0]}`);const dx=num(p[1]),dy=num(p[2]);s.move(dx,dy);return s instanceof Group?`g#${s.id} moved by (${p[1]},${p[2]})`:`${s.tag}#${s.id} moved to (${anchor(s)})`;});}
 if(cmd==='scale'){if(p.length<2)throw new Error('usage: scale <id> <factor>');return edit(`scale ${p[0]}`,dd=>{const s=dd.find(p[0]);if(!s)throw new Error(`no such shape: ${p[0]}`);const f=num(p[1]);if(f<=0)throw new Error('scale factor must be positive');s.scale(f);return `${s.tag}#${s.id} scaled by ${f}`;});}
 if(cmd==='set'){if(p.length<3)throw new Error('usage: set <id> <attr> <value>');return edit(`set ${p[0]}`,dd=>{const s=dd.find(p[0]);if(!s)throw new Error(`no such shape: ${p[0]}`);s.set(p[1],p.slice(2).join(' '));return `${s.tag}#${s.id} updated: ${p[1]}=${p.slice(2).join(' ')}`;});}
 if(cmd==='group'){if(p.length<3)throw new Error('usage: group <newGid> <id1> <id2>...');return edit(`group ${p[0]}`,dd=>{const [id,...ids]=p;if(dd.find(id))throw new Error(`id already exists: ${id}`);const selected=ids.map(x=>{const s=dd.find(x);if(!s)throw new Error(`no such shape: ${x}`);return s;});for(const s of selected)if(s instanceof Group&&selected.some(t=>t!==s&&isDescendant(t,s)))throw new Error(`cannot group a container into its own descendant: ${s.id}`);const order=new Map(dd.all().map((s,i)=>[s,i]));selected.sort((x,y)=>order.get(x)!-order.get(y)!);const common:Group=selected.every(s=>s.parent===selected[0].parent)&&selected[0].parent?selected[0].parent:dd.root;const insertion=Math.min(...selected.filter(s=>s.parent===common).map(s=>common.children.indexOf(s)));const g=new Group(id);for(const s of selected){s.parent!.remove(s);g.add(s);}common.add(g,Math.max(0,insertion));return `g#${id} created with ${selected.length} children`;});}
 if(cmd==='ungroup'){return edit(`ungroup ${p[0]}`,dd=>{const s=dd.find(p[0]);if(!s)throw new Error(`no such shape: ${p[0]}`);if(!(s instanceof Group))throw new Error(`not a container: ${p[0]}`);if(s.kind)throw new Error(`cannot ungroup composite shape: ${p[0]}`);if(s.parent===dd.root)throw new Error(`cannot ungroup top-level container: ${p[0]}`);const par=s.parent!,i=par.children.indexOf(s);par.remove(s);const kids=[...s.children];s.children=[];kids.forEach((c,j)=>par.add(c,i+j));return `g#${p[0]} ungrouped`;});}
 if(cmd==='addto'){if(p.length<2)throw new Error('usage: addto <gid> <id>');return edit(`addto ${p[1]}`,dd=>{const g=dd.find(p[0]),s=dd.find(p[1]);if(!g)throw new Error(`no such container: ${p[0]}`);if(!(g instanceof Group))throw new Error(`not a container: ${p[0]}`);if(!s)throw new Error(`no such shape: ${p[1]}`);if(s===g||(s instanceof Group&&isDescendant(g,s)))throw new Error(`cannot move a container into its own descendant: ${p[0]}`);s.parent!.remove(s);g.add(s);return `${s.tag}#${s.id} moved into g#${g.id}`;});}
 if(cmd==='front'||cmd==='back'){return edit(`${cmd} ${p[0]}`,dd=>{const s=dd.find(p[0]);if(!s)throw new Error(`no such shape: ${p[0]}`);const par=s.parent!;par.remove(s);par.add(s,cmd==='front'?par.children.length:0);return `${s.tag}#${s.id} moved to ${cmd}`;});}
 throw new Error(`unknown command: ${cmd}`);
}
function anchor(s:Shape):string{if(s instanceof Text)return `${s.attrs.x},${s.attrs.y}`;if(s.tag==='rect')return `${s.attrs.x},${s.attrs.y}`;return `${s.attrs.cx??s.attrs.x1},${s.attrs.cy??s.attrs.y1}`;}
function isDescendant(candidate:Shape,ancestor:Group):boolean{for(let p=candidate.parent;p;p=p.parent)if(p===ancestor)return true;return false;}
// Synchronous file helpers keep each REPL input transaction self-contained.
import { readFileSync, writeFileSync } from 'node:fs';
function awaitRead(path:string):string{return readFileSync(path,'utf8');}
console.log("svg-editor 0.1 — type 'help' for commands");
const rl=createInterface({input:process.stdin,output:process.stdout, prompt:'svg> '});rl.prompt();rl.on('line',line=>{if(['quit','exit'].includes(line.trim())){rl.close();return;}try{const result=run(line);if(result)console.log(result);}catch(e){console.log(`error: ${e instanceof Error?e.message:String(e)}`);}rl.prompt();}).on('close',()=>process.exit(0));
