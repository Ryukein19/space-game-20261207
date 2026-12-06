/* config.js — FARSHORE constants, tuning numbers, seeded random, game state. */

const VIEW_W = 1280;
const VIEW_H = 720;
const MAP_W = 2000;
const MAP_H = 1400;
const LEAGUE_PX = 60;          /* 1 league of travel = 60 map pixels */
const SOL_SECONDS = 45;        /* one Sol passes per 45 s of play */
const SEASON_SOLS = 14;
const MAX_CARGO = 12;
const SCAN_TIME = 3;           /* seconds to chart a world */
const SCAN_TIME_UPGRADED = 2;
const SAMPLE_TIME = 2;         /* seconds per rover sample */
const SCOOP_TIME = 4;          /* seconds to scoop Storm Gas at Ysolde */
const SURVEY_TIME = 6;         /* seconds to survey Nadir */
const REFINE_TIME = 3;         /* seconds: 2 ice -> 5 fuel */
const ORE_REPAIR_TIME = 3;     /* seconds: 1 ore -> +10 hull */

const PALETTE = {
  space0: '#140f1e', space1: '#1d1426', panel: 'rgba(24,17,34,0.88)',
  panelBorder: 'rgba(232,179,75,0.35)', amber: '#e8b34b', amberDim: '#b98a3a',
  teal: '#5fc9b8', tealDim: '#3d8a7e', rose: '#d96a6a', ink: '#f2ead9',
  muted: '#b9ac93', faint: '#8a7d68', gold: '#f5c95e'
};

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
const FONT_MONO = '"Courier New", ui-monospace, monospace';

/* The seven shores. orbit = distance from Solenne in map px; angle in radians. */
const WORLD_DEFS = [
  { id: 'mirell',  name: 'Mirell',  type: 'ocean world', flavour: 'The drowned homeworld; only its mountain chapels break the water now.',
    colors: ['#2e7f8a', '#3fae8f', '#1d5a6e'], radius: 88, orbit: 190, angle: -0.6,
    resource: 'kelp', resourceName: 'Brine Kelp', siteYields: [1, 1, 1], solid: true,
    story: 'Charted Mirell. The chapels still stand above the water, gold at dusk.',
    sites: ['Kelp bed', 'Tide pool', 'Chapel shore'] },
  { id: 'keth',    name: 'Keth',    type: 'dune sea', flavour: 'A dune sea that sings when the wind crosses it; glass dunes, no water.',
    colors: ['#c98f3d', '#e8b34b', '#8a5f22'], radius: 70, orbit: 310, angle: 0.7,
    resource: 'glass', resourceName: 'Singing Glass', siteYields: [2, 1, 1], solid: true,
    story: 'Charted Keth. The dunes hum under the wind like a low choir.',
    sites: ['Glass flat', 'Singing ridge', 'Dune hollow'] },
  { id: 'brindle', name: 'Brindle', type: 'volcanic world', flavour: 'A young volcanic world, still cooling; rivers of slow fire.',
    colors: ['#3a3230', '#d96a3a', '#1f1a18'], radius: 78, orbit: 430, angle: 2.1,
    resource: 'basalt', resourceName: 'Ember Basalt', siteYields: [1, 1, 1], solid: true,
    story: 'Charted Brindle. Slow fire runs under the ash. We tread lightly.',
    sites: ['Vent field', 'Ash plain', 'Lava shelf'] },
  { id: 'ostra',   name: 'Ostra',   type: 'ice world', flavour: 'A locked ice world; its ocean sleeps under a mile of white.',
    colors: ['#cfe4ef', '#8fb8d4', '#eef6fa'], radius: 74, orbit: 550, angle: 3.4,
    resource: 'ice', resourceName: 'Deep Ice', siteYields: [2, 1, 1], solid: true,
    story: 'Charted Ostra. The ice sings under the keel, a thin high note.',
    sites: ['Pressure ridge', 'Blue crack', 'Snow field'] },
  { id: 'ysolde',  name: 'Ysolde',  type: 'gas giant', flavour: 'A banded gas giant with a storm eye the colour of rust.',
    colors: ['#e8d9b0', '#b45a3a', '#d9b078'], radius: 128, orbit: 660, angle: 4.6,
    resource: 'gas', resourceName: 'Storm Gas', siteYields: [], solid: false,
    story: 'Charted Ysolde. The storm eye watches us round, rust-red and patient.',
    sites: [] },
  { id: 'cindral', name: 'Cindral', type: 'ruined world', flavour: 'A ruined world of broken towers; someone charted it once and never came back.',
    colors: ['#7a8a6a', '#5a6a52', '#3d4a38'], radius: 68, orbit: 770, angle: 5.5,
    resource: 'relic', resourceName: 'Old Charts', siteYields: [0, 0, 1], solid: true,
    story: 'Charted Cindral. Broken towers, and a beacon still blinking for no one.',
    sites: ['Tower field', 'Broken gate', 'Beacon ruin'] },
  { id: 'nadir',   name: 'Nadir',   type: 'listening hollow', flavour: 'Not a planet but a listening hollow — a silent anomaly that answers in echoes.',
    colors: ['#6a4a9a', '#3a2a5e', '#241a3a'], radius: 62, orbit: 880, angle: 1.5,
    resource: 'data', resourceName: 'Echo Data', siteYields: [], solid: false,
    story: 'Charted Nadir. It answered. It is not a voice. It is a garden, waiting.',
    sites: [] }
];

const SELL_PRICES = { kelp: 6, glass: 9, basalt: 8, ice: 5, gas: 7 };
const RESOURCE_NAMES = { kelp: 'Brine Kelp', glass: 'Singing Glass', basalt: 'Ember Basalt',
  ice: 'Deep Ice', gas: 'Storm Gas', relic: 'Old Charts', data: 'Echo Data' };
const UPGRADES = [
  { id: 'scanner', name: 'Long-Range Scanner', cost: 50, desc: 'Scan range +50%, scan time 3s to 2s' },
  { id: 'hull', name: 'Reinforced Hull', cost: 60, desc: 'Hull max 100 to 130, rock damage 6 to 3' },
  { id: 'drive', name: 'Efficient Drive', cost: 70, desc: 'Autopilot leg cost -1 fuel (min 1)' }
];
const CONTRACTS = [
  { id: 'harvest', name: 'First Harvest', need: 'Bring 6 Brine Kelp to Havenlight', short: 'bring 6 kelp home', pay: 60 },
  { id: 'charts', name: 'The Old Charts', need: 'Recover the Old Charts from Cindral', short: 'bring the Charts home', pay: 80 }
];

/* --- tiny helpers ------------------------------------------------------ */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

/* Deterministic seeded random (mulberry32). Same seed, same stars. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* --- fresh game state --------------------------------------------------- */
let G = null;

function createGame(seed) {
  const rng = mulberry32(seed || 7);
  const state = {
    seed: seed || 7, rng,
    mode: 'title',            /* title | playing | surface | trade | paused | help | victory | defeat */
    prevMode: 'playing',
    time: 0, animT: 0, frozen: false,
    sol: 1, solTimer: 0,
    fuel: 100, fuelMax: 100, hull: 100, hullMax: 100,
    credits: 40, creditsEarned: 0, data: 0,
    cargo: { kelp: 0, glass: 0, basalt: 0, ice: 0, gas: 0 },
    relic: false, nadirSurveyed: false,
    samplesGathered: 0,
    upgrades: { scanner: false, hull: false, drive: false },
    contracts: { harvest: false, charts: false },
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, boosting: false },
    course: null,             /* { tx, ty, targetId, targetName, cost } */
    scanTarget: null, scanProgress: 0,
    action: null,             /* timed action { kind, label, t, dur, onDone } */
    worlds: [], haven: null, solenne: { x: 1000, y: 700 },
    asteroids: [], gusts: [],
    stars: [], nebulae: [],
    log: [],
    surface: null,            /* { worldId, roverX, roverVx, flags:[{x,label,done}], sampleProgress, heatTimer } */
    minimapZoom: 1, muted: false,
    defeatKind: null,         /* 'adrift' | 'broken' */
    victory: null,
    cam: { x: 1000, y: 700, zoom: 0.9 },
    zoom: 0.9,
    mouse: { x: 0, y: 0 },
    keys: {},
    prompt: '',
    tradeSel: 0,
    helpFrom: 'playing'
  };
  G = state;
  buildSystem(state);
  return state;
}
