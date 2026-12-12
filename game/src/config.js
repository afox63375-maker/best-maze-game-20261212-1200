// The Ninth Lantern: every tuning number, level recipe and colour in one place.
// The playfield is a fixed 1280x720 logical stage; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const STAGE = { width: 1280, height: 720 };

/** Where the maze itself is drawn, and where the side panel (map + ledger) sits. */
export const MAZE_BOX = { x: 28, y: 92, width: 852, height: 600 };
export const PANEL = { x: 904, y: 92, width: 348, height: 600 };
export const TOP_BAR = { x: 28, y: 20, width: 1224, height: 56 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  speed: 6.4, // cells per second
  hearts: 3,
  revealRadius: 2.6, // cells the lantern lights up on the map
  hitPenaltySeconds: 5,
  invulnerableSeconds: 1.6,
};

export const SCORE = {
  shard: 50,
  key: 100,
  gate: 150,
  heartKept: 100,
  parSecondBonus: 8, // per second under par when a level is cleared
  stepCost: 0, // steps are counted and shown, never taxed
};

/**
 * The nine lanterns. Each level is a bigger vault with more wardens on patrol,
 * more ember shards hidden in dead ends, and a tighter par time for three stars.
 * `braid` is the share of extra walls knocked through so a wrong turn can loop
 * back instead of always ending in a dead end.
 */
export const LEVELS = [
  { name: 'The Drowned Door', cols: 17, rows: 13, wardens: 0, shards: 4, braid: 0.10, par: 55 },
  { name: 'Salt and Cinder', cols: 19, rows: 13, wardens: 1, shards: 5, braid: 0.10, par: 65 },
  { name: 'The Bell Shaft', cols: 21, rows: 15, wardens: 1, shards: 6, braid: 0.12, par: 80 },
  { name: 'Gardens of Rust', cols: 23, rows: 17, wardens: 2, shards: 7, braid: 0.12, par: 95 },
  { name: 'The Listening Deep', cols: 25, rows: 17, wardens: 2, shards: 8, braid: 0.14, par: 110 },
  { name: 'Nine Bells Below', cols: 27, rows: 19, wardens: 3, shards: 9, braid: 0.14, par: 125 },
  { name: 'The Warden\'s Stair', cols: 29, rows: 19, wardens: 3, shards: 10, braid: 0.16, par: 140 },
  { name: 'A Sea of Keys', cols: 31, rows: 21, wardens: 4, shards: 11, braid: 0.16, par: 160 },
  { name: 'The Ninth Lantern', cols: 33, rows: 21, wardens: 4, shards: 12, braid: 0.18, par: 185 },
];

export const WARDEN = {
  baseSpeed: 3.1, // cells per second, rising a little each level
  speedPerLevel: 0.16,
  sightCells: 6, // inside this path distance a warden stops patrolling and hunts
  touchCells: 0.46,
};

export const PALETTE = {
  abyss: '#07121e',
  deep: '#0b1d2e',
  panel: '#0e2438',
  panelEdge: '#2b5878',
  floorSeen: '#17384f',
  floorSeenAlt: '#1a3f57',
  floorDark: '#0a1a29',
  wall: '#3f7ea6',
  wallTop: '#79c7e3',
  wallDark: '#17374d',
  ink: '#eaf6ff',
  muted: '#93b8cc',
  lantern: '#ffd166',
  ember: '#ff9f45',
  exit: '#5df2b8',
  exitLocked: '#ffb454',
  warden: '#ff5d73',
  key: '#ffe066',
  heart: '#ff6b81',
  star: '#ffd166',
  starOff: '#33566e',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total score is kept between visits (this browser only). */
export const BEST_KEY = 'the-ninth-lantern.best';
