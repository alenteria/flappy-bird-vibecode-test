const test = require('node:test');
const assert = require('node:assert');
const L = require('../game-logic.js');
const C = L.CONFIG;

test('createState starts alive with score 0 and no pipes', () => {
  const s = L.createState();
  assert.strictEqual(s.dead, false);
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.pipes.length, 0);
});

test('flap sets upward velocity, but not when dead', () => {
  const s = L.createState();
  L.flap(s);
  assert.strictEqual(s.bird.vy, C.flapVelocity);
  const d = L.createState();
  d.dead = true;
  L.flap(d);
  assert.strictEqual(d.bird.vy, 0);
});

test('gravity pulls bird down until it dies on the ground', () => {
  const s = L.createState();
  const y0 = s.bird.y;
  L.step(s, 1 / 60, () => 0.5);
  assert.ok(s.bird.y > y0);
  for (let i = 0; i < 300 && !s.dead; i++) L.step(s, 1 / 60, () => 0.5);
  assert.strictEqual(s.dead, true);
  assert.strictEqual(s.bird.y, L.groundY() - C.birdRadius);
});

test('bird is clamped at the ceiling without dying', () => {
  const s = L.createState();
  s.bird.y = 5;
  s.bird.vy = -500;
  L.step(s, 1 / 60, () => 0.5);
  assert.strictEqual(s.bird.y, C.birdRadius);
  assert.strictEqual(s.dead, false);
});

test('spawnPipe keeps the gap inside the playfield for rng 0 and 1', () => {
  [0, 1].forEach((v) => {
    const s = L.createState();
    L.spawnPipe(s, () => v);
    const p = s.pipes[0];
    assert.ok(p.gapTop >= C.minPipeMargin);
    assert.ok(p.gapTop + C.pipeGap <= L.groundY() - C.minPipeMargin + 1e-9);
  });
});

test('pipes spawn over time', () => {
  const s = L.createState();
  s.bird.y = 100;
  for (let i = 0; i < 60 && s.pipes.length === 0; i++) {
    s.bird.vy = C.flapVelocity / 2;
    L.step(s, 1 / 60, () => 0.5);
  }
  assert.ok(s.pipes.length >= 1);
});

test('hitsPipe detects collisions above and below the gap, not inside it', () => {
  const pipe = { x: C.birdX - 10, gapTop: 200, passed: false };
  assert.strictEqual(L.hitsPipe({ y: 100 }, pipe), true);
  assert.strictEqual(L.hitsPipe({ y: 400 }, pipe), true);
  assert.strictEqual(L.hitsPipe({ y: 275 }, pipe), false);
  const far = { x: C.birdX + 200, gapTop: 200, passed: false };
  assert.strictEqual(L.hitsPipe({ y: 100 }, far), false);
});

test('step kills the bird when it hits a pipe', () => {
  const s = L.createState();
  s.bird.y = 100;
  s.pipes.push({ x: C.birdX - 10, gapTop: 300, passed: false });
  L.step(s, 1 / 60, () => 0.5);
  assert.strictEqual(s.dead, true);
});

test('passing a pipe increments score exactly once', () => {
  const s = L.createState();
  s.spawnTimer = 0;
  s.bird.y = 275;
  s.pipes.push({ x: C.birdX - C.pipeWidth - C.birdRadius + 1, gapTop: 200, passed: false });
  L.step(s, 0.016, () => 0.5);
  assert.strictEqual(s.score, 1);
  assert.strictEqual(s.dead, false);
  s.bird.vy = 0;
  L.step(s, 0.016, () => 0.5);
  assert.strictEqual(s.score, 1);
});
