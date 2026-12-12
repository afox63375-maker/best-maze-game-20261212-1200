// The rules of The Ninth Lantern: one keeper, one lantern, nine flooded vaults.
// Each vault hides a brass key and a locked exit gate; ember shards wait in the
// dead ends, and wardens patrol the corridors. This module owns the state and
// advances it in fixed steps; it draws nothing and hears nothing. Events are
// returned as bit flags so sound and particles can react without coupling.

import { LEVELS, PLAYER, SCORE, WARDEN } from './config.js';
import {
  carveMaze, cellIndex, deadEndsByDistance, distancesFrom, farthestCell, findPath, openNeighbours,
} from './maze.js';
import { createRandom, nextInt, shuffled } from './random.js';

export const EVENT_STEP = 1;
export const EVENT_SHARD = 2;
export const EVENT_KEY = 4;
export const EVENT_GATE = 8;
export const EVENT_HIT = 16;
export const EVENT_CLEAR = 32;
export const EVENT_BUMP = 64;
export const EVENT_WARDEN_NEAR = 128;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_WIN = 'win';
export const SCREEN_CAUGHT = 'caught';

/** Seconds as m:ss.t, the way the ledger and the top bar show a run. */
export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  const tenths = Math.floor((seconds - whole) * 10);
  return `${minutes}:${String(rest).padStart(2, '0')}.${tenths}`;
}

export class World {
  constructor(seed) {
    this.seed = seed | 0;
    this.screen = SCREEN_TITLE;
    this.levelIndex = 0;
    this.totalScore = 0;
    this.totalSteps = 0;
    this.totalTime = 0;
    this.totalShards = 0;
    this.starsEarned = []; // per level, 0 until cleared
    this.message = '';
    this.messageUntil = 0;
    this.clock = 0; // seconds since boot, for animation only
    this.startLevel(0, true);
  }

  /** The recipe of the level being played. */
  get recipe() {
    return LEVELS[this.levelIndex];
  }

  /**
   * Build a level: carve the vault, put the keeper at the south-west door, the
   * exit at the farthest reachable cell, the key far from both, shards in dead
   * ends, and wardens on distant patrol posts. `freshRun` also zeroes totals.
   */
  startLevel(levelIndex, freshRun) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    const recipe = this.recipe;
    const random = createRandom(this.seed * 7919 + this.levelIndex * 104729 + 17);
    this.random = random;
    this.maze = carveMaze(random, recipe.cols, recipe.rows, recipe.braid);
    this.start = { x: 0, y: recipe.rows - 1 };
    const exitPick = farthestCell(random, this.maze, this.start.x, this.start.y, null);
    this.exit = { x: exitPick.x, y: exitPick.y };
    this.solutionSteps = exitPick.distance;
    // The key: far from the start and not beside the exit, so the route bends.
    const fromStart = distancesFrom(this.maze, this.start.x, this.start.y, null);
    const fromExit = distancesFrom(this.maze, this.exit.x, this.exit.y, null);
    let keyScore = -1;
    let keyCells = [];
    for (let index = 0; index < fromStart.length; index += 1) {
      const score = Math.min(fromStart[index], fromExit[index]) * 2 + fromStart[index];
      if (score > keyScore) {
        keyScore = score;
        keyCells = [index];
      } else if (score === keyScore) keyCells.push(index);
    }
    const keyIndex = keyCells[nextInt(random, keyCells.length)];
    this.keyCell = { x: keyIndex % recipe.cols, y: Math.floor(keyIndex / recipe.cols) };
    this.hasKey = false;
    this.gateOpen = false;
    // Ember shards prefer dead ends, spread out, never on start/key/exit.
    const taken = new Set([
      cellIndex(this.maze, this.start.x, this.start.y),
      cellIndex(this.maze, this.exit.x, this.exit.y),
      keyIndex,
    ]);
    this.shards = new Set();
    const ends = shuffled(random, deadEndsByDistance(this.maze, this.start.x, this.start.y).slice(0, 24));
    for (const end of ends) {
      if (this.shards.size >= recipe.shards) break;
      const index = cellIndex(this.maze, end.x, end.y);
      if (!taken.has(index)) {
        this.shards.add(index);
        taken.add(index);
      }
    }
    while (this.shards.size < recipe.shards) {
      const index = nextInt(random, recipe.cols * recipe.rows);
      if (!taken.has(index) && fromStart[index] > 4) {
        this.shards.add(index);
        taken.add(index);
      }
    }
    this.shardsTotal = this.shards.size;
    this.shardsFound = 0;
    // The keeper.
    this.player = {
      x: this.start.x, y: this.start.y, // cell
      px: this.start.x, py: this.start.y, // smooth position, in cells
      dirX: 1, dirY: 0,
      moving: false,
    };
    this.hearts = PLAYER.hearts;
    this.invulnerable = 0;
    this.hitsTaken = 0;
    this.steps = 0;
    this.time = 0;
    this.score = 0;
    this.path = []; // click-to-move route, cells still to walk
    this.explored = new Set();
    this.revealAround(this.start.x, this.start.y);
    // Wardens start on distant cells and patrol between far posts.
    this.wardens = [];
    const posts = shuffled(
      random,
      deadEndsByDistance(this.maze, this.start.x, this.start.y).filter((end) => end.distance > 10),
    );
    for (let i = 0; i < recipe.wardens; i += 1) {
      const post = posts[i % Math.max(1, posts.length)] || this.exit;
      this.wardens.push({
        x: post.x, y: post.y, px: post.x, py: post.y,
        path: [], hunting: false, repath: random() * 0.5, seed: random() * 10,
      });
    }
    this.levelCleared = false;
    this.clearBonus = 0;
    this.stars = 0;
    if (freshRun) {
      this.totalScore = 0;
      this.totalSteps = 0;
      this.totalTime = 0;
      this.totalShards = 0;
      this.starsEarned = LEVELS.map(() => 0);
    }
  }

  /** Light the map around a cell: the lantern reveals a soft disc of corridors. */
  revealAround(cx, cy) {
    const radius = PLAYER.revealRadius;
    const span = Math.ceil(radius);
    for (let y = cy - span; y <= cy + span; y += 1) {
      for (let x = cx - span; x <= cx + span; x += 1) {
        if (x < 0 || y < 0 || x >= this.maze.cols || y >= this.maze.rows) continue;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) this.explored.add(cellIndex(this.maze, x, y));
      }
    }
  }

  /** Share of the vault the map has filled in, 0..1. */
  exploredShare() {
    return this.explored.size / (this.maze.cols * this.maze.rows);
  }

  /** Cells a route may not enter right now: the exit while its gate is locked. */
  blockedCells() {
    if (this.gateOpen || this.hasKey) return null;
    return new Set([cellIndex(this.maze, this.exit.x, this.exit.y)]);
  }

  /** Ask the keeper to walk to a cell (a mouse click): plan the open route. */
  walkTo(x, y) {
    const path = findPath(this.maze, this.player.x, this.player.y, x, y, this.blockedCells());
    if (path && path.length > 0) {
      this.path = path;
      return true;
    }
    return false;
  }

  /** Show a line of guidance under the maze for a few seconds. */
  say(text, seconds) {
    this.message = text;
    this.messageUntil = this.clock + (seconds || 3.2);
  }

  /**
   * Advance one fixed step. `want` is the held direction {x, y} (or null); a
   * held key overrides any click-to-move route. Returns EVENT_* flags.
   */
  step(dt, want) {
    this.clock += dt;
    if (this.screen !== SCREEN_PLAY) return 0;
    this.time += dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    let events = 0;
    events |= this.movePlayer(dt, want);
    events |= this.moveWardens(dt);
    return events;
  }

  movePlayer(dt, want) {
    const player = this.player;
    let events = 0;
    // Decide the next cell when standing on a cell centre.
    const centred = Math.abs(player.px - player.x) < 0.001 && Math.abs(player.py - player.y) < 0.001;
    if (centred) {
      let next = null;
      if (want && (want.x !== 0 || want.y !== 0)) {
        this.path = [];
        const open = openNeighbours(this.maze, player.x, player.y);
        const step = open.find((n) => n.x === player.x + want.x && n.y === player.y + want.y);
        if (step) next = { x: step.x, y: step.y };
        else {
          player.dirX = want.x;
          player.dirY = want.y;
          events |= EVENT_BUMP;
        }
      } else if (this.path.length > 0) {
        next = this.path.shift();
      }
      if (next) {
        if (next.x === this.exit.x && next.y === this.exit.y && !this.hasKey && !this.gateOpen) {
          this.say('The gate is locked. Find the brass key first.');
          events |= EVENT_BUMP;
        } else {
          player.dirX = next.x - player.x;
          player.dirY = next.y - player.y;
          player.x = next.x;
          player.y = next.y;
          player.moving = true;
          this.steps += 1;
          events |= EVENT_STEP;
          events |= this.enterCell(next.x, next.y);
        }
      } else {
        player.moving = false;
      }
    }
    // Glide the smooth position toward the current cell.
    const speed = PLAYER.speed * dt;
    const dx = player.x - player.px;
    const dy = player.y - player.py;
    const dist = Math.hypot(dx, dy);
    if (dist <= speed) {
      player.px = player.x;
      player.py = player.y;
    } else {
      player.px += (dx / dist) * speed;
      player.py += (dy / dist) * speed;
    }
    this.revealAround(player.x, player.y);
    return events;
  }

  /** Pickups and the gate, resolved the moment the keeper enters a cell. */
  enterCell(x, y) {
    let events = 0;
    const index = cellIndex(this.maze, x, y);
    if (this.shards.has(index)) {
      this.shards.delete(index);
      this.shardsFound += 1;
      this.score += SCORE.shard;
      events |= EVENT_SHARD;
      this.say(`Ember shard ${this.shardsFound} of ${this.shardsTotal}  (+${SCORE.shard})`, 2.2);
    }
    if (!this.hasKey && x === this.keyCell.x && y === this.keyCell.y) {
      this.hasKey = true;
      this.score += SCORE.key;
      events |= EVENT_KEY;
      this.say('Brass key found! The exit gate will open now.', 3.6);
    }
    if (x === this.exit.x && y === this.exit.y && this.hasKey) {
      if (!this.gateOpen) {
        this.gateOpen = true;
        this.score += SCORE.gate;
        events |= EVENT_GATE;
      }
      events |= this.clearLevel();
    }
    return events;
  }

  /** Stars: one for escaping, one for beating par, one for every shard unhurt. */
  clearLevel() {
    this.levelCleared = true;
    const recipe = this.recipe;
    const underPar = Math.max(0, Math.floor(recipe.par - this.time));
    this.clearBonus = underPar * SCORE.parSecondBonus + this.hearts * SCORE.heartKept;
    this.score += this.clearBonus;
    this.stars = 1;
    if (this.time <= recipe.par) this.stars += 1;
    if (this.shardsFound === this.shardsTotal && this.hitsTaken === 0) this.stars += 1;
    this.starsEarned[this.levelIndex] = Math.max(this.starsEarned[this.levelIndex], this.stars);
    this.totalScore += this.score;
    this.totalSteps += this.steps;
    this.totalTime += this.time;
    this.totalShards += this.shardsFound;
    this.screen = this.levelIndex >= LEVELS.length - 1 ? SCREEN_WIN : SCREEN_CLEAR;
    return EVENT_CLEAR;
  }

  moveWardens(dt) {
    let events = 0;
    const speed = (WARDEN.baseSpeed + this.levelIndex * WARDEN.speedPerLevel) * dt;
    for (const warden of this.wardens) {
      warden.repath -= dt;
      const centred = Math.abs(warden.px - warden.x) < 0.001 && Math.abs(warden.py - warden.y) < 0.001;
      if (centred && (warden.path.length === 0 || warden.repath <= 0)) {
        warden.repath = 0.45;
        const toPlayer = findPath(
          this.maze, warden.x, warden.y, this.player.x, this.player.y, this.blockedCells(),
        );
        warden.hunting = Boolean(toPlayer && toPlayer.length <= WARDEN.sightCells && toPlayer.length > 0);
        if (warden.hunting) {
          warden.path = toPlayer;
        } else if (warden.path.length === 0) {
          const posts = deadEndsByDistance(this.maze, warden.x, warden.y);
          const post = posts.length > 0
            ? posts[nextInt(this.random, Math.min(posts.length, 8))]
            : this.start;
          warden.path = findPath(this.maze, warden.x, warden.y, post.x, post.y, this.blockedCells()) || [];
        }
      }
      if (centred && warden.path.length > 0) {
        const next = warden.path.shift();
        warden.x = next.x;
        warden.y = next.y;
      }
      const dx = warden.x - warden.px;
      const dy = warden.y - warden.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        warden.px = warden.x;
        warden.py = warden.y;
      } else {
        warden.px += (dx / dist) * speed;
        warden.py += (dy / dist) * speed;
      }
      const gap = Math.hypot(warden.px - this.player.px, warden.py - this.player.py);
      if (gap < 2.2) events |= EVENT_WARDEN_NEAR;
      if (gap < WARDEN.touchCells && this.invulnerable <= 0 && !this.levelCleared) {
        events |= this.caughtByWarden();
      }
    }
    return events;
  }

  /** A warden's touch: lose a heart, lose time, wake back at the door. */
  caughtByWarden() {
    this.hearts -= 1;
    this.hitsTaken += 1;
    this.time += PLAYER.hitPenaltySeconds;
    this.invulnerable = PLAYER.invulnerableSeconds;
    this.path = [];
    if (this.hearts <= 0) {
      this.screen = SCREEN_CAUGHT;
      return EVENT_HIT;
    }
    this.player.x = this.start.x;
    this.player.y = this.start.y;
    this.player.px = this.start.x;
    this.player.py = this.start.y;
    this.say(`Caught! A heart is lost and ${PLAYER.hitPenaltySeconds}s added. Back to the door.`, 3.6);
    return EVENT_HIT;
  }
}
