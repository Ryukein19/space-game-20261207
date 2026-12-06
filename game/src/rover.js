/* rover.js — the surface view: terrain per world, rover driving, sampling, land/launch. */

/* Land the rover on a solid world. The view crossfades from space to surface. */
function landRover(state, world) {
  if (!world || !world.solid) return false;
  if (world.id === 'cindral' && world.state === 'uncharted') {
    addLog(state, 'Cindral is uncharted — scan it first, so we know where the beacon stands.');
    return false;
  }
  const flagXs = [330, 600, 870];
  state.surface = {
    worldId: world.id,
    world: world,
    roverX: 120, roverVx: 0, facing: 1,
    flags: world.sites.map(function (label, i) {
      return { x: flagXs[i], label: label, done: false, yield: world.siteYields[i] || 0 };
    }),
    sampleProgress: 0, sampleFlag: null,
    heatTimer: 0, terrainSeed: state.seed * 31 + world.radius
  };
  state.mode = 'surface';
  state.course = null;
  addLog(state, 'Landed on ' + world.name + '. ' + surfaceLandingLine(world));
  playBlip(480, 0.15);
  return true;
}

function surfaceLandingLine(world) {
  const lines = {
    mirell: 'The kelp grows in braids, gold at the root.',
    keth: 'The dunes sing under the wheels.',
    brindle: 'Heat shimmers off the lava flats. We work fast.',
    ostra: 'The ice is white to the horizon, blue at the cracks.',
    cindral: 'Broken towers lean over us. The beacon blinks.'
  };
  return lines[world.id] || 'The shore is strange and quiet.';
}

/* Launch back to orbit. */
function launchRover(state) {
  if (!state.surface) return;
  const world = state.surface.world;
  state.surface = null;
  state.mode = 'playing';
  state.ship.x = world.x + world.radius + 60;
  state.ship.y = world.y - 40;
  state.ship.vx = 0; state.ship.vy = 0;
  addLog(state, 'Launched from ' + world.name + '. Back among the stars.');
  playBlip(520, 0.12);
}

/* Drive the rover, sample at a flag, mind Brindle's heat. */
function stepRover(state, dt) {
  const sf = state.surface;
  if (!sf) return;
  const keys = state.keys;
  const left = keys['KeyA'] || keys['ArrowLeft'];
  const right = keys['KeyD'] || keys['ArrowRight'];
  if (left) { sf.roverVx = -130; sf.facing = -1; }
  else if (right) { sf.roverVx = 130; sf.facing = 1; }
  else sf.roverVx = 0;
  sf.roverX = clamp(sf.roverX + sf.roverVx * dt, 60, 940);

  /* Brindle heat: more than 30 s on the surface costs 4 hull. */
  if (sf.worldId === 'brindle') {
    sf.heatTimer += dt;
    if (sf.heatTimer >= 30) {
      sf.heatTimer = 0;
      state.hull = Math.max(0, state.hull - 4);
      addLog(state, 'Brindle’s heat bites the hull. -4 hull. We should not linger.');
      checkDefeat(state);
    }
  }

  /* Sampling: hold E at an unsampled flag. */
  const sampling = keys['KeyE'] || state.scanHeld;
  let near = null;
  for (let i = 0; i < sf.flags.length; i++) {
    if (!sf.flags[i].done && Math.abs(sf.roverX - sf.flags[i].x) < 46) { near = sf.flags[i]; break; }
  }
  sf.sampleFlag = near;
  if (sampling && near) {
    sf.sampleProgress += dt / SAMPLE_TIME;
    if (sf.sampleProgress >= 1) {
      sf.sampleProgress = 0;
      sampleSite(state, near);
    }
  } else {
    sf.sampleProgress = 0;
  }
}

/* Take one sample site's yield. Costs 1 fuel per sample; cargo-capped. */
function sampleSite(state, flag) {
  const sf = state.surface;
  const world = sf.world;
  if (cargoCount(state) >= MAX_CARGO) {
    addLog(state, 'The hold is full — 12 of 12. Sell or refine before sampling more.');
    return;
  }
  flag.done = true;
  state.fuel = Math.max(0, state.fuel - 1);
  if (world.id === 'cindral' && flag.yield === 1 && flag.label === 'Beacon ruin') {
    state.relic = true;
    world.state = 'sampled';
    addLog(state, 'Old Charts recovered from Cindral. They name the hollow. Bring them home.');
    playBlip(880, 0.25);
    checkVictory(state);
    return;
  }
  const n = flag.yield;
  if (n > 0) {
    const key = world.resource;
    const room = MAX_CARGO - cargoCount(state);
    const take = Math.min(n, room);
    state.cargo[key] += take;
    state.samplesGathered += take;
    world.state = 'sampled';
    addLog(state, 'Sampled ' + flag.label + ' on ' + world.name + '. ' + take + ' ' +
      RESOURCE_NAMES[key] + ' aboard.');
    playBlip(700, 0.12);
  }
  checkDefeat(state);
}

/* Terrain silhouette for a world: smooth hills from a seeded curve. */
function terrainHeightAt(worldId, seed, x) {
  const r = mulberry32(seed + Math.floor(x / 40));
  const base = 540 + Math.sin(x * 0.006 + seed) * 26 + Math.sin(x * 0.017 + seed * 2) * 14;
  return base + (r() - 0.5) * 8;
}
