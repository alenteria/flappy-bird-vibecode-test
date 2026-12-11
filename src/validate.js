export function validateScore(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'body must be a JSON object' };
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 1 || name.length > 12) {
    return { ok: false, error: 'name must be 1-12 characters' };
  }
  const score = body.score;
  if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 9999) {
    return { ok: false, error: 'score must be an integer 0-9999' };
  }
  return { ok: true, name, score };
}