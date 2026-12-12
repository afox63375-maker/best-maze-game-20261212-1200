// Maze carving and pathfinding. A maze is a grid of cells; each cell carries a
// wall bitmask (N=1, E=2, S=4, W=8). Carving uses an iterative depth-first walk
// (a perfect maze: exactly one route between any two cells), then "braiding"
// knocks through a share of extra walls so loops exist and a chase can be shaken.

import { nextInt, shuffled } from './random.js';

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

export const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: 'west' },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function cellXY(maze, index) {
  return { x: index % maze.cols, y: Math.floor(index / maze.cols) };
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

/** True when the wall between (x,y) and its neighbour in `dir` is standing. */
export function wallBetween(maze, x, y, dir) {
  return (maze.walls[cellIndex(maze, x, y)] & dir.wall) !== 0;
}

/** Open neighbours of a cell: [{x, y, dir}] for every side with no wall. */
export function openNeighbours(maze, x, y) {
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inside(maze, nx, ny) && !wallBetween(maze, x, y, dir)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

/** How many walls a cell still has; three walls means a dead end. */
export function wallCount(maze, x, y) {
  let bits = maze.walls[cellIndex(maze, x, y)];
  let count = 0;
  while (bits) {
    count += bits & 1;
    bits >>= 1;
  }
  return count;
}

/**
 * Carve a maze of cols x rows. `braid` (0..1) is the share of dead ends that get
 * an extra opening knocked through, trading perfect-maze purity for loops.
 */
export function carveMaze(random, cols, rows, braid) {
  const maze = { cols, rows, walls: new Uint8Array(cols * rows).fill(15) };
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[cellIndex(maze, 0, rows - 1)] = 1;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      if (inside(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)]) options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, nx, ny } = options[nextInt(random, options.length)];
    maze.walls[cellIndex(maze, here.x, here.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braid: open one extra wall in a share of the dead ends.
  const deadEnds = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (wallCount(maze, x, y) === 3) deadEnds.push({ x, y });
    }
  }
  for (const end of shuffled(random, deadEnds)) {
    if (random() > braid) continue;
    const closed = DIRS.filter((dir) => {
      const nx = end.x + dir.dx;
      const ny = end.y + dir.dy;
      return inside(maze, nx, ny) && wallBetween(maze, end.x, end.y, dir);
    });
    if (closed.length === 0) continue;
    const dir = closed[nextInt(random, closed.length)];
    maze.walls[cellIndex(maze, end.x, end.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, end.x + dir.dx, end.y + dir.dy)] &= ~dir.opposite;
  }
  return maze;
}

/**
 * Breadth-first distances from (sx, sy) over open passages. `blocked` is an
 * optional Set of cell indexes treated as impassable (the locked exit, say).
 * Returns an Int32Array of step counts, -1 where unreachable.
 */
export function distancesFrom(maze, sx, sy, blocked) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = cellXY(maze, queue[head]);
    for (const next of openNeighbours(maze, x, y)) {
      const index = cellIndex(maze, next.x, next.y);
      if (dist[index] !== -1) continue;
      if (blocked && blocked.has(index)) continue;
      dist[index] = dist[queue[head]] + 1;
      queue.push(index);
    }
  }
  return dist;
}

/**
 * The shortest open route from (sx, sy) to (tx, ty) as a list of cells after the
 * start, ending at the target; empty when already there, null when unreachable.
 */
export function findPath(maze, sx, sy, tx, ty, blocked) {
  if (sx === tx && sy === ty) return [];
  const dist = distancesFrom(maze, tx, ty, blocked);
  if (dist[cellIndex(maze, sx, sy)] < 0) return null;
  const path = [];
  let x = sx;
  let y = sy;
  while (x !== tx || y !== ty) {
    const here = dist[cellIndex(maze, x, y)];
    const step = openNeighbours(maze, x, y).find(
      (next) => dist[cellIndex(maze, next.x, next.y)] === here - 1,
    );
    if (!step) return null;
    x = step.x;
    y = step.y;
    path.push({ x, y });
  }
  return path;
}

/** The reachable cell farthest (by path) from (sx, sy); ties broken by the seed. */
export function farthestCell(random, maze, sx, sy, blocked) {
  const dist = distancesFrom(maze, sx, sy, blocked);
  let best = -1;
  let cells = [];
  for (let index = 0; index < dist.length; index += 1) {
    if (dist[index] > best) {
      best = dist[index];
      cells = [index];
    } else if (dist[index] === best) {
      cells.push(index);
    }
  }
  const chosen = cells[nextInt(random, cells.length)];
  return { ...cellXY(maze, chosen), distance: best };
}

/** Every dead-end cell, farthest first from (sx, sy): where treasure likes to hide. */
export function deadEndsByDistance(maze, sx, sy) {
  const dist = distancesFrom(maze, sx, sy, null);
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (wallCount(maze, x, y) === 3 && dist[cellIndex(maze, x, y)] > 2) {
        ends.push({ x, y, distance: dist[cellIndex(maze, x, y)] });
      }
    }
  }
  ends.sort((a, b) => b.distance - a.distance);
  return ends;
}
