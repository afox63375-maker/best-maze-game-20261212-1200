// The screenshot scenes behind ?shot=cover|play|gate|clear. Each one plays the
// real rules forward from a fresh vault: an autopilot walks the open route to
// the key (collecting whatever shards lie on the way, filling the map exactly
// as a player's lantern would), then toward the exit. The same seed always
// gives the same frame, so the screenshots are honest renders of the game.

import { STEP } from './config.js';
import { findPath } from './maze.js';
import { SCREEN_PLAY } from './world.js';

/** Walk the keeper toward (x, y) for at most `maxSteps` cells, through real rules. */
function walkToward(world, x, y, maxSteps) {
  world.walkTo(x, y);
  let walked = 0;
  let guard = 0;
  while (guard < 60 * 180) {
    guard += 1;
    const before = world.steps;
    world.invulnerable = 999; // staging only: a warden must not teleport the shot
    world.step(STEP, null);
    if (world.steps > before) walked += 1;
    if (walked >= maxSteps) break;
    const centred = world.player.px === world.player.x && world.player.py === world.player.y;
    if (centred && world.path.length === 0) break;
    if (world.screen !== SCREEN_PLAY) break;
  }
  world.path = [];
  world.player.px = world.player.x;
  world.player.py = world.player.y;
  world.player.moving = false;
  world.invulnerable = 0;
}

/** Detour to the nearest remaining ember shard, as a greedy player would. */
function collectNearestShard(world) {
  let best = null;
  for (const index of world.shards) {
    const cell = { x: index % world.maze.cols, y: Math.floor(index / world.maze.cols) };
    const route = findPath(world.maze, world.player.x, world.player.y, cell.x, cell.y, null);
    if (route && (best === null || route.length < best.length)) {
      best = { cell, length: route.length };
    }
  }
  if (best) walkToward(world, best.cell.x, best.cell.y, 999);
}

/** Let wardens patrol for a moment so the frame catches them mid-corridor. */
function idle(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    world.invulnerable = 999;
    world.step(STEP, null);
  }
  world.invulnerable = 0;
}

/**
 * Set `world` to the named scene and return the fixed clock time to draw it at,
 * so every animation (portal rings, lantern flicker, map pulse) is repeatable.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Vault 1, a few turns in: map just starting to fill, key still hidden.
    world.startLevel(0, true);
    world.screen = SCREEN_PLAY;
    walkToward(world, world.keyCell.x, world.keyCell.y, 16);
    world.say('Find the brass key 🔑 — then the EXIT gate will open.', 999);
    return 7.31;
  }
  if (name === 'gate') {
    // Vault 2 with the key held, standing a breath from the green exit.
    world.startLevel(1, true);
    world.screen = SCREEN_PLAY;
    walkToward(world, world.keyCell.x, world.keyCell.y, 999);
    collectNearestShard(world);
    // Stop two cells short of the gate so the open portal fills the frame.
    const route = findPath(
      world.maze, world.player.x, world.player.y, world.exit.x, world.exit.y, null,
    ) || [];
    walkToward(world, world.exit.x, world.exit.y, Math.max(1, route.length - 2));
    idle(world, 1.2);
    world.say('Key held — the EXIT gate stands open. Step through!', 999);
    return 11.87;
  }
  if (name === 'clear') {
    // Vault 3 escaped for real: stars, time, steps and score on the card.
    world.startLevel(2, true);
    world.screen = SCREEN_PLAY;
    walkToward(world, world.keyCell.x, world.keyCell.y, 999);
    collectNearestShard(world);
    collectNearestShard(world);
    walkToward(world, world.exit.x, world.exit.y, 999);
    return 5.53;
  }
  // Cover: vault 4 mid-run — key held, map half filled, wardens on patrol,
  // shards gathered, timer and step counter well under way.
  world.startLevel(3, true);
  world.screen = SCREEN_PLAY;
  walkToward(world, world.keyCell.x, world.keyCell.y, 999);
  collectNearestShard(world);
  walkToward(world, world.exit.x, world.exit.y, 12);
  idle(world, 2.0);
  world.say('Brass key held — reach the green EXIT gate!', 999);
  return 12.34;
}
