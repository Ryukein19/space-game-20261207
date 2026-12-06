/* main.js — boot, game loop, state machine, query-param shot hook, self-test. */

window.addEventListener('error', function (e) {
  const el = document.getElementById('err');
  if (el) el.textContent += (e.message || 'error') + ' @ ' + (e.filename || '') + ':' + (e.lineno || '') + '; ';
});

let canvas = null;
let ctx = null;
let lastT = 0;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}

function tickAction(state, dt) {
  if (!state.action) return;
  const a = state.action;
  a.t += dt;
  if (a.t >= a.dur) {
    state.action = null;
    a.onDone(state);
  }
}

function stepSolClock(state, dt) {
  state.solTimer += dt;
  if (state.solTimer >= SOL_SECONDS) {
    state.solTimer -= SOL_SECONDS;
    state.sol += 1;
    if (state.sol === SEASON_SOLS + 1) {
      addLog(state, 'Sol ' + state.sol + ' — the season has ended. Fuel prices double now, but the shores are still there.');
    }
  }
}

function update(state, dt) {
  if (state.frozen) return;
  state.animT += dt;
  state.time += dt;
  if (state.mode === 'playing') {
    stepSolClock(state, dt);
    stepShip(state, dt);
    tickAction(state, dt);
    /* Trail: keep the last ~24 ship positions for the dashed wake. */
    TRAIL.unshift({ x: state.ship.x, y: state.ship.y });
    if (TRAIL.length > 24) TRAIL.length = 24;
  } else if (state.mode === 'surface') {
    stepSolClock(state, dt);
    stepRover(state, dt);
    tickAction(state, dt);
  }
  updateCamera(state);
}

function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  update(G, dt);
  drawGame(ctx, G);
  requestAnimationFrame(frame);
}

function boot() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = parseInt(params.get('seed') || '7', 10) || 7;
  const shot = params.get('shot');
  if (shot) {
    applyShot(shot, seed);
  } else {
    createGame(seed);
    G.mode = 'title';
    addLog(G, 'We woke above Mirell. The vault is warm. Seven shores to find.');
  }
  bindInput();
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  if (params.get('selftest') === '1') {
    runSelfTest();
    return;
  }
  requestAnimationFrame(frame);
}

/* Headless play-through check (?selftest=1): drives the real systems and
   writes PASS/FAIL lines into #selftest for the test harness to read. */
function runSelfTest() {
  const out = [];
  function check(name, ok, detail) {
    out.push((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
  }
  function frames(n, dt) { for (let i = 0; i < n; i++) update(G, dt || 1 / 60); }

  createGame(7);
  G.mode = 'playing';
  addLog(G, 'We woke above Mirell. The vault is warm. Seven shores to find.');
  const x0 = G.ship.x, y0 = G.ship.y;
  G.keys['KeyW'] = true;
  frames(120);
  G.keys['KeyW'] = false;
  check('thrust-moves-ship', dist(x0, y0, G.ship.x, G.ship.y) > 20,
    'moved ' + Math.round(dist(x0, y0, G.ship.x, G.ship.y)) + 'px');

  const fuelBefore = G.fuel;
  const keth = worldById(G, 'keth');
  const okCourse = plotCourseTo(G, keth.x, keth.y, 'keth', 'Keth');
  check('autopilot-costs-fuel', okCourse && G.fuel < fuelBefore,
    'fuel ' + fuelBefore + ' -> ' + Math.round(G.fuel));
  G.course = null;

  G.ship.x = keth.x + 120; G.ship.y = keth.y + 40; G.ship.vx = 0; G.ship.vy = 0;
  G.keys['KeyE'] = true;
  frames(200);
  G.keys['KeyE'] = false;
  check('scan-charts-world', keth.state === 'charted', 'state=' + keth.state + ' credits=' + G.credits);
  check('log-records-scan', G.log.length >= 2, 'entries=' + G.log.length);

  const landed = landRover(G, keth);
  check('land-rover', landed && G.mode === 'surface', 'mode=' + G.mode);
  G.surface.roverX = G.surface.flags[0].x;
  G.keys['KeyE'] = true;
  frames(140);
  G.keys['KeyE'] = false;
  check('rover-sample-yields-glass', G.cargo.glass > 0, 'glass=' + G.cargo.glass);
  check('sample-costs-fuel', G.fuel < 100, 'fuel=' + Math.round(G.fuel));
  launchRover(G);
  check('launch-returns-to-orbit', G.mode === 'playing', 'mode=' + G.mode);

  G.cargo.ice = 2;
  const fuelPreRefine = G.fuel;
  refineIce(G);
  frames(200);
  check('refine-ice-to-fuel', G.fuel > fuelPreRefine && G.cargo.ice === 0,
    'fuel ' + Math.round(fuelPreRefine) + ' -> ' + Math.round(G.fuel));

  G.ship.x = G.haven.x; G.ship.y = G.haven.y;
  const creditsPre = G.credits;
  G.cargo.kelp = 6;
  checkContracts(G);
  check('contract-first-harvest', G.contracts.harvest && G.credits > creditsPre,
    'credits ' + creditsPre + ' -> ' + G.credits);

  for (let i = 0; i < G.worlds.length; i++) G.worlds[i].state = 'sampled';
  G.relic = true; G.nadirSurveyed = true;
  checkVictory(G);
  check('win-state-reachable', G.mode === 'victory', 'mode=' + G.mode);

  createGame(7);
  G.mode = 'playing';
  G.ship.x = 1500; G.ship.y = 1000; /* away from Havenlight: dry tanks must strand us */
  G.fuel = 0;
  checkDefeat(G);
  check('lose-adrift', G.mode === 'defeat' && G.defeatKind === 'adrift', 'mode=' + G.mode);
  createGame(7);
  G.mode = 'playing';
  G.hull = 0;
  checkDefeat(G);
  check('lose-broken', G.mode === 'defeat' && G.defeatKind === 'broken', 'mode=' + G.mode);

  const el = document.getElementById('selftest');
  if (el) { el.textContent = out.join('\n'); el.hidden = false; }
  document.title = out.every(function (l) { return l.indexOf('PASS') === 0; }) ? 'SELFTEST ALL PASS' : 'SELFTEST FAIL';
}

document.addEventListener('DOMContentLoaded', boot);
