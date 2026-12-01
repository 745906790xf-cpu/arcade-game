// Starlight Salvage — tuning and palette. One job: every number the game
// balances on, and every colour it draws with, lives here so balancing is
// one edit, not a hunt through the rules or the renderer.
export const FIELD = { width: 1280, height: 720 };

// The playfield is the whole 1280x720 canvas; the HUD sits on top of it.
export const HUD = {
  top: 14,            // HUD baseline from the top edge
  scoreSize: 44,      // big score digits, top centre
  labelSize: 15,
  waveSize: 30,
  cornerPad: 22,
};

export const PLAYER = {
  radius: 16,
  accel: 1500,        // px/s^2 while thrusting
  maxSpeed: 440,      // px/s
  drag: 1.7,          // exponential velocity damping per second
  turnRate: 9,        // rad/s the nose chases the velocity direction
  tractorRadius: 120, // orbs inside this drift toward the skiff
  collectRadius: 30,  // orbs inside this are salvaged
  pulseRadius: 280,   // SPACE / click tractor surge reach
  pulseCooldown: 1.1, // seconds between surges
  invulnerableSeconds: 2.2, // after a hit
  shieldSeconds: 1.0,       // brief grace after the shield breaks
};

export const ORB = {
  radius: 11,
  value: 10,          // base points, multiplied by the combo
  volatileValue: 50,  // purple volatile orb: worth 5x, spawns near mines
  volatileChance: 0.16,
  drift: 26,          // px/s slow drift
  targetCount: 10,    // orbs kept on the field
  pull: 620,          // px/s^2 tractor pull on an orb in range
};

export const COMBO = {
  windowSeconds: 3.0, // chain pickups inside this to raise the multiplier
  max: 8,
};

export const MINE = {
  radius: 17,
  baseCount: 4,       // wave 1 mines
  perWave: 2,         // extra mines each wave
  maxCount: 18,
  driftMin: 22,
  driftMax: 46,
  nearMissRadius: 82, // pass inside this without touching: near-miss bonus
  nearMissValue: 25,  // base points, multiplied by the wave
};

export const DRONE = {
  radius: 15,
  firstWave: 3,       // hunter drones join from wave 3
  baseSpeed: 165,
  perWaveSpeed: 14,
  maxSpeed: 320,
  turnRate: 2.6,      // rad/s steering toward the skiff
  extraPerWave: 2,    // one more drone every two waves
  maxCount: 5,
};

export const PICKUP = {
  shieldEverySeconds: 18,  // a shield cell drifts in about this often
  repairEverySeconds: 40,  // a repair kit drifts in about this often
  radius: 14,
  maxLives: 4,
};

export const WAVE = {
  quotaBase: 10,      // orbs to clear wave 1
  quotaPerWave: 3,    // extra orbs each wave
  clearBonus: 100,    // points per wave on a wave clear
  bannerSeconds: 2.2,
};

export const GAME = {
  startLives: 3,
  shakeSeconds: 0.45,
  deathFlashSeconds: 0.6,
};

// High-contrast deep-space palette: gold salvage pops against navy, red
// threats read instantly, cyan is the player's colour throughout.
export const PALETTE = {
  backgroundTop: '#070d24',
  backgroundBottom: '#02040d',
  starDim: '#8fa3d9',
  starBright: '#ffffff',
  nebulaA: 'rgba(64, 48, 160, 0.20)',
  nebulaB: 'rgba(16, 120, 140, 0.16)',
  playerHull: '#37f4ff',
  playerDark: '#0e7d9e',
  playerCockpit: '#ffffff',
  flame: '#ffb347',
  orb: '#ffd23f',
  orbCore: '#fff7cc',
  volatile: '#c77dff',
  volatileCore: '#f3e8ff',
  mine: '#ff3b30',
  mineCore: '#7a0d08',
  drone: '#ff2d78',
  droneEye: '#ffe14d',
  shield: '#4be1ff',
  repair: '#59ff8a',
  text: '#ffffff',
  textDim: '#aeb9dd',
  danger: '#ff5252',
  gold: '#ffd23f',
  panel: 'rgba(4, 10, 30, 0.82)',
  panelBorder: '#37f4ff',
};
