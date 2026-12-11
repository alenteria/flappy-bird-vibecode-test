(function () {
  'use strict';

  var L = window.FlappyLogic;
  var C = L.CONFIG;
  var W = C.width, H = C.height, GY = L.groundY();
  var SCALE = 2;
  var canvas = document.getElementById('game');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  var ctx = canvas.getContext('2d');

  var mode = 'ready'; // ready | playing | dying | over
  var paused = false;
  var state = L.createState();
  var best = 0;
  var muted = false;
  try {
    best = parseInt(localStorage.getItem('flappy-best') || '0', 10) || 0;
    muted = localStorage.getItem('flappy-muted') === '1';
  } catch (e) {}
  var newBest = false;
  var time = 0, groundOffset = 0, farOffset = 0, overTime = 0;
  var flash = 0, shake = 0;
  var particles = [];

  var clouds = [
    { x: 30, y: 90, r: 22, s: 0.20 }, { x: 160, y: 150, r: 28, s: 0.28 },
    { x: 300, y: 70, r: 20, s: 0.18 }, { x: 380, y: 200, r: 26, s: 0.25 }
  ];
  var stars = [];
  (function () {
    var seed = 7;
    for (var i = 0; i < 40; i++) {
      seed = (seed * 9301 + 49297) % 233280;
      var sx = (seed / 233280) * W;
      seed = (seed * 9301 + 49297) % 233280;
      var sy = (seed / 233280) * (GY - 120);
      stars.push({ x: sx, y: sy, r: 0.6 + (i % 3) * 0.5 });
    }
  })();

  // ---------- audio ----------
  var actx = null;
  function audio() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, endFreq, dur, type, vol, delay) {
    if (muted) return;
    var a = audio();
    if (!a) return;
    var t = a.currentTime + (delay || 0);
    var o = a.createOscillator();
    var g = a.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  var sfx = {
    flap: function () { tone(420, 760, 0.12, 'square', 0.05); },
    score: function () { tone(880, null, 0.07, 'square', 0.05); tone(1320, null, 0.12, 'square', 0.05, 0.07); },
    hit: function () { tone(180, 60, 0.25, 'sawtooth', 0.09); },
    die: function () { tone(400, 90, 0.5, 'triangle', 0.08, 0.1); }
  };

  // ---------- helpers ----------
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function isNight() { return Math.floor(state.score / 25) % 2 === 1; }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, align, color) {
    ctx.font = 'bold ' + size + 'px "Trebuchet MS", Arial, sans-serif';
    ctx.textAlign = align || 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, size / 5);
    ctx.strokeStyle = '#3a2a1a';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }
  function burst(x, y, n, color, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = (0.3 + Math.random()) * speed;
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, max: 0.9, color: color });
    }
  }

  // ---------- game flow ----------
  function resetGame() {
    state = L.createState();
    mode = 'ready';
    particles = [];
    newBest = false;
    flash = 0;
    shake = 0;
    if (window.Leaderboard) window.Leaderboard.onReset();
  }

  function birdOnFloor() {
    return state.bird.y >= GY - C.birdRadius - 0.01;
  }

  function onDeath() {
    sfx.hit();
    sfx.die();
    flash = 0.8;
    shake = 8;
    burst(C.birdX, state.bird.y, 14, '#f8d02f', 180);
    if (state.score > best) {
      best = state.score;
      newBest = true;
      try { localStorage.setItem('flappy-best', String(best)); } catch (e) {}
    }
    mode = birdOnFloor() ? 'over' : 'dying';
    if (mode === 'over') overTime = 0;
  }

  function action() {
    if (paused) { paused = false; return; }
    if (mode === 'ready') {
      mode = 'playing';
      L.flap(state);
      sfx.flap();
    } else if (mode === 'playing') {
      L.flap(state);
      sfx.flap();
      burst(C.birdX - 8, state.bird.y + 6, 3, '#ffffff', 60);
    } else if (mode === 'over' && overTime > 0.5) {
      resetGame();
    }
  }

  function togglePause() {
    if (mode === 'playing' || paused) paused = !paused;
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('flappy-muted', muted ? '1' : '0'); } catch (e) {}
    if (!muted) sfx.score();
  }

  // ---------- input ----------
  window.addEventListener('keydown', function (e) {
    var k = e.code;
    if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW' || k === 'Enter') {
      e.preventDefault();
      if (!e.repeat) action();
    } else if (k === 'KeyP' || k === 'Escape') {
      togglePause();
    } else if (k === 'KeyM') {
      toggleMute();
    }
  });
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) * W / rect.width;
    var y = (e.clientY - rect.top) * H / rect.height;
    if (y < 36 && x < 70 && (mode === 'playing' || paused)) { togglePause(); return; }
    if (y < 36 && x > W - 90) { toggleMute(); return; }
    action();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && mode === 'playing') paused = true;
  });

  // ---------- update ----------
  function update(dt) {
    if (paused) return;
    time += dt;

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    flash = Math.max(0, flash - dt * 2.5);
    shake = Math.max(0, shake - dt * 30);

    if (mode === 'ready') {
      state.bird.y = 260 + Math.sin(time * 5) * 8;
      groundOffset += C.pipeSpeed * dt;
      farOffset += C.pipeSpeed * dt * 0.3;
    } else if (mode === 'playing') {
      var before = state.score;
      L.step(state, dt);
      groundOffset += C.pipeSpeed * dt;
      farOffset += C.pipeSpeed * dt * 0.3;
      if (state.score > before) sfx.score();
      if (state.dead) onDeath();
    } else if (mode === 'dying') {
      L.step(state, dt);
      if (birdOnFloor()) {
        mode = 'over';
        overTime = 0;
        if (window.Leaderboard) window.Leaderboard.onGameOver(state.score);
      }
    } else if (mode === 'over') {
      overTime += dt;
    }
  }

  // ---------- drawing ----------
  function drawBackground() {
    var night = isNight();
    var g = ctx.createLinearGradient(0, 0, 0, GY);
    if (night) { g.addColorStop(0, '#0b1230'); g.addColorStop(1, '#2b3a74'); }
    else { g.addColorStop(0, '#4ec0ca'); g.addColorStop(1, '#bfeaf0'); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, GY);

    if (night) {
      ctx.fillStyle = '#ffffff';
      stars.forEach(function (s) {
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + s.x);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f5f3ce';
      ctx.beginPath();
      ctx.arc(320, 80, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      clouds.forEach(function (c) {
        var span = W + 160;
        var cx = (((c.x - farOffset * c.s * 3) % span) + span) % span - 80;
        ctx.beginPath();
        ctx.arc(cx, c.y, c.r, 0, Math.PI * 2);
        ctx.arc(cx + c.r * 0.9, c.y + 4, c.r * 0.8, 0, Math.PI * 2);
        ctx.arc(cx - c.r * 0.9, c.y + 5, c.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // hills
    ctx.fillStyle = night ? '#1c2a55' : '#8fd68b';
    ctx.beginPath();
    ctx.moveTo(0, GY);
    for (var x = 0; x <= W; x += 4) {
      var o = x + farOffset;
      ctx.lineTo(x, GY - 45 - 22 * Math.sin(o / 55) - 12 * Math.sin(o / 21));
    }
    ctx.lineTo(W, GY);
    ctx.closePath();
    ctx.fill();
  }

  function drawPipe(p) {
    var w = C.pipeWidth, capH = 24;
    var night = isNight();
    var g = ctx.createLinearGradient(-4, 0, w + 4, 0);
    if (night) { g.addColorStop(0, '#2e7d4f'); g.addColorStop(0.4, '#45a86d'); g.addColorStop(1, '#1f5a37'); }
    else { g.addColorStop(0, '#5aa71f'); g.addColorStop(0.4, '#93e04a'); g.addColorStop(1, '#4b8c17'); }
    var botStart = p.gapTop + C.pipeGap;
    ctx.save();
    ctx.translate(Math.round(p.x), 0);
    ctx.fillStyle = g;
    ctx.strokeStyle = '#2d4a12';
    ctx.lineWidth = 2;
    ctx.fillRect(0, -2, w, p.gapTop - capH + 2);
    ctx.strokeRect(0, -2, w, p.gapTop - capH + 2);
    ctx.fillRect(-4, p.gapTop - capH, w + 8, capH);
    ctx.strokeRect(-4, p.gapTop - capH, w + 8, capH);
    ctx.fillRect(-4, botStart, w + 8, capH);
    ctx.strokeRect(-4, botStart, w + 8, capH);
    ctx.fillRect(0, botStart + capH, w, GY - botStart - capH);
    ctx.strokeRect(0, botStart + capH, w, GY - botStart - capH);
    ctx.restore();
  }

  function drawGround() {
    ctx.fillStyle = '#ded895';
    ctx.fillRect(0, GY, W, H - GY);
    ctx.fillStyle = '#73bf2e';
    ctx.fillRect(0, GY, W, 14);
    ctx.fillStyle = '#9ee24d';
    var off = groundOffset % 24;
    for (var x = -24 - off; x < W + 24; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, GY);
      ctx.lineTo(x + 12, GY);
      ctx.lineTo(x + 4, GY + 14);
      ctx.lineTo(x - 8, GY + 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#2d4a12';
    ctx.fillRect(0, GY, W, 2);
    ctx.fillRect(0, GY + 14, W, 2);
    ctx.fillStyle = '#c9bf74';
    for (var y = GY + 30; y < H; y += 20) ctx.fillRect(0, y, W, 2);
  }

  function drawBird() {
    var b = state.bird, r = C.birdRadius;
    var angle;
    if (mode === 'ready') angle = 0;
    else angle = clamp(b.vy / 600, -0.45, 1.3);
    var flapPhase = state.dead ? 0 : Math.sin(time * 22);
    ctx.save();
    ctx.translate(C.birdX, b.y);
    ctx.rotate(angle);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#533';
    ctx.fillStyle = '#f8d02f';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // belly
    ctx.fillStyle = '#fbeeb0';
    ctx.beginPath();
    ctx.ellipse(2, 6, r * 0.8, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // wing
    ctx.fillStyle = '#f0a81c';
    ctx.beginPath();
    ctx.ellipse(-5, 3 + flapPhase * 3, 8, 5 + flapPhase * 2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(7, -5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(9, -5, 2, 0, Math.PI * 2);
    ctx.fill();
    // beak
    ctx.fillStyle = '#f26b21';
    ctx.beginPath();
    ctx.ellipse(r * 1.1, 3, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach(function (p) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function medalFor(score) {
    if (score >= 40) return { name: 'PLATINUM', color: '#cfe8f5' };
    if (score >= 30) return { name: 'GOLD', color: '#f8d02f' };
    if (score >= 20) return { name: 'SILVER', color: '#c8c8c8' };
    if (score >= 10) return { name: 'BRONZE', color: '#c9803a' };
    return null;
  }

  function drawGameOver() {
    var px = 50, py = 170, pw = W - 100, ph = 230;
    text('GAME OVER', W / 2, 140, 40);
    ctx.fillStyle = '#ded895';
    rrect(px, py, pw, ph, 12);
    ctx.fill();
    ctx.strokeStyle = '#533';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#c0762b';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MEDAL', px + 20, py + 34);
    ctx.textAlign = 'right';
    ctx.fillText('SCORE', px + pw - 20, py + 34);
    ctx.fillText('BEST', px + pw - 20, py + 110);
    var m = medalFor(state.score);
    ctx.beginPath();
    ctx.arc(px + 55, py + 82, 30, 0, Math.PI * 2);
    ctx.fillStyle = m ? m.color : '#bdb57a';
    ctx.fill();
    ctx.strokeStyle = '#533';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (m) {
      ctx.fillStyle = '#533';
      ctx.font = 'bold 9px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.name, px + 55, py + 86);
    }
    text(String(state.score), px + pw - 20, py + 72, 30, 'right');
    text(String(best), px + pw - 20, py + 148, 30, 'right');
    if (newBest) text('NEW', px + pw - 85, py + 148, 16, 'right', '#ff5a3c');
    if (overTime > 0.5) {
      var a = 0.6 + 0.4 * Math.sin(time * 6);
      ctx.globalAlpha = a;
      text('Tap / Space to restart', W / 2, py + ph + 40, 20);
      ctx.globalAlpha = 1;
    }
  }

  function drawHud() {
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.textAlign = 'right';
    ctx.fillText('Sound: ' + (muted ? 'off' : 'on') + ' (M)', W - 10, 20);
    if (mode === 'playing' || paused) {
      ctx.textAlign = 'left';
      ctx.fillText('Pause (P)', 10, 20);
    }
  }

  function draw() {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    drawBackground();
    state.pipes.forEach(drawPipe);
    drawGround();
    drawParticles();
    drawBird();
    ctx.restore();

    if (mode === 'playing' || mode === 'dying') {
      text(String(state.score), W / 2, 90, 52);
    }
    if (mode === 'ready') {
      text('Flappy Bird', W / 2, 130, 44);
      text('Get Ready!', W / 2, 190, 26, 'center', '#ffd54a');
      text('Tap / Space to flap', W / 2, 350, 18);
      if (best > 0) text('Best: ' + best, W / 2, 385, 18);
    }
    if (mode === 'over') drawGameOver();
    drawHud();

    if (flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + flash + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, W, H);
      text('PAUSED', W / 2, H / 2 - 10, 44);
      text('Press P or tap to resume', W / 2, H / 2 + 30, 18);
    }
  }

  // ---------- main loop ----------
  var last = null;
  function frame(now) {
    if (last === null) last = now;
    var dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // exposed for debugging/testing
  window.__flappy = {
    get mode() { return mode; },
    get score() { return state.score; },
    get paused() { return paused; }
  };
})();
