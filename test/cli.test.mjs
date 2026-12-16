import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { CommandHistory } from '../dist/CommandHistory.js';
import { SnapshotCommand } from '../dist/SnapshotCommand.js';
import { Group } from '../dist/Group.js';
import { Rect } from '../dist/Rect.js';
import { SvgDocument } from '../dist/SvgDocument.js';

const node = process.execPath;
const cli = path.resolve('dist/main.js');

function runCli(input, cwd = process.cwd()) {
  const result = spawnSync(node, [cli], { input, cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('invalid canvas commands preserve dimensions and undo history', () => {
  const output = runCli([
    'init 800 600',
    'create rect r1 0 0 10 10',
    'undo',
    'canvas 900 invalid',
    'canvas 900',
    'canvas 0 300',
    'canvas',
    'redo',
    'tree',
    '',
  ].join('\n'));

  assert.match(output, /error: invalid number: invalid/);
  assert.match(output, /error: usage: canvas <w> <h>/);
  assert.match(output, /error: canvas dimensions must be positive finite numbers/);
  assert.match(output, /canvas 800x600/);
  assert.match(output, /rect#r1 redone/);
  assert.match(output, /rect#r1 x=0 y=0 w=10 h=10/);
});

test('blank lines and comments do not execute commands', () => {
  const output = runCli('\n# replay note\ninit\n# another note\ntree\n');
  assert.match(output, /canvas 800x600/);
  assert.doesNotMatch(output, /unknown command/);
});

test('duplicate grouping inputs fail without changing the tree or history', () => {
  const output = runCli([
    'init',
    'create rect first 0 0 10 10',
    'group container first first',
    'tree',
    'undo',
    'tree',
    '',
  ].join('\n'));
  assert.match(output, /error: duplicate shape id in group/);
  assert.match(output, /rect#first/);
  assert.doesNotMatch(output, /g#container/);
});

test('groups protect their child collection and reject cycles', () => {
  const parent = new Group('parent');
  const child = new Group('child');
  const rectangle = new Rect('rect', { x: '1', y: '2', width: '3', height: '4' });
  parent.add(child);
  child.add(rectangle);
  assert.throws(() => parent.add(parent), /cycle/);
  assert.throws(() => parent.children.push(rectangle), TypeError);
  assert.throws(() => { rectangle.attrs.x = '20'; }, TypeError);
  parent.move(10, 5);
  assert.equal(rectangle.position(), '11,7');
});

test('failed edits restore document state and retain redo history', () => {
  let document = new SvgDocument();
  document.add(new Rect('r1', { x: '0', y: '0', width: '10', height: '10' }));
  const history = new CommandHistory();
  history.commit(new SnapshotCommand(current => {
    current.find('r1').move(5, 0);
    return 'moved';
  }, 'move r1'), document);
  history.undo(document);
  const beforeFailedEdit = document.serialize();

  assert.throws(() => history.commit(new SnapshotCommand(current => {
    current.find('r1').move(100, 0);
    throw new Error('simulated failure');
  }, 'failing edit'), document), /simulated failure/);
  assert.equal(document.serialize(), beforeFailedEdit);

  history.redo(document);
  assert.equal(document.find('r1').position(), '5,0');
});

test('SVG read reserves explicit IDs before assigning missing ones', () => {
  const warnings = [];
  const document = SvgDocument.parse(
    '<svg xmlns="http://www.w3.org/2000/svg"><rect/><rect id="rect1"/><g><circle/><circle id="circle1"/></g></svg>',
    undefined,
    warning => warnings.push(warning),
  );

  assert.deepEqual(warnings, [
    'warning: assigned id rect2 to unnamed <rect>',
    'warning: assigned id g1 to unnamed <g>',
    'warning: assigned id circle2 to unnamed <circle>',
  ]);
  assert.ok(document.find('rect1'));
  assert.ok(document.find('rect2'));
  assert.ok(document.find('circle1'));
  assert.ok(document.find('circle2'));
});

test('duplicate SVG IDs reject the complete read', () => {
  assert.throws(() => SvgDocument.parse(
    '<svg xmlns="http://www.w3.org/2000/svg"><rect id="same"/><circle id="same"/></svg>',
  ), /duplicate id: same/);
});

test('save and read round-trip escaped text and attributes', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'svg-cli-'));
  try {
    const svgPath = path.join(directory, 'round-trip.svg');
    const output = runCli([
      'init 320 200',
      'create text label 10 20 "A & B <diagram>"',
      'set label fill "red & blue"',
      `save "${svgPath}"`,
      `read "${svgPath}"`,
      'show label',
      '',
    ].join('\n'));
    const savedSvg = readFileSync(svgPath, 'utf8');
    assert.match(output, /read .*round-trip\.svg \(1 elements\)/);
    assert.match(output, /text="A & B <diagram>"/);
    assert.match(savedSvg, /A &amp; B &lt;diagram&gt;/);
    assert.match(savedSvg, /fill="red &amp; blue"/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('failed read leaves the open document available', () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'svg-cli-'));
  try {
    const badSvg = path.join(directory, 'bad.svg');
    writeFileSync(badSvg, '<not-svg/>');
    const output = runCli(`init 400 250\nread "${badSvg}"\ncanvas\n`);
    assert.match(output, /error: invalid SVG document/);
    assert.match(output, /canvas 400x250/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('Phase 1 diagram editing, hierarchy, and undo/redo session', () => {
  const output = runCli([
    'init 800 600',
    'create rect bg 0 0 800 600 #ffffff',
    'create text title 20 40 "My Diagram"',
    'create circle c1 100 100 20 red',
    'create rect box 200 80 60 60 #3366ff',
    'group markers c1 box',
    'move c1 30 0',
    'undo',
    'redo',
    'set title text "My Diagram v2"',
    'undo',
    'group bad c1 markers',
    'delete box',
    'undo',
    'tree',
    '',
  ].join('\n'));

  assert.match(output, /g#markers created with 2 children/);
  assert.match(output, /circle#c1 moved to \(130,100\)/);
  assert.match(output, /set title undone/);
  assert.match(output, /error: cannot group a container into its own descendant: markers/);
  assert.match(output, /delete box undone/);
  assert.match(output, /svg \(800x600\)[\s\S]*g#markers[\s\S]*circle#c1 cx=130 cy=100/);
});

test('ungroup keeps child order and one undo restores the group', () => {
  const output = runCli([
    'init',
    'create g outer',
    'create rect before 0 0 1 1 in outer',
    'create g inner in outer',
    'create rect first 1 1 1 1 in inner',
    'create rect second 2 2 1 1 in inner',
    'create rect after 3 3 1 1 in outer',
    'ungroup inner',
    'tree outer',
    'undo',
    'tree outer',
    '',
  ].join('\n'));

  assert.match(output, /g#inner ungrouped/);
  assert.match(output, /rect#before[\s\S]*rect#first[\s\S]*rect#second[\s\S]*rect#after/);
  assert.match(output, /ungroup inner undone/);
  assert.match(output, /g#inner[\s\S]*rect#first[\s\S]*rect#second/);
});

test('invalid numeric attribute values fail without entering the undo stack', () => {
  const output = runCli([
    'init',
    'create rect r1 0 0 10 10',
    'set r1 width 0x10',
    'show r1',
    'undo',
    'tree',
    '',
  ].join('\n'));

  assert.match(output, /error: invalid number: 0x10/);
  assert.match(output, /width=10/);
  assert.match(output, /rect#r1 undone/);
  assert.doesNotMatch(output, /├── rect#r1/);
});

test('overflowing geometry changes roll back and preserve prior history', () => {
  const output = runCli([
    'init',
    'create rect r1 0 0 10 10',
    'move r1 1e308 0',
    'move r1 1e308 0',
    'show r1',
    'undo',
    'show r1',
    '',
  ].join('\n'));

  assert.match(output, /error: geometry update exceeds finite numeric range/);
  assert.match(output, /x=1e\+308/);
  assert.match(output, /move r1 undone/);
  assert.match(output, /x=0 y=0/);
});
