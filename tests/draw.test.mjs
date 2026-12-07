// Copyright (c) 2026 Benjamin Benno Falkner
// SPDX-License-Identifier: MIT

// Node has no DOM or canvas: just enough fakes for DrawLayer without toolbar.
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: [new URL('../src/index.ts', import.meta.url).pathname],
  bundle: true, write: false, platform: 'node', format: 'esm',
});
const { DrawLayer } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

function fakeCanvas(png = 'png') {
  const ctx = { drawn: 0, cleared: 0, clearRect() { this.cleared++; }, drawImage() { this.drawn++; } };
  return { ctx, classList: { add() {} }, getContext: () => ctx, addEventListener() {}, toDataURL: () => png };
}
function fakeContainer() {
  const classes = new Set();
  return { classes, clientWidth: 0, clientHeight: 0, classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } };
}
function withStorage(saved, fn) {
  const original = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  try { return fn(); } finally { globalThis.localStorage = original; }
}
const layer = (options = {}) => new DrawLayer(fakeContainer(), { toolbar: false, canvas: fakeCanvas(options.png), ...options });

test('drawings are saved per page and survive a reload', () => {
  const saved = new Map();
  withStorage(saved, () => {
    const a = layer({ storageKey: 'k', png: 'one' });
    a.save('p1');
    assert.deepEqual(JSON.parse(saved.get('k')), { pages: { p1: 'one' } });
    const b = layer({ storageKey: 'k' });
    assert.equal(b.get('p1'), 'one');
    b.forget('p1');
    assert.equal(layer({ storageKey: 'k' }).get('p1'), undefined);
    assert.equal(layer({ storageKey: 'other' }).get('p1'), undefined);
  });
});

test('without storageKey nothing is written; broken storage is ignored', () => {
  const saved = new Map([['k', '{not json']]);
  withStorage(saved, () => {
    const a = layer();
    a.save('p1');
    assert.equal(a.get('p1'), 'png');
    assert.equal(saved.size, 1);
    assert.equal(layer({ storageKey: 'k' }).get('p1'), undefined);
  });
});

test('setActive marks the container; the size defaults to 1280×720', () => {
  const container = fakeContainer();
  const canvas = fakeCanvas();
  const l = new DrawLayer(container, { toolbar: false, canvas });
  assert.deepEqual([canvas.width, canvas.height], [1280, 720]);
  l.setActive(true);
  assert.ok(l.isActive() && container.classes.has('edodraw-active'));
  l.destroy();
  assert.ok(!container.classes.has('edodraw-active'));
});

test('a pending image cannot paint over a page shown after it', () => {
  const originalImage = globalThis.Image;
  const images = [];
  globalThis.Image = class { constructor() { images.push(this); } };
  try {
    const canvas = fakeCanvas();
    const l = new DrawLayer(fakeContainer(), { toolbar: false, canvas });
    l.save('a');
    l.show('a');
    l.show('blank');
    images[0].onload();
    assert.equal(canvas.ctx.drawn, 0);
    l.show('a');
    images[1].onload();
    assert.equal(canvas.ctx.drawn, 1);
  } finally { globalThis.Image = originalImage; }
});

test('the eraser and a colour exclude each other', () => {
  const l = layer();
  l.setErasing(true);
  assert.ok(l.isErasing());
  l.setColor('#000000');
  assert.ok(!l.isErasing());
});

test('the pen width is limited to 1–30 and any colour can be set', () => {
  const l = layer({ penWidth: 12 });
  assert.equal(l.getWidth(), 12);
  l.setWidth(99);
  assert.equal(l.getWidth(), 30);
  l.setWidth(0.2);
  assert.equal(l.getWidth(), 1);
  assert.equal(layer().getWidth(), 5);
  l.setColor('#123456');
  assert.equal(l.getColor(), '#123456');
});
