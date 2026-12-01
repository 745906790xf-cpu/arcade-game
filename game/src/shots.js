// Starlight Salvage — screenshot staging for ?shot=<name>&seed=1. One job:
// turn a fresh world into the exact frame each screenshot needs, by playing
// the real rules forward with the autopilot. The same seed always stages
// the same frame, so the screenshots are reproducible renders of the game.
import { EVENT_OVER } from './world.js';
import { autopilot } from './world.js';

const STEP = 1 / 60;
const TITLE_SECONDS = 6;   // attract mode runs behind the title panel
const PLAY_SECONDS = 24;   // busy mid-game: wave 1, quota nearly done
const WAVE_SECONDS = 75;   // a cautious pilot reaches wave 3-4 with drones
const END_LIMIT_SECONDS = 600;

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * - title: attract mode, the skiff flies itself behind the panel.
 * - play: a careful pilot mid-game, score and combo on the board.
 * - wave: a later wave, hunters in the field, more mines, higher score.
 * - end: a reckless pilot that chases orbs and ignores threats, so the
 *   skiff is destroyed and the game-over panel shows the final score.
 * Any other name stages the title.
 */
export function stageShot(name, world) {
  world.reset(1);
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world.state, true), true);
    }
    return { screen: 'title', freeze: false, best: 0 };
  }
  const cautious = name !== 'end';
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state, cautious), false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives <= 0;
  return {
    screen: over ? 'over' : 'play',
    freeze: true,
    best: world.state.score,
  };
}
