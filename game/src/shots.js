/* shots.js — deterministic screenshot states (?shot=start|play|discover|end&seed=N).
   The hook sets game state directly; it never simulates play to reach the state.
   Same parameters always give the same frame: starfield is seeded, animations are
   frozen at exactly 2.0 s after load, and no random flicker runs in shot mode. */

function freezeFrame(state) {
  state.frozen = true;
  state.animT = 2.0;
}

function applyShot(name, seed) {
  seed = seed || 7;
  if (name === 'start') return shotStart(seed);
  if (name === 'play') return shotPlay(seed);
  if (name === 'discover') return shotDiscover(seed);
  if (name === 'end') return shotEnd(seed);
  return null;
}

/* Shot 1 — COVER: title over a living game. Ship in orbit over Mirell, course
   plotted to Keth, HUD at start values, single opening log entry. */
function shotStart(seed) {
  const s = createGame(seed);
  s.mode = 'title';
  const mirell = worldById(s, 'mirell');
  const keth = worldById(s, 'keth');
  s.ship.x = mirell.x - 180; s.ship.y = mirell.y - 130;
  s.ship.angle = -0.9;
  s.course = { tx: keth.x, ty: keth.y, targetId: 'keth', targetName: 'Keth', cost: 4 };
  s.cam.x = s.ship.x; s.cam.y = s.ship.y;
  addLog(s, 'We woke above Mirell. The vault is warm. Seven shores to find.');
  freezeFrame(s);
  return s;
}

/* Shot 2 — MID-PLAY: mid-course toward Brindle, scan at 62%, HUD mid-run. */
function shotPlay(seed) {
  const s = createGame(seed);
  s.mode = 'playing';
  s.fuel = 71; s.hull = 88; s.credits = 126; s.sol = 5;
  s.cargo.kelp = 1; s.cargo.glass = 4;
  s.creditsEarned = 126 - 40 + 20; s.samplesGathered = 5; s.data = 15;
  const mirell = worldById(s, 'mirell');
  const keth = worldById(s, 'keth');
  const ostra = worldById(s, 'ostra');
  const brindle = worldById(s, 'brindle');
  mirell.state = 'sampled'; keth.state = 'sampled'; ostra.state = 'charted';
  /* Ship between Ostra and Brindle, engine lit, course plotted. */
  s.ship.x = (ostra.x + brindle.x) / 2; s.ship.y = (ostra.y + brindle.y) / 2;
  s.ship.angle = angleTo(s.ship.x, s.ship.y, brindle.x, brindle.y);
  s.ship.thrusting = true;
  s.ship.vx = Math.cos(s.ship.angle) * 120; s.ship.vy = Math.sin(s.ship.angle) * 120;
  s.course = { tx: brindle.x, ty: brindle.y, targetId: 'brindle', targetName: 'Brindle', cost: 6 };
  s.scanTarget = brindle; s.scanProgress = 0.62;
  /* Two asteroids drifting near the course line. */
  s.asteroids[0].x = s.ship.x + 120; s.asteroids[0].y = s.ship.y - 90;
  s.asteroids[1].x = s.ship.x + 260; s.asteroids[1].y = s.ship.y + 110;
  TRAIL = [];
  for (let i = 0; i < 24; i++) {
    TRAIL.push({ x: s.ship.x - Math.cos(s.ship.angle) * i * 9, y: s.ship.y - Math.sin(s.ship.angle) * i * 9 });
  }
  s.cam.x = s.ship.x; s.cam.y = s.ship.y;
  addLog(s, 'Charted Keth. A dune sea that sings… +20 cr.', 3);
  addLog(s, 'Sold 3 Brine Kelp at Havenlight. +18 cr.', 3);
  addLog(s, 'Landed on Keth. The dunes sing. 4 glass aboard.', 4);
  addLog(s, 'Clipped a rock near Brindle. Hull 88. The vault holds.', 4);
  addLog(s, 'Charted Ostra. The ice sings under the keel. +20 cr.', 5);
  freezeFrame(s);
  return s;
}

/* Shot 3 — DISCOVERY: rover on Mirell at the third flag, sampling at 62%. */
function shotDiscover(seed) {
  const s = createGame(seed);
  s.fuel = 64; s.hull = 88; s.credits = 126; s.sol = 5;
  s.cargo.kelp = 2; s.cargo.glass = 4; s.cargo.ice = 1;
  s.creditsEarned = 106; s.samplesGathered = 7; s.data = 10;
  const mirell = worldById(s, 'mirell');
  const keth = worldById(s, 'keth');
  mirell.state = 'sampled'; keth.state = 'sampled';
  landRover(s, mirell);
  s.log.shift(); /* drop the landing line landRover wrote; the shot's own lines follow */
  const sf = s.surface;
  sf.flags[0].done = true; sf.flags[1].done = true;
  sf.roverX = sf.flags[2].x - 8;
  sf.sampleFlag = sf.flags[2];
  sf.sampleProgress = 0.62;
  addLog(s, 'Landed on Keth. The dunes sing. 4 glass aboard.', 4);
  addLog(s, 'Landed on Mirell. Kelp in braids, gold at the root.', 5);
  freezeFrame(s);
  return s;
}

/* Shot 4 — VICTORY: docked at Havenlight, tally panel, final log lines. */
function shotEnd(seed) {
  const s = createGame(seed);
  s.fuel = 18; s.hull = 88; s.credits = 214; s.sol = 12;
  s.creditsEarned = 214; s.samplesGathered = 21; s.data = 40;
  s.relic = true; s.nadirSurveyed = true;
  s.contracts.harvest = true; s.contracts.charts = true;
  for (let i = 0; i < s.worlds.length; i++) s.worlds[i].state = 'sampled';
  s.ship.x = s.haven.x + 46; s.ship.y = s.haven.y + 30;
  s.ship.angle = -0.6;
  /* Camera puts Havenlight centre-left, clear of the victory panel. */
  s.cam.x = s.haven.x + 444; s.cam.y = s.haven.y + 89;
  s.mode = 'victory';
  s.victory = { worlds: 7, samples: 21, credits: 214, sols: 12, fuel: 18 };
  addLog(s, 'Scooped Storm Gas from Ysolde. 6 gas aboard.', 9);
  addLog(s, 'Old Charts recovered from Cindral. +80 cr.', 10);
  addLog(s, 'Nadir answered. It is a garden, waiting. +5 data.', 11);
  addLog(s, 'We brought the shores home. The vault opens.', 12);
  freezeFrame(s);
  return s;
}
