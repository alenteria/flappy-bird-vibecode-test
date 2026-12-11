(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlappyLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CONFIG = {
    width: 400,
    height: 600,
    groundHeight: 80,
    gravity: 1500,
    flapVelocity: -440,
    maxFall: 750,
    birdX: 110,
    birdRadius: 14,
    pipeWidth: 64,
    pipeGap: 150,
    pipeSpeed: 140,
    pipeInterval: 1.6,
    minPipeMargin: 60
  };

  function groundY() {
    return CONFIG.height - CONFIG.groundHeight;
  }

  function createState() {
    return {
      bird: { y: 260, vy: 0 },
      pipes: [],
      score: 0,
      spawnTimer: CONFIG.pipeInterval - 0.8,
      dead: false
    };
  }

  function flap(state) {
    if (!state.dead) state.bird.vy = CONFIG.flapVelocity;
  }

  function spawnPipe(state, rng) {
    var min = CONFIG.minPipeMargin;
    var max = groundY() - CONFIG.pipeGap - CONFIG.minPipeMargin;
    var gapTop = min + rng() * (max - min);
    state.pipes.push({ x: CONFIG.width, gapTop: gapTop, passed: false });
  }

  function hitsPipe(bird, pipe) {
    var r = CONFIG.birdRadius;
    var overlapsX = CONFIG.birdX + r > pipe.x && CONFIG.birdX - r < pipe.x + CONFIG.pipeWidth;
    if (!overlapsX) return false;
    return bird.y - r < pipe.gapTop || bird.y + r > pipe.gapTop + CONFIG.pipeGap;
  }

  // Advances the simulation by dt seconds. Returns the same (mutated) state.
  function step(state, dt, rng) {
    var bird = state.bird;
    var r = CONFIG.birdRadius;
    var floor = groundY() - r;

    bird.vy = Math.min(bird.vy + CONFIG.gravity * dt, CONFIG.maxFall);
    bird.y += bird.vy * dt;

    if (bird.y >= floor) {
      bird.y = floor;
      bird.vy = 0;
      state.dead = true;
    }
    if (state.dead) return state; // dead bird only falls; world stops

    if (bird.y < r) {
      bird.y = r;
      if (bird.vy < 0) bird.vy = 0;
    }

    state.spawnTimer += dt;
    if (state.spawnTimer >= CONFIG.pipeInterval) {
      state.spawnTimer -= CONFIG.pipeInterval;
      spawnPipe(state, rng || Math.random);
    }

    var i;
    for (i = 0; i < state.pipes.length; i++) {
      state.pipes[i].x -= CONFIG.pipeSpeed * dt;
    }
    state.pipes = state.pipes.filter(function (p) {
      return p.x + CONFIG.pipeWidth > -10;
    });

    for (i = 0; i < state.pipes.length; i++) {
      var p = state.pipes[i];
      if (!p.passed && p.x + CONFIG.pipeWidth < CONFIG.birdX - r) {
        p.passed = true;
        state.score += 1;
      }
      if (hitsPipe(bird, p)) state.dead = true;
    }
    return state;
  }

  return {
    CONFIG: CONFIG,
    groundY: groundY,
    createState: createState,
    flap: flap,
    spawnPipe: spawnPipe,
    hitsPipe: hitsPipe,
    step: step
  };
});
