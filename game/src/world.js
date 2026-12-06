/* world.js — the Meridian Deep: system layout, world states, charting. */

function buildSystem(state) {
  const rng = state.rng;
  /* Worlds on their orbits around Solenne, seeded jitter on the angle. */
  state.worlds = WORLD_DEFS.map(function (def) {
    const jitter = (rng() - 0.5) * 0.22;
    const ang = def.angle + jitter;
    return {
      id: def.id, name: def.name, type: def.type, flavour: def.flavour,
      colors: def.colors, radius: def.radius, solid: def.solid,
      resource: def.resource, resourceName: def.resourceName,
      siteYields: def.siteYields.slice(), story: def.story, sites: def.sites.slice(),
      x: state.solenne.x + Math.cos(ang) * def.orbit,
      y: state.solenne.y + Math.sin(ang) * def.orbit * 0.72,
      orbit: def.orbit, angle: ang,
      state: 'uncharted',        /* uncharted | charted | sampled */
      bandPhase: rng() * Math.PI * 2
    };
  });
  /* Havenlight Station: parked above Mirell, in close orbit. */
  const mirell = worldById(state, 'mirell');
  state.haven = { x: mirell.x + 150, y: mirell.y - 90, name: 'Havenlight Station' };
  /* Ship starts docked beside Havenlight. */
  state.ship.x = state.haven.x + 46;
  state.ship.y = state.haven.y + 30;
  state.ship.angle = -0.6;
  /* Starfield: ~220 stars in three parallax layers, seeded. */
  state.stars = [];
  for (let i = 0; i < 220; i++) {
    state.stars.push({
      x: rng() * MAP_W, y: rng() * MAP_H,
      r: rng() < 0.7 ? 1 : (rng() < 0.8 ? 1.6 : 2.4),
      layer: rng() < 0.45 ? 0.3 : (rng() < 0.6 ? 0.6 : 1.0),
      tw: rng() * Math.PI * 2, bright: rng() < 0.06
    });
  }
  /* Warm nebula washes so no frame is ever empty black. */
  state.nebulae = [];
  const nebColors = ['232,179,75', '217,106,106', '95,201,184', '232,150,90', '180,120,200'];
  for (let i = 0; i < 5; i++) {
    state.nebulae.push({
      x: 250 + rng() * (MAP_W - 500), y: 200 + rng() * (MAP_H - 400),
      r: 420 + rng() * 320, color: nebColors[i % nebColors.length], a: 0.05 + rng() * 0.04
    });
  }
  /* Asteroid drifts: slow grey rocks, a visible hazard. */
  state.asteroids = [];
  for (let i = 0; i < 10; i++) {
    state.asteroids.push({
      x: 300 + rng() * (MAP_W - 600), y: 200 + rng() * (MAP_H - 400),
      vx: (rng() - 0.5) * 14, vy: (rng() - 0.5) * 14,
      r: 10 + rng() * 14, rot: rng() * Math.PI * 2, vr: (rng() - 0.5) * 0.4,
      hitCooldown: 0
    });
  }
  /* Solar wind gusts near Solenne: drawn streaks that push the ship. */
  state.gusts = [];
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    state.gusts.push({ x: state.solenne.x + Math.cos(a) * 240, y: state.solenne.y + Math.sin(a) * 240,
      angle: a, len: 60 + rng() * 50, phase: rng() * Math.PI * 2 });
  }
}

function worldById(state, id) {
  for (let i = 0; i < state.worlds.length; i++) if (state.worlds[i].id === id) return state.worlds[i];
  return null;
}

function chartedCount(state) {
  let n = 0;
  for (let i = 0; i < state.worlds.length; i++) if (state.worlds[i].state !== 'uncharted') n++;
  return n;
}

function sampledCount(state) {
  let n = 0;
  for (let i = 0; i < state.worlds.length; i++) if (state.worlds[i].state === 'sampled') n++;
  return n;
}

function nearestWorld(state, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (let i = 0; i < state.worlds.length; i++) {
    const w = state.worlds[i];
    const d = dist(x, y, w.x, w.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

function nearestBody(state, x, y) {
  /* Nearest world or Havenlight, for course plotting and prompts. */
  let best = null, bestD = 1e9, kind = null;
  for (let i = 0; i < state.worlds.length; i++) {
    const w = state.worlds[i];
    const d = dist(x, y, w.x, w.y) - w.radius;
    if (d < bestD) { bestD = d; best = w; kind = 'world'; }
  }
  const hd = dist(x, y, state.haven.x, state.haven.y) - 30;
  if (hd < bestD) { bestD = hd; best = state.haven; kind = 'haven'; }
  return { body: best, kind: kind, edge: bestD };
}

function scanRange(state) {
  return state.upgrades.scanner ? 390 : 260;
}

function scanTime(state) {
  return state.upgrades.scanner ? SCAN_TIME_UPGRADED : SCAN_TIME;
}

/* Chart a world after a completed scan. Pays +20 cr / +5 data on first scan. */
function chartWorld(state, world) {
  if (!world) return;
  const first = world.state === 'uncharted';
  world.state = 'charted';
  if (first) {
    state.credits += 20; state.creditsEarned += 20; state.data += 5;
    addLog(state, world.story + ' +20 cr, +5 data.');
  } else {
    state.data += 2;
    addLog(state, 'Scanned ' + world.name + ' again. +2 data.');
  }
  playBlip(660, 0.12);
}

/* Survey Nadir from a distance. Requires the Old Charts. */
function surveyNadir(state) {
  const nadir = worldById(state, 'nadir');
  if (!state.relic) { addLog(state, 'Nadir will not answer. The Old Charts name the hollow — find them on Cindral.'); return; }
  if (state.nadirSurveyed) return;
  state.nadirSurveyed = true;
  state.data += 5;
  nadir.state = 'sampled';
  addLog(state, 'Nadir answered. It is not a voice. It is a garden, waiting. Echo Data +5.');
  playBlip(880, 0.2);
  checkVictory(state);
}

/* Scoop Storm Gas from Ysolde's cloud band. */
function scoopGas(state) {
  const ysolde = worldById(state, 'ysolde');
  if (cargoCount(state) + 6 > MAX_CARGO) {
    addLog(state, 'The hold is too full for a gas scoop — sell or refine first.');
    return;
  }
  state.cargo.gas += 6;
  state.samplesGathered += 6;
  state.fuel = Math.max(0, state.fuel - 1);
  ysolde.state = 'sampled';
  addLog(state, 'Scooped Storm Gas from Ysolde. 6 gas aboard.');
  playBlip(520, 0.15);
}
