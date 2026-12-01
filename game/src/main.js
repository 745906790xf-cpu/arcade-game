// Starlight Salvage — the game loop and wiring. One job: own the canvas,
// the clock, the screens (title / play / game over) and the bridge between
// input, world, renderer and sound. The rules live in world.js, the drawing
// in render.js; this file only drives them.
import { FIELD } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { EVENT_HIT, EVENT_NEAR_MISS, EVENT_OVER, EVENT_PICKUP, EVENT_POWERUP, EVENT_PULSE, EVENT_SHIELD_BREAK, EVENT_WAVE_CLEAR, autopilot, createWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);

const BEST_KEY = 'starlight-salvage-best';
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  best = 0;
}

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed') ?? '') || (Date.now() % 2147483647);
const world = createWorld(seedParam);
world.state.best = best;

let screen = 'title';
let paused = false;
let frozen = false; // a staged ?shot= frame: render it, never step it
let lastTime = performance.now();
let statusText = '';

// Debug handle for headless play tests (read-only state, no cheats): the
// test harness reads the score, lives and wave through this, and can place
// a mine to prove a hit costs a life in the real browser loop.
window.__salvage = {
  world,
  get screen() { return screen; },
  get paused() { return paused; },
};

function saveBest() {
  if (world.state.score > best) {
    best = world.state.score;
    world.state.best = best;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage unavailable (private mode, blocked): the score still shows.
    }
  }
}

function startGame() {
  world.reset(seedParam);
  world.state.best = best;
  screen = 'play';
  paused = false;
  audio.unlock();
  audio.start();
  statusText = 'Game started. Salvage the orbs, dodge the mines.';
}

function endGame() {
  screen = 'over';
  saveBest();
  audio.gameOver();
  statusText = `Game over. Final score ${world.state.score}, wave ${world.state.wave}.`;
}

function handleEvents(events) {
  if (events & EVENT_PICKUP) audio.pickup(world.state.combo);
  if (events & EVENT_NEAR_MISS) audio.nearMiss();
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_SHIELD_BREAK) audio.shieldBreak();
  if (events & EVENT_POWERUP) audio.powerup();
  if (events & EVENT_PULSE) audio.pulse();
  if (events & EVENT_WAVE_CLEAR) audio.waveClear();
  if (events & EVENT_OVER) endGame();
}

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- screenshot staging: ?shot=play|wave|title|end&seed=1 ----
const shotName = params.get('shot');
if (shotName !== null) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  frozen = staged.freeze;
  world.state.best = Math.max(best, staged.best);
  if (screen === 'over') saveBest();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (input.consumeKey('KeyM')) audio.setMuted(!audio.isMuted());

  if (screen === 'title') {
    if (input.consumeConfirm()) {
      startGame();
    } else if (!frozen) {
      world.step(dt, autopilot(world.state, true), true);
    }
  } else if (screen === 'play') {
    if (input.consumeKey('KeyP')) {
      paused = !paused;
      statusText = paused ? 'Paused.' : 'Resumed.';
    }
    if (input.consumeKey('KeyR')) startGame();
    else if (!paused && !frozen) {
      const surge = input.consumeSurge();
      const thrust = input.thrust();
      const mouse = input.mouse();
      handleEvents(world.step(dt, { thrust, mouse, surge }, false));
    } else if (paused && input.consumeConfirm()) {
      paused = false;
    }
  } else if (screen === 'over') {
    if (input.consumeKey('KeyR') || input.consumeConfirm()) startGame();
  }

  render(ctx, world.state, screen, paused);
  if (status.textContent !== statusText) status.textContent = statusText;
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
