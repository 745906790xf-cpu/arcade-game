// Starlight Salvage — the rules. One job: the whole game state and how it
// changes each tick (movement, tractor beam, collisions, combos, waves,
// lives, scoring). No DOM, no canvas, no sound here, so a headless test can
// import this file and play a full game in Node.
import { COMBO, DRONE, FIELD, GAME, MINE, ORB, PICKUP, PLAYER, WAVE } from './config.js';
import { int, mulberry32, pick, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1 << 0;
export const EVENT_NEAR_MISS = 1 << 1;
export const EVENT_HIT = 1 << 2;
export const EVENT_SHIELD_BREAK = 1 << 3;
export const EVENT_WAVE_CLEAR = 1 << 4;
export const EVENT_OVER = 1 << 5;
export const EVENT_POWERUP = 1 << 6;
export const EVENT_PULSE = 1 << 7;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TWO_PI = Math.PI * 2;

/** Angle wrapped to (-PI, PI]. */
function wrapAngle(angle) {
  while (angle > Math.PI) angle -= TWO_PI;
  while (angle <= -Math.PI) angle += TWO_PI;
  return angle;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** A point at least `min` away from the player, inside the field margins. */
function spawnPoint(rng, state, min, margin = 50) {
  for (let tries = 0; tries < 24; tries += 1) {
    const point = {
      x: range(rng, margin, FIELD.width - margin),
      y: range(rng, margin + 60, FIELD.height - margin),
    };
    if (distance(point, state.player) >= min) return point;
  }
  return { x: range(rng, margin, FIELD.width - margin), y: range(rng, margin + 60, FIELD.height - margin) };
}

export function createWorld(seed) {
  const world = {
    rng: mulberry32(seed),
    state: null,
  };

  function makeStars(rng) {
    const stars = [];
    for (let i = 0; i < 140; i += 1) {
      stars.push({
        x: rng() * FIELD.width,
        y: rng() * FIELD.height,
        size: range(rng, 0.6, 2.2),
        bright: rng() > 0.72,
        phase: rng() * TWO_PI,
      });
    }
    return stars;
  }

  function makeNebulae(rng) {
    const colours = ['A', 'B'];
    const blobs = [];
    for (let i = 0; i < 6; i += 1) {
      blobs.push({
        x: rng() * FIELD.width,
        y: rng() * FIELD.height,
        radius: range(rng, 140, 320),
        colour: pick(rng, colours),
      });
    }
    return blobs;
  }

  function spawnOrb(state, nearMine) {
    let point;
    if (nearMine && state.mines.length > 0) {
      // Volatile orbs pay 5x because they sit in the danger zone: next to a mine.
      const mine = pick(world.rng, state.mines);
      const angle = world.rng() * TWO_PI;
      const dist = range(world.rng, 70, 130);
      point = {
        x: Math.min(FIELD.width - 40, Math.max(40, mine.x + Math.cos(angle) * dist)),
        y: Math.min(FIELD.height - 40, Math.max(90, mine.y + Math.sin(angle) * dist)),
      };
    } else {
      point = spawnPoint(world.rng, state, 150);
    }
    const volatile = world.rng() < ORB.volatileChance;
    state.orbs.push({
      x: point.x,
      y: point.y,
      vx: range(world.rng, -ORB.drift, ORB.drift),
      vy: range(world.rng, -ORB.drift, ORB.drift),
      volatile,
      pulse: world.rng() * TWO_PI,
    });
  }

  function spawnMine(state) {
    const point = spawnPoint(world.rng, state, 220);
    const angle = world.rng() * TWO_PI;
    const speed = range(world.rng, MINE.driftMin, MINE.driftMax);
    state.mines.push({
      x: point.x,
      y: point.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: range(world.rng, -1.2, 1.2),
      angle: world.rng() * TWO_PI,
      nearMissed: false,
    });
  }

  function spawnDrone(state) {
    // Hunters enter from a field edge, away from the skiff.
    const edge = int(world.rng, 0, 3);
    const point = edge === 0
      ? { x: 40, y: range(world.rng, 100, FIELD.height - 40) }
      : edge === 1
        ? { x: FIELD.width - 40, y: range(world.rng, 100, FIELD.height - 40) }
        : edge === 2
          ? { x: range(world.rng, 40, FIELD.width - 40), y: 90 }
          : { x: range(world.rng, 40, FIELD.width - 40), y: FIELD.height - 40 };
    state.drones.push({
      x: point.x,
      y: point.y,
      vx: 0,
      vy: 0,
      angle: Math.atan2(state.player.y - point.y, state.player.x - point.x),
      nearMissed: false,
    });
  }

  function spawnPickup(state, kind) {
    const point = spawnPoint(world.rng, state, 180);
    state.pickups.push({
      x: point.x,
      y: point.y,
      vx: range(world.rng, -14, 14),
      vy: range(world.rng, -14, 14),
      kind,
      pulse: 0,
    });
  }

  function mineTarget(wave) {
    return Math.min(MINE.maxCount, MINE.baseCount + MINE.perWave * (wave - 1));
  }

  function droneTarget(wave) {
    if (wave < DRONE.firstWave) return 0;
    return Math.min(DRONE.maxCount, 1 + Math.floor((wave - DRONE.firstWave) / DRONE.extraPerWave));
  }

  function quotaFor(wave) {
    return WAVE.quotaBase + WAVE.quotaPerWave * (wave - 1);
  }

  /** Top the field up to the wave's threat counts and keep orbs stocked. */
  function topUpField(state) {
    while (state.mines.length < mineTarget(state.wave)) spawnMine(state);
    while (state.drones.length < droneTarget(state.wave)) spawnDrone(state);
    while (state.orbs.length < ORB.targetCount) spawnOrb(state, false);
  }

  function addPopup(state, x, y, text, colour) {
    // Stagger popups that would land on top of each other (a hit and a
    // near miss at the same spot), so their text never overlaps.
    let placedY = y;
    for (const other of state.popups) {
      if (Math.abs(other.x - x) < 60 && Math.abs(other.y - placedY) < 26) placedY -= 26;
    }
    state.popups.push({ x, y: placedY, text, colour, life: 1.1 });
  }

  function collectOrb(state, orb, events) {
    const now = state.time;
    if (now - state.lastPickupAt <= COMBO.windowSeconds) state.combo = Math.min(COMBO.max, state.combo + 1);
    else state.combo = 1;
    state.lastPickupAt = now;
    const value = (orb.volatile ? ORB.volatileValue : ORB.value) * state.combo;
    state.score += value;
    state.collectedThisWave += 1;
    addPopup(
      state,
      orb.x,
      orb.y - 18,
      `+${value}${state.combo > 1 ? `  x${state.combo}` : ''}`,
      orb.volatile ? '#c77dff' : '#ffd23f',
    );
    return events | EVENT_PICKUP;
  }

  /** A hit lands: shield eats it, or a life goes and the cause is named. */
  function takeHit(state, cause, events) {
    if (state.invulnerable > 0) return events;
    state.shake = GAME.shakeSeconds;
    state.flash = GAME.deathFlashSeconds;
    state.combo = 0;
    if (state.shield) {
      state.shield = false;
      state.invulnerable = PLAYER.shieldSeconds;
      addPopup(state, state.player.x, state.player.y - 34, 'SHIELD DOWN', '#4be1ff');
      return events | EVENT_SHIELD_BREAK;
    }
    state.lives -= 1;
    state.deathCause = cause;
    state.invulnerable = PLAYER.invulnerableSeconds;
    addPopup(state, state.player.x, state.player.y - 34, cause === 'drone' ? 'HUNTER GOT YOU' : 'MINE HIT!', '#ff5252');
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function clearWave(state, events) {
    const bonus = WAVE.clearBonus * state.wave;
    state.score += bonus;
    state.wave += 1;
    state.collectedThisWave = 0;
    state.banner = `WAVE ${state.wave}`;
    state.bannerSub = `CLEAR BONUS +${bonus}`;
    state.bannerTime = WAVE.bannerSeconds;
    if (state.lives < PICKUP.maxLives) spawnPickup(state, 'repair');
    topUpField(state);
    return events | EVENT_WAVE_CLEAR;
  }

  world.reset = function reset(seedValue) {
    if (seedValue !== undefined) world.rng = mulberry32(seedValue);
    const rng = world.rng;
    world.state = {
      time: 0,
      score: 0,
      best: 0,
      lives: GAME.startLives,
      wave: 1,
      quota: quotaFor(1),
      collectedThisWave: 0,
      combo: 0,
      lastPickupAt: -99,
      shield: false,
      invulnerable: 0,
      over: false,
      deathCause: null,
      banner: 'WAVE 1',
      bannerSub: 'SALVAGE THE ORBS — DODGE THE MINES',
      bannerTime: 2.6,
      shake: 0,
      flash: 0,
      pulseCooldown: 0,
      shieldTimer: PICKUP.shieldEverySeconds,
      repairTimer: PICKUP.repairEverySeconds,
      player: {
        x: FIELD.width / 2,
        y: FIELD.height / 2 + 60,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
      },
      orbs: [],
      mines: [],
      drones: [],
      pickups: [],
      popups: [],
      stars: makeStars(rng),
      nebulae: makeNebulae(rng),
    };
    topUpField(world.state);
    return world.state;
  };

  /**
   * Advance the world one tick. `input` is { thrust: {x, y}, mouse: {x, y,
   * active}, surge: boolean }. `attract` runs the title-screen demo: the
   * skiff cannot die, so the title stays alive behind the panel.
   * Returns an events bitmask.
   */
  world.step = function step(dt, input, attract = false) {
    const state = world.state;
    const rng = world.rng;
    let events = EVENT_NONE;
    state.time += dt;

    const player = state.player;

    // ---- steering: keys thrust, otherwise the mouse steers the skiff ----
    let ax = 0;
    let ay = 0;
    if (input.thrust.x !== 0 || input.thrust.y !== 0) {
      ax = input.thrust.x * PLAYER.accel;
      ay = input.thrust.y * PLAYER.accel;
    } else if (input.mouse.active) {
      const dx = input.mouse.x - player.x;
      const dy = input.mouse.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 26) {
        const strength = Math.min(1, dist / 160);
        ax = (dx / dist) * PLAYER.accel * strength;
        ay = (dy / dist) * PLAYER.accel * strength;
      }
    }
    player.vx += ax * dt;
    player.vy += ay * dt;
    const drag = Math.exp(-PLAYER.drag * dt);
    player.vx *= drag;
    player.vy *= drag;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (player.x < 26) { player.x = 26; player.vx = Math.abs(player.vx) * 0.5; }
    if (player.x > FIELD.width - 26) { player.x = FIELD.width - 26; player.vx = -Math.abs(player.vx) * 0.5; }
    if (player.y < 76) { player.y = 76; player.vy = Math.abs(player.vy) * 0.5; }
    if (player.y > FIELD.height - 26) { player.y = FIELD.height - 26; player.vy = -Math.abs(player.vy) * 0.5; }
    if (speed > 30) {
      const target = Math.atan2(player.vy, player.vx);
      player.angle += wrapAngle(target - player.angle) * Math.min(1, PLAYER.turnRate * dt);
    }

    // ---- tractor surge: SPACE or click yanks nearby orbs toward the skiff ----
    state.pulseCooldown = Math.max(0, state.pulseCooldown - dt);
    if (input.surge && state.pulseCooldown <= 0) {
      state.pulseCooldown = PLAYER.pulseCooldown;
      state.pulseFlash = 0.25;
      for (const orb of state.orbs) {
        const dx = player.x - orb.x;
        const dy = player.y - orb.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < PLAYER.pulseRadius) {
          orb.vx = (dx / dist) * 720;
          orb.vy = (dy / dist) * 720;
        }
      }
      events |= EVENT_PULSE;
    }
    state.pulseFlash = Math.max(0, (state.pulseFlash ?? 0) - dt);

    // ---- orbs: drift, get tractor-pulled, get collected ----
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      const orb = state.orbs[i];
      orb.pulse += dt * 3;
      const dx = player.x - orb.x;
      const dy = player.y - orb.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PLAYER.tractorRadius && dist > 1) {
        orb.vx += (dx / dist) * ORB.pull * dt;
        orb.vy += (dy / dist) * ORB.pull * dt;
      }
      orb.vx *= Math.exp(-0.6 * dt);
      orb.vy *= Math.exp(-0.6 * dt);
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.x < 20) { orb.x = 20; orb.vx = Math.abs(orb.vx); }
      if (orb.x > FIELD.width - 20) { orb.x = FIELD.width - 20; orb.vx = -Math.abs(orb.vx); }
      if (orb.y < 70) { orb.y = 70; orb.vy = Math.abs(orb.vy); }
      if (orb.y > FIELD.height - 20) { orb.y = FIELD.height - 20; orb.vy = -Math.abs(orb.vy); }
      if (dist < PLAYER.collectRadius) {
        events = collectOrb(state, orb, events);
        state.orbs.splice(i, 1);
        spawnOrb(state, false);
      }
    }

    // ---- mines: drift, bounce, punish contact, reward near misses ----
    for (let i = state.mines.length - 1; i >= 0; i -= 1) {
      const mine = state.mines[i];
      mine.angle += mine.spin * dt;
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      if (mine.x < 24) { mine.x = 24; mine.vx = Math.abs(mine.vx); }
      if (mine.x > FIELD.width - 24) { mine.x = FIELD.width - 24; mine.vx = -Math.abs(mine.vx); }
      if (mine.y < 80) { mine.y = 80; mine.vy = Math.abs(mine.vy); }
      if (mine.y > FIELD.height - 24) { mine.y = FIELD.height - 24; mine.vy = -Math.abs(mine.vy); }
      const dist = distance(mine, player);
      if (dist < MINE.nearMissRadius && dist > PLAYER.radius + MINE.radius + 6) {
        if (!mine.nearMissed) {
          mine.nearMissed = true;
          const value = MINE.nearMissValue * state.wave;
          state.score += value;
          addPopup(state, player.x, player.y - 34, `NEAR MISS +${value}`, '#8fa3d9');
          events |= EVENT_NEAR_MISS;
        }
      } else if (dist > MINE.nearMissRadius + 60) {
        mine.nearMissed = false;
      }
      if (!attract && dist < PLAYER.radius + MINE.radius - 4) {
        events = takeHit(state, 'mine', events);
        state.mines.splice(i, 1);
        spawnMine(state);
        if (state.over) return events;
      }
    }

    // ---- hunter drones: steer toward the skiff, limited turn rate ----
    for (let i = state.drones.length - 1; i >= 0; i -= 1) {
      const drone = state.drones[i];
      const target = Math.atan2(player.y - drone.y, player.x - drone.x);
      const turn = wrapAngle(target - drone.angle);
      const maxTurn = DRONE.turnRate * dt;
      drone.angle += Math.max(-maxTurn, Math.min(maxTurn, turn));
      const droneSpeed = Math.min(DRONE.maxSpeed, DRONE.baseSpeed + DRONE.perWaveSpeed * (state.wave - 1));
      drone.vx = Math.cos(drone.angle) * droneSpeed;
      drone.vy = Math.sin(drone.angle) * droneSpeed;
      drone.x += drone.vx * dt;
      drone.y += drone.vy * dt;
      if (drone.x < 20) { drone.x = 20; drone.angle = Math.PI - drone.angle; }
      if (drone.x > FIELD.width - 20) { drone.x = FIELD.width - 20; drone.angle = Math.PI - drone.angle; }
      if (drone.y < 76) { drone.y = 76; drone.angle = -drone.angle; }
      if (drone.y > FIELD.height - 20) { drone.y = FIELD.height - 20; drone.angle = -drone.angle; }
      const dist = distance(drone, player);
      if (dist < MINE.nearMissRadius && dist > PLAYER.radius + DRONE.radius + 6) {
        if (!drone.nearMissed) {
          drone.nearMissed = true;
          const value = MINE.nearMissValue * state.wave;
          state.score += value;
          addPopup(state, player.x, player.y - 34, `NEAR MISS +${value}`, '#8fa3d9');
          events |= EVENT_NEAR_MISS;
        }
      } else if (dist > MINE.nearMissRadius + 60) {
        drone.nearMissed = false;
      }
      if (!attract && dist < PLAYER.radius + DRONE.radius - 4) {
        events = takeHit(state, 'drone', events);
        state.drones.splice(i, 1);
        spawnDrone(state);
        if (state.over) return events;
      }
    }

    // ---- pickups: shield cells and repair kits drift in on a timer ----
    state.shieldTimer -= dt;
    if (state.shieldTimer <= 0) {
      state.shieldTimer = PICKUP.shieldEverySeconds;
      if (!state.shield) spawnPickup(state, 'shield');
    }
    state.repairTimer -= dt;
    if (state.repairTimer <= 0) {
      state.repairTimer = PICKUP.repairEverySeconds;
      if (state.lives < PICKUP.maxLives) spawnPickup(state, 'repair');
    }
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = state.pickups[i];
      pickup.pulse += dt * 3;
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      if (pickup.x < 24) { pickup.x = 24; pickup.vx = Math.abs(pickup.vx); }
      if (pickup.x > FIELD.width - 24) { pickup.x = FIELD.width - 24; pickup.vx = -Math.abs(pickup.vx); }
      if (pickup.y < 84) { pickup.y = 84; pickup.vy = Math.abs(pickup.vy); }
      if (pickup.y > FIELD.height - 24) { pickup.y = FIELD.height - 24; pickup.vy = -Math.abs(pickup.vy); }
      if (distance(pickup, player) < PLAYER.radius + PICKUP.radius + 4) {
        if (pickup.kind === 'shield') {
          state.shield = true;
          addPopup(state, player.x, player.y - 34, 'SHIELD UP', '#4be1ff');
        } else {
          state.lives = Math.min(PICKUP.maxLives, state.lives + 1);
          addPopup(state, player.x, player.y - 34, '+1 HULL', '#59ff8a');
        }
        state.pickups.splice(i, 1);
        events |= EVENT_POWERUP;
      }
    }

    // ---- timers, popups, wave clear ----
    state.invulnerable = Math.max(0, state.invulnerable - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.flash = Math.max(0, state.flash - dt);
    state.bannerTime = Math.max(0, state.bannerTime - dt);
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const popup = state.popups[i];
      popup.life -= dt;
      popup.y -= 34 * dt;
      if (popup.life <= 0) state.popups.splice(i, 1);
    }
    if (state.collectedThisWave >= state.quota) {
      state.quota = quotaFor(state.wave + 1);
      events = clearWave(state, events);
    }
    return events;
  };

  world.reset(seed);
  return world;
}

/**
 * Autopilot for screenshots and the title attract mode: chase the nearest
 * orb, steer around mines and drones, surge when an orb sits just past the
 * tractor beam. `cautious` false makes a doomed pilot that ignores threats
 * (used for the game-over shot).
 */
export function autopilot(state, cautious = true) {
  const player = state.player;
  let orb = null;
  let orbDist = Infinity;
  for (const candidate of state.orbs) {
    const dist = distance(candidate, player);
    if (dist < orbDist) {
      orbDist = dist;
      orb = candidate;
    }
  }
  let ax = 0;
  let ay = 0;
  if (orb !== null) {
    ax = (orb.x - player.x) / Math.max(1, orbDist);
    ay = (orb.y - player.y) / Math.max(1, orbDist);
  }
  if (cautious) {
    // Repel from every threat inside the danger radius, harder the closer it is.
    const threats = [...state.mines, ...state.drones];
    for (const threat of threats) {
      const dx = player.x - threat.x;
      const dy = player.y - threat.y;
      const dist = Math.hypot(dx, dy);
      const danger = 230;
      if (dist < danger && dist > 1) {
        const weight = (danger - dist) / danger * 3.6;
        ax += (dx / dist) * weight;
        ay += (dy / dist) * weight;
      }
    }
    // Keep off the walls when danger is near, so the pilot is not cornered.
    const edge = 110;
    if (player.x < edge) ax += (edge - player.x) / edge * 1.2;
    if (player.x > FIELD.width - edge) ax -= (player.x - (FIELD.width - edge)) / edge * 1.2;
    if (player.y < 76 + edge) ay += (76 + edge - player.y) / edge * 1.2;
    if (player.y > FIELD.height - edge) ay -= (player.y - (FIELD.height - edge)) / edge * 1.2;
  }
  const length = Math.hypot(ax, ay);
  const thrust = length === 0 ? { x: 0, y: 0 } : { x: ax / length, y: ay / length };
  const surge = orb !== null && orbDist > PLAYER.tractorRadius + 10 && orbDist < PLAYER.pulseRadius;
  return { thrust, mouse: { x: 0, y: 0, active: false }, surge };
}
