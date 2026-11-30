import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hashSeed, makeNoise, traceStreams, PALETTES, randomSeedWord } from '../src/field.js';

const base = { seed: 123, width: 800, height: 500, density: 0.3, scale: 0.5, turns: 0.5 };

test('rng is deterministic and within [0, 1)', () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  for (let i = 0; i < 100; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test('hashSeed is stable and separates different words', () => {
  assert.equal(hashSeed('바람결123'), hashSeed('바람결123'));
  assert.notEqual(hashSeed('바람결123'), hashSeed('바람결124'));
});

test('noise is smooth: nearby points have nearby values', () => {
  const n = makeNoise(5);
  let maxJump = 0;
  for (let x = 0; x < 20; x += 0.01) maxJump = Math.max(maxJump, Math.abs(n(x, 3.3) - n(x + 0.01, 3.3)));
  assert.ok(maxJump < 0.05, `jump ${maxJump}`);
  for (let i = 0; i < 200; i++) {
    const v = n(i * 0.37, i * 0.11);
    assert.ok(v >= 0 && v <= 1);
  }
});

test('same seed gives identical artwork; different seed differs', () => {
  const a = traceStreams(base);
  const b = traceStreams(base);
  assert.deepEqual(a, b);
  const c = traceStreams({ ...base, seed: 124 });
  assert.notDeepEqual(a[0].points, c[0].points);
});

test('streams stay near the canvas and use valid colors', () => {
  const streams = traceStreams({ ...base, colorCount: 4 });
  assert.ok(streams.length > 100);
  for (const s of streams) {
    assert.ok(s.color >= 0 && s.color < 4);
    assert.ok(s.alpha > 0 && s.alpha <= 0.5);
    for (let i = 0; i < s.points.length; i += 2) {
      assert.ok(s.points[i] >= -10 && s.points[i] <= base.width + 10);
      assert.ok(s.points[i + 1] >= -10 && s.points[i + 1] <= base.height + 10);
    }
  }
});

test('density slider increases the stream count', () => {
  const low = traceStreams({ ...base, density: 0 }).length;
  const high = traceStreams({ ...base, density: 1 }).length;
  assert.ok(high > low * 3);
});

test('palettes are well formed and seed words look like words', () => {
  for (const p of PALETTES) {
    assert.match(p.bg, /^#[0-9a-f]{6}$/i);
    assert.equal(p.colors.length, 4);
  }
  assert.match(randomSeedWord(), /^[가-힣]+\d{3}$/);
});
