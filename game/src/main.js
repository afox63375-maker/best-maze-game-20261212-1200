// Boot and game loop for The Ninth Lantern: size the canvas to the window,
// feed keyboard and mouse into the world in fixed steps, turn world events
// into sound and sparks, and draw every frame. With ?shot=<name> it stages a
// deterministic screenshot scene instead and draws one frozen frame.

import { LanternAudio } from './audio.js';
import { BEST_KEY, STAGE, STEP } from './config.js';
import { Input } from './input.js';
import { Particles, buttonsFor, cellAtPoint, render } from './render.js';
import { stageShot } from './shots.js';
import {
  EVENT_BUMP, EVENT_CLEAR, EVENT_GATE, EVENT_HIT, EVENT_KEY, EVENT_SHARD, EVENT_STEP,
  EVENT_WARDEN_NEAR, SCREEN_CAUGHT, SCREEN_CLEAR, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  SCREEN_WIN, World,
} from './world.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261212;
const world = new World(seed);
const audio = new LanternAudio();
const particles = new Particles();

let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY)) || 0;
} catch {
  best = 0;
}

let scale = 1;
let offsetX = 0;
let offsetY = 0;

/** Fit the 1280x720 stage into the window, letterboxed, crisp on retina. */
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  scale = Math.min(canvas.width / STAGE.width, canvas.height / STAGE.height);
  offsetX = (canvas.width - STAGE.width * scale) / 2;
  offsetY = (canvas.height - STAGE.height * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

/** Client (mouse) coordinates to stage coordinates. */
function toStage(clientX, clientY) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return {
    x: (clientX * dpr - offsetX) / scale,
    y: (clientY * dpr - offsetY) / scale,
  };
}

function announce(text) {
  statusLine.textContent = text;
}

function rememberBest() {
  if (world.totalScore > best) {
    best = world.totalScore;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Private browsing may refuse storage; the game plays on regardless.
    }
  }
}

/** Start a fresh run of all nine vaults from the title or win screen. */
function startRun() {
  world.startLevel(0, true);
  world.screen = SCREEN_PLAY;
  world.say('Vault 1 — find the brass key, then the EXIT gate.', 4);
  announce('Vault 1. Find the brass key, then reach the exit gate.');
}

/** Advance to the next vault after a clear card. */
function nextLevel() {
  world.startLevel(world.levelIndex + 1, false);
  world.screen = SCREEN_PLAY;
  world.say(`Vault ${world.levelIndex + 1} — ${world.recipe.name}. Key first, then the gate.`, 4);
  announce(`Vault ${world.levelIndex + 1}: ${world.recipe.name}.`);
}

/** Retry the same vault after being caught or pressing R; totals keep cleared vaults. */
function retryLevel() {
  const keepScore = world.totalScore;
  const keepSteps = world.totalSteps;
  const keepTime = world.totalTime;
  const keepShards = world.totalShards;
  const keepStars = world.starsEarned.slice();
  const level = world.levelIndex;
  world.startLevel(level, false);
  world.totalScore = keepScore;
  world.totalSteps = keepSteps;
  world.totalTime = keepTime;
  world.totalShards = keepShards;
  world.starsEarned = keepStars;
  world.screen = SCREEN_PLAY;
  world.say(`Vault ${level + 1} again — the same turns, a steadier hand.`, 3.6);
}

let helpFromPlay = false;

function confirm() {
  audio.wake();
  audio.click();
  if (world.screen === SCREEN_TITLE && helpFromPlay) {
    // Help was opened mid-run: closing it resumes the same vault, untouched.
    helpFromPlay = false;
    world.screen = SCREEN_PLAY;
  } else if (world.screen === SCREEN_TITLE) startRun();
  else if (world.screen === SCREEN_CLEAR) nextLevel();
  else if (world.screen === SCREEN_CAUGHT) retryLevel();
  else if (world.screen === SCREEN_WIN) startRun();
  else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
}

function onAction(action) {
  if (action === 'confirm') {
    confirm();
    return;
  }
  audio.wake();
  if (action === 'pause') {
    if (world.screen === SCREEN_PLAY) world.screen = SCREEN_PAUSED;
    else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_PLAY;
  } else if (action === 'restart') {
    if (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSED || world.screen === SCREEN_CAUGHT) {
      retryLevel();
    }
  } else if (action === 'mute') {
    audio.setMuted(!audio.muted);
    world.say(audio.muted ? 'Sound off.' : 'Sound on.', 1.6);
  } else if (action === 'help') {
    if (world.screen === SCREEN_PLAY) {
      helpFromPlay = true;
      world.screen = SCREEN_TITLE;
    }
  }
}

function onButton(id) {
  audio.wake();
  audio.click();
  if (id === 'start' || id === 'again') startRun();
  else if (id === 'next') nextLevel();
  else if (id === 'retry') retryLevel();
  else if (id === 'resume') world.screen = SCREEN_PLAY;
  else if (id === 'pause') onAction('pause');
  else if (id === 'restart') retryLevel();
  else if (id === 'mute') onAction('mute');
  else if (id === 'help') onAction('help');
}

const input = new Input(canvas, {
  onAnyGesture: () => audio.wake(),
  onAction,
  onButton,
  toStage,
  cellAt: (x, y) => (world.screen === SCREEN_PLAY ? cellAtPoint(world, x, y) : null),
  buttonAt: (x, y) => {
    for (const button of buttonsFor(world, audio.muted)) {
      if (x >= button.x && x <= button.x + button.width
        && y >= button.y && y <= button.y + button.height) return button.id;
    }
    return null;
  },
  onCell: (x, y) => {
    if (world.screen !== SCREEN_PLAY) return;
    if (x === world.exit.x && y === world.exit.y && !world.hasKey) {
      world.say('The gate is locked. Find the brass key first.');
      audio.bump();
      return;
    }
    if (world.walkTo(x, y)) audio.click();
  },
  onStageClick: () => {
    if (world.screen !== SCREEN_PLAY) confirm();
  },
});

/** Turn one step's event flags into sound, sparks and announcements. */
function react(events) {
  if (events & EVENT_STEP) audio.step();
  if (events & EVENT_BUMP) audio.bump();
  if (events & EVENT_SHARD) {
    audio.shard(world.shardsFound, world.shardsTotal);
    particles.burst(world.player.x, world.player.y, '#ff9f45', 16, 2.6);
  }
  if (events & EVENT_KEY) {
    audio.key();
    particles.burst(world.player.x, world.player.y, '#ffe066', 26, 3.2);
    announce('Brass key found. The exit gate will open now.');
  }
  if (events & EVENT_GATE) {
    audio.gate();
    particles.burst(world.exit.x, world.exit.y, '#5df2b8', 34, 3.6);
  }
  if (events & EVENT_HIT) {
    audio.hit();
    particles.burst(world.player.x, world.player.y, '#ff5d73', 24, 3);
    announce(world.screen === SCREEN_CAUGHT
      ? 'Caught. The lantern goes out.'
      : `Caught. ${world.hearts} hearts remain.`);
  }
  if (events & EVENT_WARDEN_NEAR && Math.random() < 0.06) audio.wardenNear();
  if (events & EVENT_CLEAR) {
    rememberBest();
    if (world.screen === SCREEN_WIN) {
      audio.win();
      announce(`All nine lanterns lit. Total score ${world.totalScore}.`);
    } else {
      audio.clear(world.stars);
      announce(`Vault escaped with ${world.stars} stars. Score ${world.totalScore}.`);
    }
    particles.burst(world.exit.x, world.exit.y, '#ffd166', 40, 4);
  }
}

function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050d16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  const hoverCell = world.screen === SCREEN_PLAY
    ? cellAtPoint(world, input.mouse.x, input.mouse.y)
    : null;
  render(ctx, world, {
    now,
    particles,
    hoverCell,
    muted: audio.muted,
    mouse: input.mouse,
    best,
  });
}

const shotName = params.get('shot');
if (shotName) {
  // Screenshot mode: stage the scene, freeze the clock, draw one honest frame.
  const frozenNow = stageShot(shotName, world);
  world.messageUntil = frozenNow + 999;
  draw(frozenNow);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (timestamp) => {
    const elapsed = Math.min(0.1, (timestamp - last) / 1000);
    last = timestamp;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const events = world.step(STEP, input.wantedDirection());
      if (events) react(events);
      particles.update(STEP);
      accumulator -= STEP;
    }
    draw(world.clock);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

// A handle for local play-testing in the browser console; harmless in play.
window.__lantern = world;
