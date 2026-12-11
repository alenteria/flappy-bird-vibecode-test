import { validateScore } from './validate.js';

const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...HEADERS, ...extra } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    if (url.pathname === '/api/health') {
      if (method !== 'GET') return json({ error: 'method not allowed' }, 405, { allow: 'GET' });
      try {
        await env.DB.prepare('SELECT 1').first();
        return json({ status: 'ok' });
      } catch (e) {
        return json({ status: 'error', error: 'database unavailable' }, 500);
      }
    }

    if (url.pathname === '/api/scores') {
      if (method === 'GET') {
        try {
          const { results } = await env.DB
            .prepare('SELECT name, score, created_at FROM scores ORDER BY score DESC, id ASC LIMIT 10')
            .all();
          return json({ scores: results || [] });
        } catch (e) {
          return json({ error: 'database unavailable' }, 500);
        }
      }
      if (method === 'POST') {
        let body;
        try {
          body = await request.json();
        } catch (e) {
          return json({ error: 'invalid JSON' }, 400);
        }
        const v = validateScore(body);
        if (!v.ok) return json({ error: v.error }, 400);
        try {
          await env.DB
            .prepare('INSERT INTO scores (name, score) VALUES (?1, ?2)')
            .bind(v.name, v.score)
            .run();
          return json({ ok: true }, 201);
        } catch (e) {
          return json({ error: 'database unavailable' }, 500);
        }
      }
      return json({ error: 'method not allowed' }, 405, { allow: 'GET, POST' });
    }

    return env.ASSETS.fetch(request);
  },
};