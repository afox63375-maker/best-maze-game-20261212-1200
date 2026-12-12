// Drawing The Ninth Lantern: a flooded vault lit by one lantern. Explored
// corridors glow teal, the unvisited dark keeps only a whisper of wall so the
// maze reads at a glance, the exit burns green (amber while its gate is locked),
// and the side panel carries the filling map, the ledger and the buttons.
// Everything is canvas shapes and gradients: no image files, no fonts to load.

import { FONT, FONT_UI, LEVELS, MAZE_BOX, PALETTE, PANEL, PLAYER, STAGE, TOP_BAR } from './config.js';
import { WALL_E, WALL_N, WALL_S, WALL_W, cellIndex } from './maze.js';
import {
  SCREEN_CAUGHT, SCREEN_CLEAR, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, formatTime,
} from './world.js';

/** Pixel geometry of the maze for a world: cell size and the top-left corner. */
export function mazeGeometry(world) {
  const cell = Math.min(MAZE_BOX.width / world.maze.cols, MAZE_BOX.height / world.maze.rows);
  const width = cell * world.maze.cols;
  const height = cell * world.maze.rows;
  return {
    cell,
    x: MAZE_BOX.x + (MAZE_BOX.width - width) / 2,
    y: MAZE_BOX.y + (MAZE_BOX.height - height) / 2,
    width,
    height,
  };
}

/** The maze cell under a stage point, or null when the point is outside. */
export function cellAtPoint(world, stageX, stageY) {
  const geom = mazeGeometry(world);
  const x = Math.floor((stageX - geom.x) / geom.cell);
  const y = Math.floor((stageY - geom.y) / geom.cell);
  if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) return null;
  return { x, y };
}

function panelButton(id, label, row, col) {
  const width = (PANEL.width - 36) / 2;
  return {
    id, label,
    x: PANEL.x + 12 + col * (width + 12),
    y: PANEL.y + PANEL.height - 118 + row * 52,
    width, height: 42,
  };
}

function centreButton(id, label, y) {
  return { id, label, x: STAGE.width / 2 - 150, y, width: 300, height: 54 };
}

/** Every clickable button for the current screen, with its stage rectangle. */
export function buttonsFor(world, muted) {
  if (world.screen === SCREEN_TITLE) return [centreButton('start', 'Light the lantern  ▶', 560)];
  if (world.screen === SCREEN_CLEAR) return [centreButton('next', 'Descend to the next vault  ▶', 552)];
  if (world.screen === SCREEN_CAUGHT) return [centreButton('retry', 'Try this vault again  ↻', 552)];
  if (world.screen === SCREEN_WIN) return [centreButton('again', 'Play the nine vaults again  ↻', 596)];
  if (world.screen === SCREEN_PAUSED) {
    return [centreButton('resume', 'Resume  ▶', 430), centreButton('restart', 'Restart level  ↻', 498)];
  }
  return [
    panelButton('pause', '❚❚  Pause', 0, 0),
    panelButton('restart', '↻  Restart', 0, 1),
    panelButton('mute', muted ? '♪  Sound: off' : '♪  Sound: on', 1, 0),
    panelButton('help', '?  How to play', 1, 1),
  ];
}

/** Short-lived sparks: shard pickups, gate light, a warden's touch. */
export class Particles {
  constructor() {
    this.items = [];
  }

  burst(cellX, cellY, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const velocity = (speed || 2.4) * (0.4 + Math.random() * 0.8);
      this.items.push({
        x: cellX, y: cellY,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 0.8,
        life: 0.55 + Math.random() * 0.5,
        age: 0,
        colour,
        size: 0.05 + Math.random() * 0.07,
      });
    }
  }

  update(dt) {
    for (const item of this.items) {
      item.age += dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.vy += 3.2 * dt;
      item.vx *= 0.96;
    }
    this.items = this.items.filter((item) => item.age < item.life);
  }

  draw(ctx, geom) {
    for (const item of this.items) {
      const fade = 1 - item.age / item.life;
      ctx.globalAlpha = fade;
      ctx.fillStyle = item.colour;
      ctx.beginPath();
      ctx.arc(
        geom.x + (item.x + 0.5) * geom.cell,
        geom.y + (item.y + 0.5) * geom.cell,
        item.size * geom.cell,
        0, Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align, font, weight) {
  ctx.fillStyle = colour;
  ctx.font = `${weight || 600} ${size}px ${font || FONT_UI}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

/** A labelled value chip in the top bar: TIME 1:23.4, STEPS 128, SCORE 450. */
function chip(ctx, label, value, x, width, colour) {
  roundedRect(ctx, x, TOP_BAR.y, width, TOP_BAR.height, 12);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + width / 2, TOP_BAR.y + 15, 13, PALETTE.muted, 'center', FONT_UI, 700);
  text(ctx, value, x + width / 2, TOP_BAR.y + 38, 24, colour || PALETTE.ink, 'center', FONT_UI, 800);
}

function drawTopBar(ctx, world) {
  text(ctx, 'THE NINTH LANTERN', TOP_BAR.x + 2, TOP_BAR.y + 20, 30, PALETTE.lantern, 'left', FONT, 700);
  text(
    ctx,
    `Vault ${world.levelIndex + 1} of ${LEVELS.length} — ${world.recipe.name}`,
    TOP_BAR.x + 4, TOP_BAR.y + 47, 16, PALETTE.muted, 'left', FONT_UI, 600,
  );
  chip(ctx, '⏱  TIME', formatTime(world.time), 560, 150, PALETTE.ink);
  chip(ctx, '👣  STEPS', String(world.steps), 722, 128, PALETTE.ink);
  chip(ctx, '✦  SCORE', String(world.totalScore + (world.levelCleared ? 0 : world.score)), 862, 150, PALETTE.lantern);
  // Hearts, top right.
  for (let i = 0; i < PLAYER.hearts; i += 1) {
    const x = 1064 + i * 62;
    roundedRect(ctx, x, TOP_BAR.y, 52, TOP_BAR.height, 12);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, i < world.hearts ? '♥' : '♡', x + 26, TOP_BAR.y + 29, 30,
      i < world.hearts ? PALETTE.heart : PALETTE.starOff, 'center', FONT_UI, 700);
  }
}

function drawMaze(ctx, world, now, particles, hoverCell) {
  const geom = mazeGeometry(world);
  const { maze } = world;
  // Backing plate.
  roundedRect(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.width + 16, MAZE_BOX.height + 16, 18);
  const plate = ctx.createLinearGradient(0, MAZE_BOX.y, 0, MAZE_BOX.y + MAZE_BOX.height);
  plate.addColorStop(0, '#0d2236');
  plate.addColorStop(1, '#081826');
  ctx.fillStyle = plate;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Floors: explored corridors lit, the rest deep water dark.
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = world.explored.has(cellIndex(maze, x, y));
      ctx.fillStyle = seen
        ? ((x + y) % 2 === 0 ? PALETTE.floorSeen : PALETTE.floorSeenAlt)
        : PALETTE.floorDark;
      ctx.fillRect(geom.x + x * geom.cell, geom.y + y * geom.cell, geom.cell + 0.5, geom.cell + 0.5);
    }
  }
  // The start door.
  const startX = geom.x + (world.start.x + 0.5) * geom.cell;
  const startY = geom.y + (world.start.y + 0.5) * geom.cell;
  ctx.strokeStyle = 'rgba(147,184,204,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(startX, startY, geom.cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'IN', startX, startY, Math.max(10, geom.cell * 0.3), PALETTE.muted, 'center', FONT_UI, 800);
  // Click-to-move route, dotted.
  if (world.path.length > 0) {
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    for (const cell of world.path) {
      ctx.beginPath();
      ctx.arc(geom.x + (cell.x + 0.5) * geom.cell, geom.y + (cell.y + 0.5) * geom.cell,
        Math.max(2.5, geom.cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (hoverCell && world.screen === SCREEN_PLAY) {
    ctx.strokeStyle = 'rgba(255,209,102,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(geom.x + hoverCell.x * geom.cell + 2, geom.y + hoverCell.y * geom.cell + 2,
      geom.cell - 4, geom.cell - 4);
  }
  // Walls: bright cap over a dark body, faint where unexplored so the maze reads.
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = world.explored.has(cellIndex(maze, x, y));
      const walls = maze.walls[cellIndex(maze, x, y)];
      const left = geom.x + x * geom.cell;
      const top = geom.y + y * geom.cell;
      const right = left + geom.cell;
      const bottom = top + geom.cell;
      const segments = [];
      if (walls & WALL_N) segments.push([left, top, right, top]);
      if (walls & WALL_W) segments.push([left, top, left, bottom]);
      if (x === maze.cols - 1 && (walls & WALL_E)) segments.push([right, top, right, bottom]);
      if (y === maze.rows - 1 && (walls & WALL_S)) segments.push([left, bottom, right, bottom]);
      for (const [x1, y1, x2, y2] of segments) {
        ctx.strokeStyle = seen ? PALETTE.wallDark : 'rgba(23,55,77,0.9)';
        ctx.lineWidth = Math.max(4, geom.cell * 0.2);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = seen ? PALETTE.wallTop : 'rgba(63,126,166,0.5)';
        ctx.lineWidth = Math.max(2, geom.cell * 0.09);
        ctx.beginPath();
        ctx.moveTo(x1, y1 - geom.cell * 0.03);
        ctx.lineTo(x2, y2 - geom.cell * 0.03);
        ctx.stroke();
      }
    }
  }
  drawExit(ctx, world, geom, now);
  drawKeyAndShards(ctx, world, geom, now);
  for (const warden of world.wardens) drawWarden(ctx, warden, geom, now);
  drawKeeper(ctx, world, geom, now);
  if (particles) particles.draw(ctx, geom);
  // Guidance line under the maze plate.
  if (world.message && now < world.messageUntil) {
    const label = world.message;
    ctx.font = `700 19px ${FONT_UI}`;
    const width = ctx.measureText(label).width + 36;
    const pillY = MAZE_BOX.y + MAZE_BOX.height - 42;
    roundedRect(ctx, MAZE_BOX.x + (MAZE_BOX.width - width) / 2, pillY, width, 34, 17);
    ctx.fillStyle = 'rgba(6,18,30,0.88)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.lantern;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, MAZE_BOX.x + MAZE_BOX.width / 2, pillY + 18,
      19, PALETTE.lantern, 'center', FONT_UI, 700);
  }
}

/** The exit: a turning green portal, amber with a padlock until the key turns. */
function drawExit(ctx, world, geom, now) {
  const cx = geom.x + (world.exit.x + 0.5) * geom.cell;
  const cy = geom.y + (world.exit.y + 0.5) * geom.cell;
  const open = world.hasKey || world.gateOpen;
  const colour = open ? PALETTE.exit : PALETTE.exitLocked;
  const pulse = 1 + Math.sin(now * 3.2) * 0.08;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, geom.cell * 1.5);
  glow.addColorStop(0, open ? 'rgba(93,242,184,0.55)' : 'rgba(255,180,84,0.5)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, geom.cell * 1.5, 0, Math.PI * 2);
  ctx.fill();
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.strokeStyle = colour;
    ctx.globalAlpha = 0.95 - ring * 0.28;
    ctx.lineWidth = Math.max(2.5, geom.cell * 0.1);
    ctx.beginPath();
    const radius = geom.cell * (0.42 - ring * 0.11) * pulse;
    const start = now * (ring % 2 === 0 ? 1.6 : -1.2) + ring;
    ctx.arc(cx, cy, radius, start, start + Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  text(ctx, open ? 'EXIT' : '🔒 EXIT', cx, cy - geom.cell * 0.62,
    Math.max(13, geom.cell * 0.42), colour, 'center', FONT_UI, 900);
}

function drawKeyAndShards(ctx, world, geom, now) {
  // Ember shards: small burning diamonds, bobbing.
  for (const index of world.shards) {
    const x = index % world.maze.cols;
    const y = Math.floor(index / world.maze.cols);
    const seen = world.explored.has(index);
    const cx = geom.x + (x + 0.5) * geom.cell;
    const cy = geom.y + (y + 0.5) * geom.cell + Math.sin(now * 2.6 + index) * geom.cell * 0.06;
    const r = geom.cell * 0.24;
    ctx.globalAlpha = seen ? 1 : 0.4;
    const flame = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.2);
    flame.addColorStop(0, 'rgba(255,159,69,0.65)');
    flame.addColorStop(1, 'rgba(255,159,69,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.62, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.62, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe3b3';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // The brass key.
  if (!world.hasKey) {
    const cx = geom.x + (world.keyCell.x + 0.5) * geom.cell;
    const cy = geom.y + (world.keyCell.y + 0.5) * geom.cell + Math.sin(now * 2.2) * geom.cell * 0.05;
    const r = geom.cell * 0.3;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.6);
    glow.addColorStop(0, 'rgba(255,224,102,0.7)');
    glow.addColorStop(1, 'rgba(255,224,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = Math.max(3, geom.cell * 0.11);
    ctx.beginPath();
    ctx.arc(cx - r * 0.45, cy - r * 0.3, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.1, cy + r * 0.05);
    ctx.lineTo(cx + r * 1.05, cy + r * 0.95);
    ctx.moveTo(cx + r * 0.62, cy + r * 0.55);
    ctx.lineTo(cx + r * 1.02, cy + r * 0.3);
    ctx.moveTo(cx + r * 0.88, cy + r * 0.8);
    ctx.lineTo(cx + r * 1.24, cy + r * 0.52);
    ctx.stroke();
    text(ctx, 'KEY', cx, cy - geom.cell * 0.6, Math.max(11, geom.cell * 0.34),
      PALETTE.key, 'center', FONT_UI, 900);
  }
}

/** A warden: a hooded red shade with two white eyes; "!" when it hunts you. */
function drawWarden(ctx, warden, geom, now) {
  const cx = geom.x + (warden.px + 0.5) * geom.cell;
  const cy = geom.y + (warden.py + 0.5) * geom.cell + Math.sin(now * 4 + warden.seed) * geom.cell * 0.04;
  const r = geom.cell * 0.36;
  const aura = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.1);
  aura.addColorStop(0, warden.hunting ? 'rgba(255,93,115,0.55)' : 'rgba(255,93,115,0.3)');
  aura.addColorStop(1, 'rgba(255,93,115,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8e2438';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.15);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.5, cx + r * 0.85, cy + r * 0.95);
  ctx.quadraticCurveTo(cx + r * 0.4, cy + r * 0.6, cx, cy + r * 0.95);
  ctx.quadraticCurveTo(cx - r * 0.4, cy + r * 0.6, cx - r * 0.85, cy + r * 0.95);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.5, cx, cy - r * 1.15);
  ctx.fill();
  ctx.fillStyle = '#5d1626';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.28, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * r * 0.26, cy - r * 0.32, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  if (warden.hunting) {
    text(ctx, '!', cx, cy - r * 1.55, Math.max(16, geom.cell * 0.55), PALETTE.warden, 'center', FONT_UI, 900);
  }
}

/** The keeper: teal cloak, pale face, and the lantern that lights the map. */
function drawKeeper(ctx, world, geom, now) {
  const player = world.player;
  const cx = geom.x + (player.px + 0.5) * geom.cell;
  const cy = geom.y + (player.py + 0.5) * geom.cell;
  const r = geom.cell * 0.36;
  const flicker = 1 + Math.sin(now * 9) * 0.05 + Math.sin(now * 23) * 0.03;
  const light = ctx.createRadialGradient(cx, cy, 2, cx, cy, geom.cell * 2.7 * flicker);
  light.addColorStop(0, 'rgba(255,209,102,0.5)');
  light.addColorStop(0.55, 'rgba(255,180,84,0.18)');
  light.addColorStop(1, 'rgba(255,180,84,0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(cx, cy, geom.cell * 2.7 * flicker, 0, Math.PI * 2);
  ctx.fill();
  if (world.invulnerable > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = player.moving ? Math.abs(Math.sin(now * 11)) * geom.cell * 0.06 : 0;
  // Cloak.
  ctx.fillStyle = '#14666b';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.25 - bob);
  ctx.quadraticCurveTo(cx + r * 1.1, cy - r * 0.4 - bob, cx + r * 0.9, cy + r * 1.05);
  ctx.quadraticCurveTo(cx, cy + r * 0.7, cx - r * 0.9, cy + r * 1.05);
  ctx.quadraticCurveTo(cx - r * 1.1, cy - r * 0.4 - bob, cx, cy - r * 1.25 - bob);
  ctx.fill();
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = Math.max(1.5, geom.cell * 0.05);
  ctx.stroke();
  // Face and hood shadow.
  ctx.fillStyle = '#f6d7b0';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.42 - bob, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20303c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * r * 0.2 + player.dirX * r * 0.08,
      cy - r * 0.46 - bob + player.dirY * r * 0.08, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern, held toward the facing side.
  const lx = cx + (player.dirX !== 0 ? player.dirX : 1) * r * 1.05;
  const ly = cy + r * 0.25 - bob + Math.sin(now * 5) * r * 0.08;
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = Math.max(2, geom.cell * 0.06);
  ctx.strokeRect(lx - r * 0.3, ly - r * 0.42, r * 0.6, r * 0.84);
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath();
  ctx.arc(lx, ly, r * 0.24 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (world.hasKey && !world.gateOpen) {
    text(ctx, '🔑', cx, cy - r * 1.9, Math.max(14, geom.cell * 0.5), PALETTE.key, 'center', FONT_UI, 700);
  }
}

/** The map that fills as you go: explored corridors bright, the rest unlit. */
function drawMinimap(ctx, world, now) {
  const box = { x: PANEL.x + 16, y: PANEL.y + 52, width: PANEL.width - 32, height: 204 };
  text(ctx, '🗺  MAP — fills as you explore', PANEL.x + PANEL.width / 2, PANEL.y + 26,
    18, PALETTE.ink, 'center', FONT_UI, 800);
  roundedRect(ctx, box.x - 6, box.y - 6, box.width + 12, box.height + 12, 12);
  ctx.fillStyle = '#06121e';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const cell = Math.min(box.width / world.maze.cols, box.height / world.maze.rows);
  const ox = box.x + (box.width - cell * world.maze.cols) / 2;
  const oy = box.y + (box.height - cell * world.maze.rows) / 2;
  for (let y = 0; y < world.maze.rows; y += 1) {
    for (let x = 0; x < world.maze.cols; x += 1) {
      if (!world.explored.has(cellIndex(world.maze, x, y))) continue;
      ctx.fillStyle = (x + y) % 2 === 0 ? '#2b7a9e' : '#3388ad';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Walls of explored cells, so corridors read as corridors.
  ctx.strokeStyle = 'rgba(190,235,255,0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 0; y < world.maze.rows; y += 1) {
    for (let x = 0; x < world.maze.cols; x += 1) {
      if (!world.explored.has(cellIndex(world.maze, x, y))) continue;
      const walls = world.maze.walls[cellIndex(world.maze, x, y)];
      const left = ox + x * cell;
      const top = oy + y * cell;
      if (walls & WALL_N) { ctx.moveTo(left, top); ctx.lineTo(left + cell, top); }
      if (walls & WALL_W) { ctx.moveTo(left, top); ctx.lineTo(left, top + cell); }
      if (walls & WALL_E) { ctx.moveTo(left + cell, top); ctx.lineTo(left + cell, top + cell); }
      if (walls & WALL_S) { ctx.moveTo(left, top + cell); ctx.lineTo(left + cell, top + cell); }
    }
  }
  ctx.stroke();
  const dot = (cellX, cellY, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cellX + 0.5) * cell, oy + (cellY + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  // The exit beacon always shows: a way out worth finding. The key shows once seen.
  dot(world.exit.x, world.exit.y, world.hasKey ? PALETTE.exit : PALETTE.exitLocked, Math.max(4, cell * 0.42));
  if (!world.hasKey && world.explored.has(cellIndex(world.maze, world.keyCell.x, world.keyCell.y))) {
    dot(world.keyCell.x, world.keyCell.y, PALETTE.key, Math.max(3.5, cell * 0.36));
  }
  for (const index of world.shards) {
    if (world.explored.has(index)) {
      dot(index % world.maze.cols, Math.floor(index / world.maze.cols), PALETTE.ember, Math.max(2.5, cell * 0.26));
    }
  }
  const pulse = Math.max(4.5, cell * 0.45) * (1 + Math.sin(now * 5) * 0.15);
  dot(world.player.px, world.player.py, '#ffffff', pulse + 2);
  dot(world.player.px, world.player.py, PALETTE.lantern, pulse);
  text(ctx, `${Math.round(world.exploredShare() * 100)}% mapped`, PANEL.x + PANEL.width / 2,
    box.y + box.height + 24, 16, PALETTE.muted, 'center', FONT_UI, 700);
}

function ledgerRow(ctx, label, value, y, colour) {
  text(ctx, label, PANEL.x + 22, y, 18, PALETTE.muted, 'left', FONT_UI, 600);
  text(ctx, value, PANEL.x + PANEL.width - 22, y, 19, colour || PALETTE.ink, 'right', FONT_UI, 800);
}

function drawPanel(ctx, world, best) {
  roundedRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  const fill = ctx.createLinearGradient(0, PANEL.y, 0, PANEL.y + PANEL.height);
  fill.addColorStop(0, '#102a40');
  fill.addColorStop(1, '#0a1e30');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLedger(ctx, world, best, now) {
  drawMinimap(ctx, world, now);
  let y = PANEL.y + 312;
  ledgerRow(ctx, '🔑 Brass key', world.hasKey ? 'HELD ✓' : 'still hidden',
    y, world.hasKey ? PALETTE.key : PALETTE.muted);
  y += 31;
  ledgerRow(ctx, '◆ Ember shards', `${world.shardsFound} / ${world.shardsTotal}`, y, PALETTE.ember);
  y += 31;
  ledgerRow(ctx, '⏱ Par for ★★', formatTime(world.recipe.par), y);
  y += 31;
  ledgerRow(ctx, '👣 Shortest route', `${world.solutionSteps} steps`, y);
  y += 31;
  ledgerRow(ctx, '✦ Best total', best > 0 ? String(best) : '—', y, PALETTE.lantern);
  y += 30;
  // Lanterns lit so far: one per vault, stars beneath.
  text(ctx, 'Lanterns lit', PANEL.x + 22, y, 16, PALETTE.muted, 'left', FONT_UI, 700);
  for (let i = 0; i < LEVELS.length; i += 1) {
    const x = PANEL.x + 128 + i * 24;
    const lit = world.starsEarned[i] > 0;
    text(ctx, lit ? '🏮' : '·', x, y, lit ? 17 : 22, lit ? PALETTE.lantern : PALETTE.starOff, 'center', FONT_UI, 700);
  }
}

function drawButtons(ctx, world, muted, mouse) {
  for (const button of buttonsFor(world, muted)) {
    const hover = mouse.x >= button.x && mouse.x <= button.x + button.width
      && mouse.y >= button.y && mouse.y <= button.y + button.height;
    roundedRect(ctx, button.x, button.y, button.width, button.height, 12);
    ctx.fillStyle = hover ? '#1d4d6e' : '#14344c';
    ctx.fill();
    ctx.strokeStyle = hover ? PALETTE.lantern : PALETTE.panelEdge;
    ctx.lineWidth = hover ? 2.5 : 1.5;
    ctx.stroke();
    text(ctx, button.label, button.x + button.width / 2, button.y + button.height / 2,
      button.height > 48 ? 22 : 18, PALETTE.ink, 'center', FONT_UI, 800);
  }
}

function overlayCard(ctx, title, titleColour) {
  ctx.fillStyle = 'rgba(4,12,20,0.72)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  roundedRect(ctx, STAGE.width / 2 - 400, 108, 800, 520, 24);
  const fill = ctx.createLinearGradient(0, 108, 0, 628);
  fill.addColorStop(0, '#12304a');
  fill.addColorStop(1, '#0a1f33');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, title, STAGE.width / 2, 168, 46, titleColour || PALETTE.lantern, 'center', FONT, 700);
}

function starRow(ctx, stars, y, size) {
  for (let i = 0; i < 3; i += 1) {
    text(ctx, i < stars ? '★' : '☆', STAGE.width / 2 + (i - 1) * (size + 18), y, size,
      i < stars ? PALETTE.star : PALETTE.starOff, 'center', FONT_UI, 700);
  }
}

function drawTitle(ctx, world) {
  overlayCard(ctx, 'THE NINTH LANTERN');
  const lines = [
    'Nine lanterns burned in the vaults beneath the harbour.',
    'Eight have drowned. Yours is the ninth — carry it out.',
    '',
    '🔑  Find the brass key, then reach the EXIT gate it opens.',
    '◆  Ember shards hide in dead ends: +50 each, and ★★★ needs them all.',
    '🗺  Your lantern fills the map as you explore. The exit beacon always shows.',
    '👁  Wardens patrol — a touch costs a heart and 5 seconds. Three hearts.',
    '',
    'Move: WASD / arrow keys, or click a corridor to walk there.',
    'P pause · R restart · M mute · Enter confirm',
    'Beat par time for ★★. Every vault is bigger, darker, better guarded.',
  ];
  lines.forEach((line, index) => {
    text(ctx, line, STAGE.width / 2, 222 + index * 30, index < 2 ? 20 : 19,
      index < 2 ? PALETTE.ink : PALETTE.muted, 'center', index < 2 ? FONT : FONT_UI, 600);
  });
}

function drawClear(ctx, world) {
  overlayCard(ctx, `VAULT ${world.levelIndex + 1} ESCAPED`, PALETTE.exit);
  starRow(ctx, world.stars, 248, 64);
  const rows = [
    ['Time', `${formatTime(world.time)}   (par ${formatTime(world.recipe.par)})`],
    ['Steps taken', `${world.steps}   (shortest ${world.solutionSteps})`],
    ['Ember shards', `${world.shardsFound} / ${world.shardsTotal}`],
    ['Hearts kept', `${world.hearts} / ${PLAYER.hearts}`],
    ['Clear bonus', `+${world.clearBonus}`],
    ['Vault score', String(world.score)],
    ['Total score', String(world.totalScore)],
  ];
  rows.forEach(([label, value], index) => {
    const y = 308 + index * 34;
    text(ctx, label, STAGE.width / 2 - 220, y, 20, PALETTE.muted, 'left', FONT_UI, 600);
    text(ctx, value, STAGE.width / 2 + 220, y, 21, PALETTE.ink, 'right', FONT_UI, 800);
  });
}

function drawCaught(ctx, world) {
  overlayCard(ctx, 'THE LANTERN GOES OUT', PALETTE.warden);
  text(ctx, 'The wardens close their hands around the light.', STAGE.width / 2, 250, 22, PALETTE.ink, 'center', FONT, 600);
  text(ctx, `Vault ${world.levelIndex + 1} — ${world.recipe.name}`, STAGE.width / 2, 300, 20, PALETTE.muted, 'center', FONT_UI, 600);
  text(ctx, `Survived ${formatTime(world.time)} · ${world.steps} steps · ${world.shardsFound}/${world.shardsTotal} shards`,
    STAGE.width / 2, 340, 20, PALETTE.ink, 'center', FONT_UI, 700);
  text(ctx, 'The same vault waits, exactly as it was. Learn its turns.', STAGE.width / 2, 392, 19, PALETTE.muted, 'center', FONT_UI, 600);
  starRow(ctx, 0, 462, 48);
}

function drawWin(ctx, world, best) {
  overlayCard(ctx, 'ALL NINE LANTERNS LIT', PALETTE.exit);
  const totalStars = world.starsEarned.reduce((sum, stars) => sum + stars, 0);
  text(ctx, '🏮 🏮 🏮 🏮 🏮 🏮 🏮 🏮 🏮', STAGE.width / 2, 226, 30, PALETTE.lantern, 'center', FONT_UI, 700);
  const rows = [
    ['Total score', String(world.totalScore)],
    ['Best total', String(Math.max(best, world.totalScore))],
    ['Stars earned', `${totalStars} / ${LEVELS.length * 3}`],
    ['Ember shards', String(world.totalShards)],
    ['Total steps', String(world.totalSteps)],
    ['Total time', formatTime(world.totalTime)],
  ];
  rows.forEach(([label, value], index) => {
    const y = 282 + index * 38;
    text(ctx, label, STAGE.width / 2 - 220, y, 21, PALETTE.muted, 'left', FONT_UI, 600);
    text(ctx, value, STAGE.width / 2 + 220, y, 22, PALETTE.ink, 'right', FONT_UI, 800);
  });
  text(ctx, 'The harbour lights answer yours, one by one.', STAGE.width / 2, 532, 20, PALETTE.muted, 'center', FONT, 600);
}

function drawPaused(ctx) {
  overlayCard(ctx, 'PAUSED');
  text(ctx, 'The water holds its breath.', STAGE.width / 2, 280, 22, PALETTE.ink, 'center', FONT, 600);
  text(ctx, 'WASD / arrows or click to move · P resume · R restart · M mute',
    STAGE.width / 2, 340, 19, PALETTE.muted, 'center', FONT_UI, 600);
}

/**
 * Draw one whole frame. `view` carries {now, particles, hoverCell, muted, mouse, best}.
 */
export function render(ctx, world, view) {
  const backdrop = ctx.createRadialGradient(
    STAGE.width / 2, STAGE.height / 2, 120, STAGE.width / 2, STAGE.height / 2, 900,
  );
  backdrop.addColorStop(0, PALETTE.deep);
  backdrop.addColorStop(1, PALETTE.abyss);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Drifting motes in the floodwater dark.
  ctx.fillStyle = 'rgba(147,184,204,0.35)';
  for (let i = 0; i < 46; i += 1) {
    const x = ((i * 173 + view.now * (6 + (i % 5) * 2)) % STAGE.width);
    const y = (i * 97 + Math.sin(view.now * 0.6 + i) * 12 + STAGE.height) % STAGE.height;
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawTopBar(ctx, world);
  drawPanel(ctx, world, view.best);
  drawMaze(ctx, world, view.now, view.particles, view.hoverCell);
  drawLedger(ctx, world, view.best, view.now);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_CLEAR) drawClear(ctx, world);
  else if (world.screen === SCREEN_CAUGHT) drawCaught(ctx, world);
  else if (world.screen === SCREEN_WIN) drawWin(ctx, world, view.best);
  else if (world.screen === SCREEN_PAUSED) drawPaused(ctx);
  drawButtons(ctx, world, view.muted, view.mouse);
  // Controls reminder under the panel buttons during play.
  if (world.screen === SCREEN_PLAY) {
    text(ctx, 'WASD / arrows / click corridor · P pause · R restart · M mute',
      MAZE_BOX.x + MAZE_BOX.width / 2, STAGE.height - 12, 15, PALETTE.muted, 'center', FONT_UI, 600);
  }
}
