import test from 'node:test';
import assert from 'node:assert/strict';
import { validateScore } from '../src/validate.js';
import worker from '../src/worker.js';

function fakeEnv(rows = []) {
  const calls = [];
  const env = {
    calls,
    ASSETS: { fetch: async () => new Response('asset-body') },
    DB: {
      prepare(sql) {
        const stmt = {
          bind(...args) { calls.push({ sql, args }); return stmt; },
          run: async () => ({ success: true }),
          all: async () => ({ results: rows }),
          first: async () => ({ ok: 1 }),
        };
        return stmt;
      },
    },
  };
  return env;
}

function post(body, raw) {
  return new Request('https://x.test/api/scores', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw !== undefined ? raw : JSON.stringify(body),
  });
}

test('validateScore accepts good input and trims name', () => {
  assert.deepEqual(validateScore({ name: '  Ann ', score: 12 }), { ok: true, name: 'Ann', score: 12 });
  assert.equal(validateScore({ name: 'A', score: 0 }).ok, true);
  assert.equal(validateScore({ name: 'abcdefghijkl', score: 9999 }).ok, true);
});

test('validateScore rejects bad names', () => {
  assert.equal(validateScore({ name: '', score: 1 }).ok, false);
  assert.equal(validateScore({ name: '   ', score: 1 }).ok, false);
  assert.equal(validateScore({ name: 'abcdefghijklm', score: 1 }).ok, false);
  assert.equal(validateScore({ name: 5, score: 1 }).ok, false);
  assert.equal(validateScore({ score: 1 }).ok, false);
});

test('validateScore rejects bad scores', () => {
  assert.equal(validateScore({ name: 'A', score: -1 }).ok, false);
  assert.equal(validateScore({ name: 'A', score: 10000 }).ok, false);
  assert.equal(validateScore({ name: 'A', score: 1.5 }).ok, false);
  assert.equal(validateScore({ name: 'A', score: '5' }).ok, false);
  assert.equal(validateScore({ name: 'A' }).ok, false);
  assert.equal(validateScore(null).ok, false);
  assert.equal(validateScore([]).ok, false);
});

test('POST /api/scores with valid body inserts with bound params', async () => {
  const env = fakeEnv();
  const res = await worker.fetch(post({ name: 'Ann', score: 12 }), env);
  assert.equal(res.status, 201);
  assert.equal(env.calls.length, 1);
  assert.deepEqual(env.calls[0].args, ['Ann', 12]);
  assert.match(env.calls[0].sql, /INSERT INTO scores/);
});

test('POST /api/scores rejects invalid input without touching the DB', async () => {
  const env = fakeEnv();
  const res = await worker.fetch(post({ name: '', score: 12 }), env);
  assert.equal(res.status, 400);
  const res2 = await worker.fetch(post(null, 'not json'), env);
  assert.equal(res2.status, 400);
  const res3 = await worker.fetch(post({ name: 'A', score: 10000 }), env);
  assert.equal(res3.status, 400);
  assert.equal(env.calls.length, 0);
});

test('GET /api/scores returns JSON scores', async () => {
  const env = fakeEnv([{ name: 'ACE', score: 42, created_at: 'x' }]);
  const res = await worker.fetch(new Request('https://x.test/api/scores'), env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const data = await res.json();
  assert.equal(data.scores[0].name, 'ACE');
});

test('GET /api/health reports ok', async () => {
  const res = await worker.fetch(new Request('https://x.test/api/health'), fakeEnv());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
});

test('unsupported method on /api/scores gives 405', async () => {
  const res = await worker.fetch(new Request('https://x.test/api/scores', { method: 'PUT' }), fakeEnv());
  assert.equal(res.status, 405);
});

test('other paths fall through to static assets', async () => {
  const res = await worker.fetch(new Request('https://x.test/index.html'), fakeEnv());
  assert.equal(await res.text(), 'asset-body');
});