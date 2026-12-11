(function () {
  'use strict';
  var API = '/api/scores';
  var NAME_KEY = 'flappy-name';
  var panel = document.getElementById('leaderboard');
  if (!panel) return;
  var list = document.getElementById('lb-list');
  var form = document.getElementById('lb-form');
  var input = document.getElementById('lb-name');
  var status = document.getElementById('lb-status');
  var label = document.getElementById('lb-label');
  var lastScore = 0;

  // Keep typing in the panel from triggering game keys (Space, P, M...).
  panel.addEventListener('keydown', function (e) { e.stopPropagation(); });

  function getName() { try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; } }
  function saveName(n) { try { localStorage.setItem(NAME_KEY, n); } catch (e) {} }
  function setStatus(msg) { status.textContent = msg || ''; }

  function render(scores) {
    list.textContent = '';
    if (!scores || !scores.length) {
      var empty = document.createElement('li');
      empty.textContent = 'No scores yet';
      list.appendChild(empty);
      return;
    }
    scores.forEach(function (s) {
      var li = document.createElement('li');
      var n = document.createElement('span');
      n.textContent = String(s.name);
      var v = document.createElement('span');
      v.textContent = String(s.score);
      li.appendChild(n);
      li.appendChild(v);
      list.appendChild(li);
    });
  }

  function refresh() {
    if (typeof fetch !== 'function') { setStatus('Leaderboard offline'); return Promise.resolve(); }
    return fetch(API, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { render(d.scores); })
      .catch(function () { list.textContent = ''; setStatus('Leaderboard offline'); });
  }

  function onGameOver(score) {
    lastScore = score;
    if (!(score > 0 && score <= 9999)) { form.hidden = true; return; }
    label.textContent = 'Submit your score (' + score + ') as:';
    input.value = getName();
    form.hidden = false;
  }

  function onReset() { form.hidden = true; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = input.value.trim();
    if (name.length < 1 || name.length > 12) { setStatus('Enter a name (1-12 characters)'); return; }
    saveName(name);
    setStatus('Saving...');
    fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name, score: lastScore })
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      form.hidden = true;
      setStatus('Score saved!');
      return refresh();
    }).catch(function () {
      setStatus('Could not save score (offline?)');
    });
  });

  window.Leaderboard = { onGameOver: onGameOver, onReset: onReset, refresh: refresh };
  refresh();
})();